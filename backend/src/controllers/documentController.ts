import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Response, NextFunction } from 'express';
import { dbStore, newId, UPLOAD_DIR } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { appendAuditLog } from '../services/auditService.ts';

function detectRealFileType(buffer: Buffer): { mime: string; ext: string } | null {
  if (buffer.length < 4) return null;
  // PDF: %PDF-
  if (buffer[0] === 0x25 && buffer[1] === 0x50 && buffer[2] === 0x44 && buffer[3] === 0x46) {
    return { mime: 'application/pdf', ext: '.pdf' };
  }
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return { mime: 'image/png', ext: '.png' };
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: '.jpg' };
  }
  return null;
}

export async function uploadDocument(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const file = req.file;
    if (!file) {
      throw new AppError('Aucun fichier reçu.', 400);
    }

    const state = dbStore.read();
    const maxBytes = state.config.tailleMaxDocumentMo * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new AppError(`La taille du fichier dépasse la limite autorisée de ${state.config.tailleMaxDocumentMo} Mo.`, 400);
    }

    const detected = detectRealFileType(file.buffer);
    if (!detected) {
      throw new AppError('Format de fichier non autorisé. Seuls les fichiers PDF, PNG et JPEG authentiques sont acceptés.', 400);
    }

    const { typeDocument, candidatureId, reinscriptionId } = req.body as {
      typeDocument?: string;
      candidatureId?: string;
      reinscriptionId?: string;
    };

    const user = req.user!;
    const nomStockage = `${crypto.randomUUID()}${detected.ext}`;
    const userFolder = path.join(UPLOAD_DIR, user.id);
    if (!fs.existsSync(userFolder)) {
      fs.mkdirSync(userFolder, { recursive: true });
    }
    const cheminRelatif = path.join(user.id, nomStockage);
    const fullPath = path.join(UPLOAD_DIR, cheminRelatif);
    fs.writeFileSync(fullPath, file.buffer);

    const docRecord = await dbStore.transaction((draft) => {
      if (candidatureId) {
        const cand = draft.candidatures.find((c) => c.id === candidatureId);
        if (!cand) throw new AppError('Candidature associée introuvable.', 404);
        if (cand.candidatId !== user.id && user.roleCode !== 'ADMIN') {
          throw new AppError('Vous ne pouvez pas déposer de document sur cette candidature.', 403);
        }
      }

      const created = {
        id: newId('doc'),
        proprietaireId: user.id,
        candidatureId: candidatureId || null,
        reinscriptionId: reinscriptionId || null,
        typeDocument: (typeDocument || 'AUTRE_JUSTIFICATIF').toUpperCase(),
        nomOriginal: file.originalname,
        nomStockage,
        mimeType: detected.mime,
        tailleOctets: file.size,
        cheminRelatif,
        verifie: false,
        createdAt: new Date().toISOString(),
      };

      draft.documents.unshift(created);

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'TELEVERSEMENT_DOCUMENT',
        entite: 'Document',
        entiteId: created.id,
        details: `Dépôt sécurisé du fichier ${created.nomOriginal} (${created.typeDocument}).`,
        ipAddress: req.ip,
      });

      return created;
    });

    res.status(201).json({ document: docRecord });
  } catch (err) {
    next(err);
  }
}

export function downloadDocument(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const state = dbStore.read();
    const doc = state.documents.find((d) => d.id === req.params.id);
    if (!doc) throw new AppError('Document introuvable.', 404);

    const user = req.user!;
    const allowedReviewers = ['ADMIN', 'COMMISSION', 'DIRECTEUR_THESE', 'DIRECTEUR_LABO', 'DIRECTEUR_CED'];
    if (doc.proprietaireId !== user.id && !allowedReviewers.includes(user.roleCode)) {
      throw new AppError('Accès refusé à ce document privé.', 403);
    }

    const fullPath = path.resolve(UPLOAD_DIR, doc.cheminRelatif);
    if (!fullPath.startsWith(UPLOAD_DIR) || !fs.existsSync(fullPath)) {
      throw new AppError('Le fichier physique est introuvable sur le stockage sécurisé.', 404);
    }

    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(doc.nomOriginal)}"`);
    fs.createReadStream(fullPath).pipe(res);
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.user!;
    await dbStore.transaction((draft) => {
      const idx = draft.documents.findIndex((d) => d.id === req.params.id);
      if (idx === -1) throw new AppError('Document introuvable.', 404);

      const doc = draft.documents[idx];
      if (doc.proprietaireId !== user.id && user.roleCode !== 'ADMIN') {
        throw new AppError('Vous n\'êtes pas autorisé à supprimer ce document.', 403);
      }

      if (doc.candidatureId) {
        const cand = draft.candidatures.find((c) => c.id === doc.candidatureId);
        if (cand && cand.statut !== 'BROUILLON' && user.roleCode !== 'ADMIN') {
          throw new AppError('Impossible de supprimer un document d\'une candidature déjà soumise.', 400);
        }
      }

      draft.documents.splice(idx, 1);

      if (!doc.cheminRelatif.startsWith('demo/')) {
        const fullPath = path.resolve(UPLOAD_DIR, doc.cheminRelatif);
        if (fullPath.startsWith(UPLOAD_DIR) && fs.existsSync(fullPath)) {
          fs.unlinkSync(fullPath);
        }
      }

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'SUPPRESSION_DOCUMENT',
        entite: 'Document',
        entiteId: doc.id,
        details: `Suppression du document ${doc.nomOriginal}.`,
        ipAddress: req.ip,
      });
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}
