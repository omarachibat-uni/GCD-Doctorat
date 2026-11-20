import type { Response, NextFunction } from 'express';
import { dbStore, newId } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { ValidateInscriptionSchema } from '../validators/schemas.ts';
import { appendAuditLog } from '../services/auditService.ts';
import { pushNotification } from '../services/notificationService.ts';
import type { GcdDatabaseState, InscriptionRecord } from '../types/domain.ts';

function enrichInscription(state: GcdDatabaseState, insc: InscriptionRecord) {
  const candidat = state.utilisateurs.find((u) => u.id === insc.candidatId);
  const cand = state.candidatures.find((c) => c.id === insc.candidatureId);
  const sujet = state.sujets.find((s) => s.id === insc.sujetId);
  const directeur = sujet ? state.utilisateurs.find((u) => u.id === sujet.directeurId) : undefined;
  const labo = state.laboratoires.find((l) => l.id === insc.laboratoireId);
  const ced = state.ceds.find((c) => c.id === insc.cedId);
  const documents = state.documents.filter((d) => d.candidatureId === insc.candidatureId);
  const doctorant = state.doctorants.find((d) => d.inscriptionId === insc.id) || null;
  const validations = state.validations.filter((v) => v.cibleType === 'INSCRIPTION' && v.cibleId === insc.id);

  return {
    ...insc,
    candidatNom: candidat ? `${candidat.prenom} ${candidat.nom}` : 'Candidat',
    candidatEmail: candidat?.email || '',
    candidatureReference: cand?.reference || '',
    sujetReference: sujet?.reference || '',
    sujetTitre: sujet?.titre || '',
    directeurNom: directeur ? `${directeur.prenom} ${directeur.nom}` : '',
    laboratoireCode: labo?.code || '',
    laboratoireNom: labo?.nom || '',
    cedNom: ced?.nom || '',
    documents,
    doctorant,
    validations,
  };
}

export function listInscriptions(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const user = req.user!;

  let list = state.inscriptions.slice();
  if (user.roleCode === 'CANDIDAT') {
    list = list.filter((i) => i.candidatId === user.id);
  } else if (user.roleCode === 'DIRECTEUR_THESE') {
    const mySujetIds = new Set(state.sujets.filter((s) => s.directeurId === user.id).map((s) => s.id));
    list = list.filter((i) => mySujetIds.has(i.sujetId));
  } else if (user.roleCode === 'DIRECTEUR_LABO' && user.laboratoireId) {
    list = list.filter((i) => i.laboratoireId === user.laboratoireId);
  }

  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    inscriptions: list.map((i) => enrichInscription(state, i)),
  });
}

export async function validateInscription(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = ValidateInscriptionSchema.parse(req.body);
    const user = req.user!;

    const result = await dbStore.transaction((draft) => {
      const insc = draft.inscriptions.find((i) => i.id === req.params.id);
      if (!insc) throw new AppError('Dossier d\'inscription introuvable.', 404);

      const cand = draft.candidatures.find((c) => c.id === insc.candidatureId);
      const candidatUser = draft.utilisateurs.find((u) => u.id === insc.candidatId);
      const sujet = draft.sujets.find((s) => s.id === insc.sujetId);
      if (!candidatUser || !sujet) {
        throw new AppError('Données associées incomplètes.', 400);
      }

      const now = new Date().toISOString();

      if (parsed.decision === 'VERIFIER_DOCUMENTS') {
        insc.dossierVerifie = true;
        insc.statut = 'DOCUMENTS_VERIFIES';
        insc.commentaireAdmin = parsed.commentaireAdmin || 'Pièces justificatives vérifiées conformes.';
        if (cand) cand.statut = 'INSCRIPTION_EN_COURS';

        // Mark associated docs verified
        for (const doc of draft.documents) {
          if (doc.candidatureId === insc.candidatureId) {
            doc.verifie = true;
            doc.verifieParId = user.id;
          }
        }
      } else if (parsed.decision === 'CONFIRMER') {
        insc.dossierVerifie = true;
        insc.statut = 'CONFIRMEE';
        insc.valideParId = user.id;
        insc.dateConfirmation = now;
        insc.commentaireAdmin = parsed.commentaireAdmin || 'Inscription administrative confirmée.';

        if (cand) {
          cand.statut = 'INSCRITE';
          cand.updatedAt = now;
        }

        // Promote user to active Doctorant profile
        candidatUser.estDoctorant = true;
        candidatUser.laboratoireId = insc.laboratoireId;
        candidatUser.cedId = insc.cedId;
        candidatUser.updatedAt = now;

        const existingDoc = draft.doctorants.find((d) => d.utilisateurId === candidatUser.id);
        if (!existingDoc) {
          const apogee =
            parsed.cneOuCodeApogee?.trim() ||
            `USMBA-DOC-${new Date().getFullYear().toString().slice(-2)}${String(draft.doctorants.length + 101).padStart(4, '0')}`;
          draft.doctorants.push({
            id: newId('doc-prof'),
            utilisateurId: candidatUser.id,
            inscriptionId: insc.id,
            sujetId: insc.sujetId,
            directeurId: sujet.directeurId,
            laboratoireId: insc.laboratoireId,
            cedId: insc.cedId,
            cneOuCodeApogee: apogee,
            anneeDoctorale: 1,
            statut: 'ACTIF',
            datePremiereInscription: now,
          });
        }

        pushNotification(draft, {
          destinataireId: candidatUser.id,
          titre: 'Inscription administrative confirmée',
          message: `Votre inscription (${insc.reference}) est confirmée. Vous avez désormais accès à votre espace Doctorant USMBA.`,
          type: 'SUCCESS',
          lien: '/reinscriptions',
        });

        pushNotification(draft, {
          destinataireId: sujet.directeurId,
          titre: 'Nouveau doctorant inscrit',
          message: `${candidatUser.prenom} ${candidatUser.nom} est officiellement inscrit(e) sur le sujet ${sujet.reference}.`,
          type: 'SUCCESS',
          lien: '/reinscriptions',
        });
      } else if (parsed.decision === 'REFUSER') {
        insc.statut = 'REFUSEE';
        insc.commentaireAdmin = parsed.commentaireAdmin || 'Dossier administratif incomplet ou non conforme.';
        pushNotification(draft, {
          destinataireId: candidatUser.id,
          titre: 'Inscription administrative refusée',
          message: `Votre dossier ${insc.reference} n'a pas pu être validé : ${insc.commentaireAdmin}`,
          type: 'ERROR',
          lien: '/inscriptions',
        });
      }

      draft.validations.push({
        id: newId('val'),
        cibleType: 'INSCRIPTION',
        cibleId: insc.id,
        etape: 'VALIDATION_ADMINISTRATIVE',
        auteurId: user.id,
        auteurNom: `${user.prenom} ${user.nom}`,
        auteurRole: user.roleCode,
        decision: parsed.decision,
        commentaire: parsed.commentaireAdmin || null,
        dateValidation: now,
      });

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: `INSCRIPTION_${parsed.decision}`,
        entite: 'Inscription',
        entiteId: insc.id,
        details: `${parsed.decision} pour ${insc.reference}.`,
        ipAddress: req.ip,
      });

      return enrichInscription(draft, insc);
    });

    res.json({ inscription: result });
  } catch (err) {
    next(err);
  }
}
