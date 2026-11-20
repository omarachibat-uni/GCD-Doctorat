import type { Response, NextFunction } from 'express';
import { dbStore, newId } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import {
  AdminUpdateUserSchema,
  CreateCampagneSchema,
  CreateCategorieSchema,
  CreateLaboratoireSchema,
  UpdateCategorieSchema,
  UpdateSystemConfigSchema,
} from '../validators/schemas.ts';
import { appendAuditLog } from '../services/auditService.ts';
import { sanitizeUser } from '../services/authService.ts';

export function listReferentiels(_req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  res.json({
    roles: state.roles,
    ceds: state.ceds,
    laboratoires: state.laboratoires,
    categories: state.categories,
    campagnes: state.campagnes,
    config: state.config,
  });
}

export function listUsers(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const { search, roleCode, actif } = req.query;

  let users = state.utilisateurs.slice();
  if (typeof roleCode === 'string' && roleCode && roleCode !== 'TOUS') {
    users = users.filter((u) => u.roleCode === roleCode);
  }
  if (typeof actif === 'string' && (actif === 'true' || actif === 'false')) {
    const flag = actif === 'true';
    users = users.filter((u) => u.actif === flag);
  }
  if (typeof search === 'string' && search.trim()) {
    const q = search.trim().toLowerCase();
    users = users.filter(
      (u) =>
        u.nom.toLowerCase().includes(q) ||
        u.prenom.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }

  users.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    utilisateurs: users.map((u) => {
      const lab = state.laboratoires.find((l) => l.id === u.laboratoireId);
      const ced = state.ceds.find((c) => c.id === u.cedId);
      return {
        ...sanitizeUser(u),
        laboratoireCode: lab?.code || null,
        cedCode: ced?.code || null,
      };
    }),
  });
}

export async function updateUserByAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = AdminUpdateUserSchema.parse(req.body);
    const adminUser = req.user!;

    const updated = await dbStore.transaction((draft) => {
      const target = draft.utilisateurs.find((u) => u.id === req.params.id);
      if (!target) throw new AppError('Utilisateur introuvable.', 404);

      const activeAdmins = draft.utilisateurs.filter((u) => u.roleCode === 'ADMIN' && u.actif);
      const isLastActiveAdmin = target.roleCode === 'ADMIN' && target.actif && activeAdmins.length <= 1;

      if (isLastActiveAdmin) {
        if (parsed.actif === false) {
          throw new AppError('Protection système : impossible de désactiver le dernier administrateur actif.', 400);
        }
        if (parsed.roleCode && parsed.roleCode !== 'ADMIN') {
          throw new AppError('Protection système : impossible de retirer le rôle ADMIN au dernier administrateur.', 400);
        }
      }

      if (parsed.roleCode) {
        const roleObj = draft.roles.find((r) => r.code === parsed.roleCode);
        if (!roleObj) throw new AppError('Rôle invalide.', 400);
        target.roleCode = parsed.roleCode;
        target.roleId = roleObj.id;
      }
      if (parsed.actif !== undefined) target.actif = parsed.actif;
      if (parsed.estDoctorant !== undefined) target.estDoctorant = parsed.estDoctorant;
      if (parsed.laboratoireId !== undefined) target.laboratoireId = parsed.laboratoireId;
      if (parsed.cedId !== undefined) target.cedId = parsed.cedId;
      target.updatedAt = new Date().toISOString();

      appendAuditLog(draft, {
        acteurId: adminUser.id,
        acteurEmail: adminUser.email,
        acteurRole: adminUser.roleCode,
        action: 'ADMIN_MODIFICATION_UTILISATEUR',
        entite: 'Utilisateur',
        entiteId: target.id,
        details: `Mise à jour de ${target.email} (Rôle: ${target.roleCode}, Actif: ${target.actif}).`,
        ipAddress: req.ip,
      });

      return sanitizeUser(target);
    });

    res.json({ utilisateur: updated });
  } catch (err) {
    next(err);
  }
}

export async function createCategorie(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = CreateCategorieSchema.parse(req.body);
    const admin = req.user!;

    const created = await dbStore.transaction((draft) => {
      const dup = draft.categories.find(
        (c) =>
          c.nom.toLowerCase() === parsed.nom.toLowerCase() ||
          c.code.toLowerCase() === parsed.code.toLowerCase()
      );
      if (dup) {
        throw new AppError('Une catégorie avec ce code ou ce nom existe déjà.', 409);
      }

      const cat = {
        id: newId('cat'),
        code: parsed.code.toUpperCase(),
        nom: parsed.nom,
        description: parsed.description || '',
        createdAt: new Date().toISOString(),
      };
      draft.categories.push(cat);

      appendAuditLog(draft, {
        acteurId: admin.id,
        acteurEmail: admin.email,
        acteurRole: admin.roleCode,
        action: 'CREATION_CATEGORIE',
        entite: 'Categorie',
        entiteId: cat.id,
        details: `Ajout de la catégorie ${cat.code} — ${cat.nom}.`,
        ipAddress: req.ip,
      });

      return cat;
    });

    res.status(201).json({ categorie: created });
  } catch (err) {
    next(err);
  }
}

export async function updateCategorie(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = UpdateCategorieSchema.parse(req.body);
    const admin = req.user!;

    const updated = await dbStore.transaction((draft) => {
      const cat = draft.categories.find((c) => c.id === req.params.id);
      if (!cat) throw new AppError('Catégorie introuvable.', 404);

      if (parsed.nom) {
        const dup = draft.categories.find(
          (c) => c.id !== cat.id && c.nom.toLowerCase() === parsed.nom!.toLowerCase()
        );
        if (dup) throw new AppError('Une autre catégorie porte déjà ce nom.', 409);
        cat.nom = parsed.nom;
      }
      if (parsed.code) {
        const dupCode = draft.categories.find(
          (c) => c.id !== cat.id && c.code.toLowerCase() === parsed.code!.toLowerCase()
        );
        if (dupCode) throw new AppError('Une autre catégorie porte déjà ce code.', 409);
        cat.code = parsed.code.toUpperCase();
      }
      if (parsed.description !== undefined) cat.description = parsed.description;

      appendAuditLog(draft, {
        acteurId: admin.id,
        acteurEmail: admin.email,
        acteurRole: admin.roleCode,
        action: 'MODIFICATION_CATEGORIE',
        entite: 'Categorie',
        entiteId: cat.id,
        details: `Mise à jour de la catégorie ${cat.nom}.`,
        ipAddress: req.ip,
      });

      return cat;
    });

    res.json({ categorie: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteCategorie(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const admin = req.user!;
    await dbStore.transaction((draft) => {
      const idx = draft.categories.findIndex((c) => c.id === req.params.id);
      if (idx === -1) throw new AppError('Catégorie introuvable.', 404);

      const usedBySujet = draft.sujets.some((s) => s.categorieId === req.params.id);
      if (usedBySujet) {
        throw new AppError(
          'Suppression impossible : cette catégorie est associée à un ou plusieurs sujets de thèse.',
          409
        );
      }

      const [removed] = draft.categories.splice(idx, 1);

      appendAuditLog(draft, {
        acteurId: admin.id,
        acteurEmail: admin.email,
        acteurRole: admin.roleCode,
        action: 'SUPPRESSION_CATEGORIE',
        entite: 'Categorie',
        entiteId: removed.id,
        details: `Suppression de la catégorie ${removed.nom}.`,
        ipAddress: req.ip,
      });
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
}

export async function createLaboratoire(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = CreateLaboratoireSchema.parse(req.body);
    const admin = req.user!;

    const created = await dbStore.transaction((draft) => {
      const dup = draft.laboratoires.find((l) => l.code.toLowerCase() === parsed.code.toLowerCase());
      if (dup) throw new AppError('Un laboratoire avec ce code existe déjà.', 409);

      const lab = {
        id: newId('lab'),
        code: parsed.code.toUpperCase(),
        nom: parsed.nom,
        etablissement: parsed.etablissement,
        cedId: parsed.cedId,
        directeurId: parsed.directeurId || null,
        createdAt: new Date().toISOString(),
      };
      draft.laboratoires.push(lab);

      appendAuditLog(draft, {
        acteurId: admin.id,
        acteurEmail: admin.email,
        acteurRole: admin.roleCode,
        action: 'CREATION_LABORATOIRE',
        entite: 'Laboratoire',
        entiteId: lab.id,
        details: `Création du laboratoire ${lab.code} — ${lab.nom}.`,
        ipAddress: req.ip,
      });

      return lab;
    });

    res.status(201).json({ laboratoire: created });
  } catch (err) {
    next(err);
  }
}

export async function createCampagne(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = CreateCampagneSchema.parse(req.body);
    const admin = req.user!;

    const created = await dbStore.transaction((draft) => {
      const dup = draft.campagnes.find((c) => c.code.toLowerCase() === parsed.code.toLowerCase());
      if (dup) throw new AppError('Une campagne avec ce code existe déjà.', 409);

      const camp = {
        id: newId('camp'),
        code: parsed.code.toUpperCase(),
        titre: parsed.titre,
        anneeUniversitaire: parsed.anneeUniversitaire,
        dateOuverture: parsed.dateOuverture,
        dateCloture: parsed.dateCloture,
        statut: parsed.statut,
        maxChoixSujets: parsed.maxChoixSujets,
        createdAt: new Date().toISOString(),
      };
      draft.campagnes.unshift(camp);

      appendAuditLog(draft, {
        acteurId: admin.id,
        acteurEmail: admin.email,
        acteurRole: admin.roleCode,
        action: 'CREATION_CAMPAGNE',
        entite: 'Campagne',
        entiteId: camp.id,
        details: `Création de la campagne ${camp.code}.`,
        ipAddress: req.ip,
      });

      return camp;
    });

    res.status(201).json({ campagne: created });
  } catch (err) {
    next(err);
  }
}

export async function updateSystemConfig(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = UpdateSystemConfigSchema.parse(req.body);
    const admin = req.user!;

    const config = await dbStore.transaction((draft) => {
      if (parsed.autoriserCandidatsExternes !== undefined) {
        draft.config.autoriserCandidatsExternes = parsed.autoriserCandidatsExternes;
      }
      if (parsed.tailleMaxDocumentMo !== undefined) {
        draft.config.tailleMaxDocumentMo = parsed.tailleMaxDocumentMo;
      }
      if (parsed.justificatifsRequis !== undefined) {
        draft.config.justificatifsRequis = parsed.justificatifsRequis;
      }

      appendAuditLog(draft, {
        acteurId: admin.id,
        acteurEmail: admin.email,
        acteurRole: admin.roleCode,
        action: 'MISE_A_JOUR_CONFIGURATION',
        entite: 'SystemConfig',
        entiteId: 'global',
        details: `Configuration OAuth/Documents mise à jour (candidats externes: ${draft.config.autoriserCandidatsExternes}).`,
        ipAddress: req.ip,
      });

      return draft.config;
    });

    res.json({ config });
  } catch (err) {
    next(err);
  }
}

export function listAuditLogs(_req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  res.json({ journaux: state.journauxAudit.slice(0, 100) });
}
