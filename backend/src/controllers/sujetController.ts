import type { Request, Response, NextFunction } from 'express';
import { dbStore, newId } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { CreateSujetSchema, UpdateSujetSchema, ValidateSujetSchema } from '../validators/schemas.ts';
import { appendAuditLog } from '../services/auditService.ts';
import { notifyRole, pushNotification } from '../services/notificationService.ts';
import type { GcdDatabaseState, SujetTheseRecord } from '../types/domain.ts';

function enrichSujet(state: GcdDatabaseState, s: SujetTheseRecord) {
  const categorie = state.categories.find((c) => c.id === s.categorieId);
  const laboratoire = state.laboratoires.find((l) => l.id === s.laboratoireId);
  const ced = state.ceds.find((c) => c.id === s.cedId);
  const directeur = state.utilisateurs.find((u) => u.id === s.directeurId);
  const campagne = state.campagnes.find((c) => c.id === s.campagneId);
  const validations = state.validations.filter((v) => v.cibleType === 'SUJET' && v.cibleId === s.id);
  const nbCandidatures = state.choixSujets.filter((ch) => ch.sujetId === s.id).length;

  return {
    ...s,
    categorieNom: categorie?.nom || 'Non classé',
    laboratoireNom: laboratoire?.nom || '',
    laboratoireCode: laboratoire?.code || '',
    cedNom: ced?.nom || '',
    directeurNom: directeur ? `${directeur.prenom} ${directeur.nom}` : 'Non assigné',
    campagneTitre: campagne?.titre || '',
    nbCandidatures,
    validations,
  };
}

export function listPublicSujets(req: Request, res: Response) {
  const state = dbStore.read();
  const { categorieId, laboratoireId, search } = req.query;

  const openCampaignIds = new Set(
    state.campagnes.filter((c) => c.statut === 'OUVERTE').map((c) => c.id)
  );

  // Sécurité : n'exposer publiquement que les sujets PUBLIE rattachés à une campagne OUVERTE
  let list = state.sujets.filter(
    (s) => s.statut === 'PUBLIE' && openCampaignIds.has(s.campagneId)
  );

  if (typeof categorieId === 'string' && categorieId && categorieId !== 'TOUTES') {
    list = list.filter((s) => s.categorieId === categorieId);
  }
  if (typeof laboratoireId === 'string' && laboratoireId && laboratoireId !== 'TOUS') {
    list = list.filter((s) => s.laboratoireId === laboratoireId);
  }
  if (typeof search === 'string' && search.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter((s) => {
      const categorie = state.categories.find((c) => c.id === s.categorieId);
      const laboratoire = state.laboratoires.find((l) => l.id === s.laboratoireId);
      const directeur = state.utilisateurs.find((u) => u.id === s.directeurId);
      return (
        s.titre.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.reference.toLowerCase().includes(q) ||
        s.motsCles.toLowerCase().includes(q) ||
        (categorie?.nom.toLowerCase().includes(q) ?? false) ||
        (laboratoire?.nom.toLowerCase().includes(q) ?? false) ||
        (laboratoire?.code.toLowerCase().includes(q) ?? false) ||
        (directeur ? `${directeur.prenom} ${directeur.nom}`.toLowerCase().includes(q) : false)
      );
    });
  }

  list.sort((a, b) => (b.datePublication || b.createdAt).localeCompare(a.datePublication || a.createdAt));

  const sujetsPublics = list.map((s) => {
    const categorie = state.categories.find((c) => c.id === s.categorieId);
    const laboratoire = state.laboratoires.find((l) => l.id === s.laboratoireId);
    const ced = state.ceds.find((c) => c.id === s.cedId);
    const directeur = state.utilisateurs.find((u) => u.id === s.directeurId);
    const campagne = state.campagnes.find((c) => c.id === s.campagneId);

    return {
      id: s.id,
      reference: s.reference,
      titre: s.titre,
      description: s.description,
      motsCles: s.motsCles,
      prerequis: s.prerequis,
      categorieId: s.categorieId,
      categorieNom: categorie?.nom || 'Non classé',
      laboratoireId: s.laboratoireId,
      laboratoireCode: laboratoire?.code || '',
      laboratoireNom: laboratoire?.nom || '',
      cedId: s.cedId,
      cedNom: ced?.nom || '',
      directeurNom: directeur ? `${directeur.prenom} ${directeur.nom}` : 'Non assigné',
      campagneId: s.campagneId,
      campagneTitre: campagne?.titre || '',
      datePublication: s.datePublication || s.createdAt,
      statutCandidature: 'Candidatures ouvertes' as const,
    };
  });

  const activeCampagne = state.campagnes.find((c) => c.statut === 'OUVERTE') || null;

  res.json({
    sujets: sujetsPublics,
    totalOuverts: state.sujets.filter((s) => s.statut === 'PUBLIE' && openCampaignIds.has(s.campagneId)).length,
    campagneActive: activeCampagne
      ? {
          id: activeCampagne.id,
          titre: activeCampagne.titre,
          anneeUniversitaire: activeCampagne.anneeUniversitaire,
          dateCloture: activeCampagne.dateCloture,
        }
      : null,
    categories: state.categories.map((c) => ({ id: c.id, code: c.code, nom: c.nom })),
    laboratoires: state.laboratoires.map((l) => ({
      id: l.id,
      code: l.code,
      nom: l.nom,
      etablissement: l.etablissement,
    })),
  });
}

export function listSujets(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const user = req.user!;
  const { statut, categorieId, laboratoireId, search } = req.query;

  let list = state.sujets.slice();

  // RBAC visibility filtering
  if (user.roleCode === 'CANDIDAT') {
    list = list.filter((s) => s.statut === 'PUBLIE');
  } else if (user.roleCode === 'DIRECTEUR_THESE') {
    list = list.filter((s) => s.directeurId === user.id || s.statut === 'PUBLIE');
  } else if (user.roleCode === 'DIRECTEUR_LABO' && user.laboratoireId) {
    list = list.filter((s) => s.laboratoireId === user.laboratoireId || s.statut === 'PUBLIE');
  }

  if (typeof statut === 'string' && statut && statut !== 'TOUS') {
    list = list.filter((s) => s.statut === statut);
  }
  if (typeof categorieId === 'string' && categorieId && categorieId !== 'TOUTES') {
    list = list.filter((s) => s.categorieId === categorieId);
  }
  if (typeof laboratoireId === 'string' && laboratoireId && laboratoireId !== 'TOUS') {
    list = list.filter((s) => s.laboratoireId === laboratoireId);
  }
  if (typeof search === 'string' && search.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter(
      (s) =>
        s.titre.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.reference.toLowerCase().includes(q) ||
        s.motsCles.toLowerCase().includes(q)
    );
  }

  list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  res.json({
    sujets: list.map((s) => enrichSujet(state, s)),
  });
}

export function getSujetById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const state = dbStore.read();
    const sujet = state.sujets.find((s) => s.id === req.params.id);
    if (!sujet) throw new AppError('Sujet de thèse introuvable.', 404);

    if (req.user!.roleCode === 'CANDIDAT' && sujet.statut !== 'PUBLIE') {
      throw new AppError('Ce sujet n\'est pas encore publié.', 403);
    }

    res.json({ sujet: enrichSujet(state, sujet) });
  } catch (err) {
    next(err);
  }
}

export async function createSujet(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = CreateSujetSchema.parse(req.body);
    const user = req.user!;

    const created = await dbStore.transaction((draft) => {
      const lab = draft.laboratoires.find((l) => l.id === parsed.laboratoireId);
      if (!lab) throw new AppError('Laboratoire introuvable.', 404);
      const cat = draft.categories.find((c) => c.id === parsed.categorieId);
      if (!cat) throw new AppError('Catégorie scientifique introuvable.', 404);
      const camp = draft.campagnes.find((c) => c.id === parsed.campagneId);
      if (!camp) throw new AppError('Campagne introuvable.', 404);

      const now = new Date().toISOString();
      const seq = String(draft.sujets.length + 1).padStart(3, '0');
      const statut = parsed.soumettreImmediatement ? 'EN_ATTENTE_VALIDATION' : 'BROUILLON';

      const newSujet: SujetTheseRecord = {
        id: newId('suj'),
        reference: `TH-2026-${seq}`,
        titre: parsed.titre,
        description: parsed.description,
        motsCles: parsed.motsCles,
        prerequis: parsed.prerequis || '',
        categorieId: parsed.categorieId,
        laboratoireId: parsed.laboratoireId,
        cedId: lab.cedId,
        directeurId: user.id,
        campagneId: parsed.campagneId,
        statut,
        dateProposition: now,
        createdAt: now,
        updatedAt: now,
      };

      draft.sujets.unshift(newSujet);

      if (statut === 'EN_ATTENTE_VALIDATION') {
        notifyRole(draft, 'DIRECTEUR_LABO', {
          titre: 'Nouveau sujet de thèse à valider',
          message: `Le sujet ${newSujet.reference} (« ${newSujet.titre} ») proposé par ${user.prenom} ${user.nom} attend l'examen du laboratoire ${lab.code}.`,
          type: 'WARNING',
          lien: '/sujets',
          laboratoireId: lab.id,
        });
      }

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'CREATION_SUJET',
        entite: 'SujetThese',
        entiteId: newSujet.id,
        details: `Proposition du sujet ${newSujet.reference} (${statut}).`,
        ipAddress: req.ip,
      });

      return enrichSujet(draft, newSujet);
    });

    res.status(201).json({ sujet: created });
  } catch (err) {
    next(err);
  }
}

export async function updateSujet(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = UpdateSujetSchema.parse(req.body);
    const user = req.user!;

    const updated = await dbStore.transaction((draft) => {
      const sujet = draft.sujets.find((s) => s.id === req.params.id);
      if (!sujet) throw new AppError('Sujet de thèse introuvable.', 404);

      if (user.roleCode !== 'ADMIN' && sujet.directeurId !== user.id) {
        throw new AppError('Vous n\'êtes pas autorisé à modifier ce sujet.', 403);
      }

      if (user.roleCode !== 'ADMIN' && !['BROUILLON', 'REFUSE'].includes(sujet.statut)) {
        throw new AppError('Ce sujet ne peut plus être modifié après son entrée en circuit de validation.', 400);
      }

      if (parsed.titre) sujet.titre = parsed.titre;
      if (parsed.description) sujet.description = parsed.description;
      if (parsed.motsCles) sujet.motsCles = parsed.motsCles;
      if (parsed.prerequis !== undefined) sujet.prerequis = parsed.prerequis;
      if (parsed.categorieId) sujet.categorieId = parsed.categorieId;
      if (parsed.laboratoireId) {
        const lab = draft.laboratoires.find((l) => l.id === parsed.laboratoireId);
        if (!lab) throw new AppError('Laboratoire introuvable.', 404);
        sujet.laboratoireId = lab.id;
        sujet.cedId = lab.cedId;
      }
      if (parsed.soumettreImmediatement) {
        sujet.statut = 'EN_ATTENTE_VALIDATION';
        sujet.motifRefus = null;
      }
      sujet.updatedAt = new Date().toISOString();

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'MODIFICATION_SUJET',
        entite: 'SujetThese',
        entiteId: sujet.id,
        details: `Mise à jour du sujet ${sujet.reference}.`,
        ipAddress: req.ip,
      });

      return enrichSujet(draft, sujet);
    });

    res.json({ sujet: updated });
  } catch (err) {
    next(err);
  }
}

export async function validateSujet(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = ValidateSujetSchema.parse(req.body);
    const user = req.user!;

    const updated = await dbStore.transaction((draft) => {
      const sujet = draft.sujets.find((s) => s.id === req.params.id);
      if (!sujet) throw new AppError('Sujet de thèse introuvable.', 404);

      const now = new Date().toISOString();
      let etape = '';
      let decisionRecord = '';

      if (user.roleCode === 'DIRECTEUR_LABO') {
        if (!['SOUMIS', 'EN_ATTENTE_VALIDATION'].includes(sujet.statut)) {
          throw new AppError('Ce sujet n\'est pas en attente de validation du laboratoire.', 400);
        }
        etape = 'VALIDATION_LABO';
        if (parsed.decision === 'VALIDER') {
          sujet.statut = 'VALIDE_LABO';
          sujet.motifRefus = null;
          decisionRecord = 'VALIDE';

          notifyRole(draft, 'DIRECTEUR_CED', {
            titre: 'Sujet validé par le laboratoire',
            message: `Le sujet ${sujet.reference} (« ${sujet.titre} ») a été validé par le laboratoire et attend la confirmation du CED.`,
            type: 'INFO',
            lien: '/sujets',
            cedId: sujet.cedId,
          });
          pushNotification(draft, {
            destinataireId: sujet.directeurId,
            titre: 'Sujet validé par le laboratoire',
            message: `Votre sujet ${sujet.reference} a reçu l'avis favorable du laboratoire et a été transmis au CED.`,
            type: 'SUCCESS',
            lien: '/sujets',
          });
        } else if (parsed.decision === 'REFUSER') {
          sujet.statut = 'REFUSE';
          sujet.motifRefus = parsed.commentaire || 'Refusé par le directeur de laboratoire.';
          decisionRecord = 'REFUSE';
          pushNotification(draft, {
            destinataireId: sujet.directeurId,
            titre: 'Sujet refusé par le laboratoire',
            message: `Votre sujet ${sujet.reference} a été refusé : ${sujet.motifRefus}`,
            type: 'ERROR',
            lien: '/sujets',
          });
        } else {
          throw new AppError('Le directeur de laboratoire ne peut pas publier directement un sujet.', 403);
        }
      } else if (user.roleCode === 'DIRECTEUR_CED' || user.roleCode === 'ADMIN') {
        etape = 'VALIDATION_CED';
        if (parsed.decision === 'VALIDER' || parsed.decision === 'PUBLIER') {
          if (!['VALIDE_LABO', 'VALIDE_CED'].includes(sujet.statut)) {
            throw new AppError('Le sujet doit d\'abord être validé par le laboratoire.', 400);
          }
          // Optionnel: valider puis publier en une seule action ou en deux étapes
          sujet.statut = parsed.decision === 'PUBLIER' || sujet.statut === 'VALIDE_CED' ? 'PUBLIE' : 'VALIDE_CED';
          if (sujet.statut === 'PUBLIE') {
            sujet.datePublication = now;
          }
          sujet.motifRefus = null;
          decisionRecord = sujet.statut === 'PUBLIE' ? 'VALIDE_ET_PUBLIE' : 'VALIDE';

          pushNotification(draft, {
            destinataireId: sujet.directeurId,
            titre: sujet.statut === 'PUBLIE' ? 'Sujet validé par le CED et publié' : 'Sujet validé par le CED',
            message: `Votre sujet ${sujet.reference} (« ${sujet.titre} ») est désormais au statut : ${sujet.statut}.`,
            type: 'SUCCESS',
            lien: '/sujets',
          });
        } else if (parsed.decision === 'REFUSER') {
          sujet.statut = 'REFUSE';
          sujet.motifRefus = parsed.commentaire || 'Refusé par la direction du CED.';
          decisionRecord = 'REFUSE';
          pushNotification(draft, {
            destinataireId: sujet.directeurId,
            titre: 'Sujet refusé par le CED',
            message: `Votre sujet ${sujet.reference} n'a pas été retenu par le CED : ${sujet.motifRefus}`,
            type: 'ERROR',
            lien: '/sujets',
          });
        }
      } else {
        throw new AppError('Vous n\'avez pas la permission de valider des sujets.', 403);
      }

      sujet.updatedAt = now;
      draft.validations.push({
        id: newId('val'),
        cibleType: 'SUJET',
        cibleId: sujet.id,
        etape,
        auteurId: user.id,
        auteurNom: `${user.prenom} ${user.nom}`,
        auteurRole: user.roleCode,
        decision: decisionRecord,
        commentaire: parsed.commentaire || null,
        dateValidation: now,
      });

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: `SUJET_${decisionRecord}`,
        entite: 'SujetThese',
        entiteId: sujet.id,
        details: `${etape} — ${decisionRecord} (${sujet.reference}).`,
        ipAddress: req.ip,
      });

      return enrichSujet(draft, sujet);
    });

    res.json({ sujet: updated });
  } catch (err) {
    next(err);
  }
}
