import type { Response, NextFunction } from 'express';
import { dbStore, newId } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { PreselectionSchema, SaveCandidatureSchema } from '../validators/schemas.ts';
import { appendAuditLog } from '../services/auditService.ts';
import { notifyRole, pushNotification } from '../services/notificationService.ts';
import type { CandidatureRecord, GcdDatabaseState } from '../types/domain.ts';

export function enrichCandidature(state: GcdDatabaseState, c: CandidatureRecord) {
  const campagne = state.campagnes.find((camp) => camp.id === c.campagneId);
  const choix = state.choixSujets
    .filter((ch) => ch.candidatureId === c.id)
    .sort((a, b) => a.ordrePriorite - b.ordrePriorite)
    .map((ch) => {
      const sujet = state.sujets.find((s) => s.id === ch.sujetId);
      const labo = sujet ? state.laboratoires.find((l) => l.id === sujet.laboratoireId) : undefined;
      const dir = sujet ? state.utilisateurs.find((u) => u.id === sujet.directeurId) : undefined;
      return {
        ...ch,
        sujetReference: sujet?.reference || '',
        sujetTitre: sujet?.titre || 'Sujet inconnu',
        laboratoireCode: labo?.code || '',
        directeurId: sujet?.directeurId || '',
        directeurNom: dir ? `${dir.prenom} ${dir.nom}` : '',
      };
    });

  const documents = state.documents.filter((d) => d.candidatureId === c.id);
  const preselections = state.preselections.filter((p) => p.candidatureId === c.id);
  const entretiens = state.entretiens.filter((e) => e.candidatureId === c.id);
  const evaluations = state.evaluations.filter((ev) => ev.candidatureId === c.id);
  const inscription = state.inscriptions.find((i) => i.candidatureId === c.id) || null;
  const validations = state.validations.filter((v) => v.cibleType === 'CANDIDATURE' && v.cibleId === c.id);

  return {
    ...c,
    campagneTitre: campagne?.titre || '',
    choixSujets: choix,
    documents,
    preselections,
    entretiens,
    evaluations,
    inscription,
    validations,
  };
}

export function listCandidatures(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const user = req.user!;
  const { statut, search } = req.query;

  let list = state.candidatures.slice();

  if (user.roleCode === 'CANDIDAT') {
    list = list.filter((c) => c.candidatId === user.id);
  } else if (user.roleCode === 'DIRECTEUR_THESE') {
    const mySujetIds = new Set(state.sujets.filter((s) => s.directeurId === user.id).map((s) => s.id));
    list = list.filter((c) => {
      if (c.statut === 'BROUILLON') return false;
      const chosenIds = state.choixSujets.filter((ch) => ch.candidatureId === c.id).map((ch) => ch.sujetId);
      return chosenIds.some((sid) => mySujetIds.has(sid));
    });
  } else {
    // Commission / Labo / CED / Admin don't see unfinished private drafts unless admin
    if (user.roleCode !== 'ADMIN') {
      list = list.filter((c) => c.statut !== 'BROUILLON');
    }
  }

  if (typeof statut === 'string' && statut && statut !== 'TOUS') {
    list = list.filter((c) => c.statut === statut);
  }
  if (typeof search === 'string' && search.trim()) {
    const q = search.trim().toLowerCase();
    list = list.filter(
      (c) =>
        c.nom.toLowerCase().includes(q) ||
        c.prenom.toLowerCase().includes(q) ||
        c.reference.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.specialite.toLowerCase().includes(q)
    );
  }

  list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  res.json({
    candidatures: list.map((c) => {
      const enriched = enrichCandidature(state, c);
      if (user.roleCode === 'CANDIDAT') {
        // Hide unpublished evaluations from candidate
        enriched.evaluations = enriched.evaluations.filter((ev) => ev.resultatPublie);
      }
      return enriched;
    }),
  });
}

export function getCandidatureById(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const state = dbStore.read();
    const c = state.candidatures.find((item) => item.id === req.params.id);
    if (!c) throw new AppError('Candidature introuvable.', 404);

    if (req.user!.roleCode === 'CANDIDAT' && c.candidatId !== req.user!.id) {
      throw new AppError('Accès refusé à ce dossier de candidature.', 403);
    }

    const enriched = enrichCandidature(state, c);
    if (req.user!.roleCode === 'CANDIDAT') {
      enriched.evaluations = enriched.evaluations.filter((ev) => ev.resultatPublie);
    }
    res.json({ candidature: enriched });
  } catch (err) {
    next(err);
  }
}

export async function saveCandidature(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = SaveCandidatureSchema.parse(req.body);
    const user = req.user!;

    // Deduplicate subject IDs and enforce server-side max 3 limit
    const uniqueSujetIds = Array.from(new Set(parsed.sujetIds));
    if (uniqueSujetIds.length > 3) {
      throw new AppError('Vous ne pouvez sélectionner au maximum que 3 sujets par campagne.', 400);
    }

    const result = await dbStore.transaction((draft) => {
      const campagne = draft.campagnes.find((c) => c.id === parsed.campagneId);
      if (!campagne) throw new AppError('Campagne introuvable.', 404);
      if (campagne.statut !== 'OUVERTE') {
        throw new AppError('Cette campagne doctorale n\'est plus ouverte aux candidatures.', 400);
      }

      if (uniqueSujetIds.length > campagne.maxChoixSujets) {
        throw new AppError(`Maximum ${campagne.maxChoixSujets} sujets autorisés pour cette campagne.`, 400);
      }

      for (const sid of uniqueSujetIds) {
        const sujet = draft.sujets.find((s) => s.id === sid);
        if (!sujet || sujet.statut !== 'PUBLIE') {
          throw new AppError('Un des sujets sélectionnés est introuvable ou non publié.', 400);
        }
      }

      const now = new Date().toISOString();
      let existing = draft.candidatures.find(
        (c) => c.candidatId === user.id && c.campagneId === parsed.campagneId
      );

      if (existing && existing.statut !== 'BROUILLON') {
        throw new AppError(
          'Votre candidature a déjà été soumise définitivement pour cette campagne et ne peut plus être modifiée.',
          400
        );
      }

      if (!existing) {
        const seq = String(draft.candidatures.length + 143).padStart(4, '0');
        existing = {
          id: newId('cand'),
          reference: `CAND-2026-${seq}`,
          candidatId: user.id,
          campagneId: parsed.campagneId,
          statut: 'BROUILLON',
          nom: parsed.nom,
          prenom: parsed.prenom,
          email: parsed.email,
          telephone: parsed.telephone,
          dateNaissance: parsed.dateNaissance,
          adresse: parsed.adresse,
          diplome: parsed.diplome,
          etablissementOrigine: parsed.etablissementOrigine,
          specialite: parsed.specialite,
          lettreMotivation: parsed.lettreMotivation || '',
          createdAt: now,
          updatedAt: now,
        };
        draft.candidatures.unshift(existing);
      } else {
        existing.nom = parsed.nom;
        existing.prenom = parsed.prenom;
        existing.email = parsed.email;
        existing.telephone = parsed.telephone;
        existing.dateNaissance = parsed.dateNaissance;
        existing.adresse = parsed.adresse;
        existing.diplome = parsed.diplome;
        existing.etablissementOrigine = parsed.etablissementOrigine;
        existing.specialite = parsed.specialite;
        existing.lettreMotivation = parsed.lettreMotivation || '';
        existing.updatedAt = now;
      }

      // Sync ChoixSujet
      draft.choixSujets = draft.choixSujets.filter((ch) => ch.candidatureId !== existing!.id);
      uniqueSujetIds.forEach((sujetId, idx) => {
        draft.choixSujets.push({
          id: newId('chx'),
          candidatureId: existing!.id,
          sujetId,
          ordrePriorite: idx + 1,
        });
      });

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'ENREGISTREMENT_CANDIDATURE',
        entite: 'Candidature',
        entiteId: existing.id,
        details: `Sauvegarde du dossier ${existing.reference} (${uniqueSujetIds.length} sujet(s) choisi(s)).`,
        ipAddress: req.ip,
      });

      return enrichCandidature(draft, existing);
    });

    res.json({ candidature: result });
  } catch (err) {
    next(err);
  }
}

export async function submitCandidature(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.user!;

    const result = await dbStore.transaction((draft) => {
      const c = draft.candidatures.find((item) => item.id === req.params.id);
      if (!c) throw new AppError('Candidature introuvable.', 404);
      if (c.candidatId !== user.id && user.roleCode !== 'ADMIN') {
        throw new AppError('Accès refusé.', 403);
      }
      if (c.statut !== 'BROUILLON') {
        throw new AppError('Cette candidature a déjà été soumise.', 400);
      }

      const choix = draft.choixSujets.filter((ch) => ch.candidatureId === c.id);
      if (choix.length === 0) {
        throw new AppError('Veuillez sélectionner au moins 1 sujet de thèse (maximum 3) avant de soumettre.', 400);
      }
      if (choix.length > 3) {
        throw new AppError('Limite dépassée : maximum 3 sujets de thèse autorisés.', 400);
      }

      const docs = draft.documents.filter((d) => d.candidatureId === c.id);
      if (docs.length === 0) {
        throw new AppError('Veuillez déposer au moins un document justificatif (CV ou diplôme) avant la soumission.', 400);
      }

      const now = new Date().toISOString();
      c.statut = 'SOUMISE';
      c.dateSoumission = now;
      c.updatedAt = now;

      pushNotification(draft, {
        destinataireId: c.candidatId,
        titre: 'Candidature soumise avec succès',
        message: `Votre dossier ${c.reference} a été transmis à la commission scientifique pour examen.`,
        type: 'SUCCESS',
        lien: '/candidatures',
      });

      notifyRole(draft, 'COMMISSION', {
        titre: 'Nouvelle candidature soumise',
        message: `Le dossier ${c.reference} de ${c.prenom} ${c.nom} (${choix.length} choix) est prêt pour la présélection.`,
        type: 'INFO',
        lien: '/commission',
      });

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'SOUMISSION_CANDIDATURE',
        entite: 'Candidature',
        entiteId: c.id,
        details: `Soumission définitive de ${c.reference}.`,
        ipAddress: req.ip,
      });

      return enrichCandidature(draft, c);
    });

    res.json({ candidature: result });
  } catch (err) {
    next(err);
  }
}

export async function decidePreselection(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = PreselectionSchema.parse(req.body);
    const user = req.user!;

    const result = await dbStore.transaction((draft) => {
      const c = draft.candidatures.find((item) => item.id === req.params.id);
      if (!c) throw new AppError('Candidature introuvable.', 404);
      if (c.statut === 'BROUILLON') {
        throw new AppError('Impossible d\'examiner un brouillon non soumis.', 400);
      }

      const hasChoice = draft.choixSujets.some(
        (ch) => ch.candidatureId === c.id && ch.sujetId === parsed.sujetId
      );
      if (!hasChoice) {
        throw new AppError('Ce sujet ne fait pas partie des choix du candidat.', 400);
      }

      const now = new Date().toISOString();
      const existing = draft.preselections.find(
        (p) => p.candidatureId === c.id && p.sujetId === parsed.sujetId
      );

      if (existing) {
        existing.decision = parsed.decision;
        existing.commentaire = parsed.commentaire || null;
        existing.commissionUserId = user.id;
        existing.dateDecision = now;
      } else {
        draft.preselections.push({
          id: newId('pres'),
          candidatureId: c.id,
          sujetId: parsed.sujetId,
          commissionUserId: user.id,
          decision: parsed.decision,
          commentaire: parsed.commentaire || null,
          dateDecision: now,
        });
      }

      c.statut = parsed.decision === 'ACCEPTEE' ? 'PRESELECTIONNEE' : 'NON_PRESELECTIONNEE';
      c.updatedAt = now;

      draft.validations.push({
        id: newId('val'),
        cibleType: 'CANDIDATURE',
        cibleId: c.id,
        etape: 'PRESELECTION_COMMISSION',
        auteurId: user.id,
        auteurNom: `${user.prenom} ${user.nom}`,
        auteurRole: user.roleCode,
        decision: parsed.decision,
        commentaire: parsed.commentaire || null,
        dateValidation: now,
      });

      pushNotification(draft, {
        destinataireId: c.candidatId,
        titre: parsed.decision === 'ACCEPTEE' ? 'Dossier présélectionné' : 'Résultat de présélection',
        message:
          parsed.decision === 'ACCEPTEE'
            ? `Félicitations ! Votre candidature ${c.reference} a été présélectionnée pour la phase d'entretien.`
            : `Votre candidature ${c.reference} n'a pas été retenue lors de la présélection.`,
        type: parsed.decision === 'ACCEPTEE' ? 'SUCCESS' : 'ERROR',
        lien: '/candidatures',
      });

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: `PRESELECTION_${parsed.decision}`,
        entite: 'Candidature',
        entiteId: c.id,
        details: `Décision de présélection (${parsed.decision}) pour ${c.reference}.`,
        ipAddress: req.ip,
      });

      return enrichCandidature(draft, c);
    });

    res.json({ candidature: result });
  } catch (err) {
    next(err);
  }
}
