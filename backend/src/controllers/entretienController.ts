import type { Response, NextFunction } from 'express';
import { dbStore, newId } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { CreateEntretienSchema, CreateEvaluationSchema } from '../validators/schemas.ts';
import { appendAuditLog } from '../services/auditService.ts';
import { notifyRole, pushNotification } from '../services/notificationService.ts';
import type { EntretienRecord, GcdDatabaseState } from '../types/domain.ts';

function enrichEntretien(state: GcdDatabaseState, e: EntretienRecord, hideUnpublishedEval: boolean) {
  const cand = state.candidatures.find((c) => c.id === e.candidatureId);
  const sujet = state.sujets.find((s) => s.id === e.sujetId);
  const labo = sujet ? state.laboratoires.find((l) => l.id === sujet.laboratoireId) : undefined;
  const planificateur = state.utilisateurs.find((u) => u.id === e.planifieParId);
  const evaluations = state.evaluations
    .filter((ev) => ev.entretienId === e.id)
    .filter((ev) => !hideUnpublishedEval || ev.resultatPublie)
    .map((ev) => {
      const evalUser = state.utilisateurs.find((u) => u.id === ev.evaluateurId);
      return {
        ...ev,
        evaluateurNom: evalUser ? `${evalUser.prenom} ${evalUser.nom}` : 'Commission',
      };
    });

  return {
    ...e,
    candidatureReference: cand?.reference || '',
    candidatId: cand?.candidatId || '',
    candidatNom: cand ? `${cand.prenom} ${cand.nom}` : 'Candidat',
    candidatEmail: cand?.email || '',
    sujetReference: sujet?.reference || '',
    sujetTitre: sujet?.titre || '',
    laboratoireCode: labo?.code || '',
    planifieParNom: planificateur ? `${planificateur.prenom} ${planificateur.nom}` : '',
    evaluations,
  };
}

export function listEntretiens(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const user = req.user!;

  let list = state.entretiens.slice();
  const isCandidate = user.roleCode === 'CANDIDAT';

  if (isCandidate) {
    const myCandIds = new Set(state.candidatures.filter((c) => c.candidatId === user.id).map((c) => c.id));
    list = list.filter((e) => myCandIds.has(e.candidatureId) && e.convocationPubliee);
  } else if (user.roleCode === 'DIRECTEUR_THESE') {
    const mySujetIds = new Set(state.sujets.filter((s) => s.directeurId === user.id).map((s) => s.id));
    list = list.filter((e) => mySujetIds.has(e.sujetId));
  }

  list.sort((a, b) => `${b.dateEntretien}T${b.heureDebut}`.localeCompare(`${a.dateEntretien}T${a.heureDebut}`));

  res.json({
    entretiens: list.map((e) => enrichEntretien(state, e, isCandidate)),
  });
}

export async function createEntretien(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = CreateEntretienSchema.parse(req.body);
    const user = req.user!;

    const created = await dbStore.transaction((draft) => {
      const cand = draft.candidatures.find((c) => c.id === parsed.candidatureId);
      if (!cand) throw new AppError('Candidature introuvable.', 404);
      const sujet = draft.sujets.find((s) => s.id === parsed.sujetId);
      if (!sujet) throw new AppError('Sujet de thèse introuvable.', 404);

      if (!['PRESELECTIONNEE', 'SOUMISE', 'EN_COURS_EXAMEN', 'ENTRETIEN_PROGRAMME'].includes(cand.statut)) {
        throw new AppError('Cette candidature ne peut pas faire l\'objet d\'une convocation dans son statut actuel.', 400);
      }

      const now = new Date().toISOString();
      const entretien: EntretienRecord = {
        id: newId('ent'),
        candidatureId: cand.id,
        sujetId: sujet.id,
        planifieParId: user.id,
        dateEntretien: parsed.dateEntretien,
        heureDebut: parsed.heureDebut,
        mode: parsed.mode,
        lieuOuLien: parsed.lieuOuLien,
        statut: 'PROGRAMME',
        convocationPubliee: true,
        createdAt: now,
      };

      draft.entretiens.unshift(entretien);
      cand.statut = 'ENTRETIEN_PROGRAMME';
      cand.updatedAt = now;

      pushNotification(draft, {
        destinataireId: cand.candidatId,
        titre: 'Entretien doctoral programmé',
        message: `Convocation : Entretien le ${parsed.dateEntretien} à ${parsed.heureDebut} (${parsed.mode === 'PRESENTIEL' ? 'Présentiel' : 'Visioconférence'} — ${parsed.lieuOuLien}) pour le sujet ${sujet.reference}.`,
        type: 'WARNING',
        lien: '/entretiens',
      });

      pushNotification(draft, {
        destinataireId: sujet.directeurId,
        titre: 'Entretien planifié sur votre sujet',
        message: `Un entretien est programmé le ${parsed.dateEntretien} à ${parsed.heureDebut} pour ${cand.prenom} ${cand.nom} (${sujet.reference}).`,
        type: 'INFO',
        lien: '/commission',
      });

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'PLANIFICATION_ENTRETIEN',
        entite: 'Entretien',
        entiteId: entretien.id,
        details: `Entretien planifié pour ${cand.reference} le ${parsed.dateEntretien} à ${parsed.heureDebut}.`,
        ipAddress: req.ip,
      });

      return enrichEntretien(draft, entretien, false);
    });

    res.status(201).json({ entretien: created });
  } catch (err) {
    next(err);
  }
}

export async function submitEvaluation(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = CreateEvaluationSchema.parse(req.body);
    const user = req.user!;

    const result = await dbStore.transaction((draft) => {
      const entretien = draft.entretiens.find((e) => e.id === req.params.id);
      if (!entretien) throw new AppError('Entretien introuvable.', 404);

      const cand = draft.candidatures.find((c) => c.id === entretien.candidatureId);
      if (!cand) throw new AppError('Candidature associée introuvable.', 404);

      const sujet = draft.sujets.find((s) => s.id === entretien.sujetId);
      if (!sujet) throw new AppError('Sujet associé introuvable.', 404);

      const now = new Date().toISOString();
      let evaluation = draft.evaluations.find(
        (ev) => ev.entretienId === entretien.id && ev.evaluateurId === user.id
      );

      if (evaluation) {
        evaluation.noteSur20 = parsed.noteSur20;
        evaluation.commentaire = parsed.commentaire;
        evaluation.decision = parsed.decision;
        evaluation.resultatPublie = parsed.publierResultat;
        evaluation.dateEvaluation = now;
      } else {
        evaluation = {
          id: newId('eval'),
          entretienId: entretien.id,
          candidatureId: cand.id,
          sujetId: sujet.id,
          evaluateurId: user.id,
          noteSur20: parsed.noteSur20,
          commentaire: parsed.commentaire,
          decision: parsed.decision,
          resultatPublie: parsed.publierResultat,
          dateEvaluation: now,
        };
        draft.evaluations.unshift(evaluation);
      }

      entretien.statut = 'TERMINE';

      if (parsed.decision === 'ADMIS') {
        cand.statut = 'ADMISE';
        // Automatically create Inscription record if not already present
        const existingInsc = draft.inscriptions.find((i) => i.candidatureId === cand.id);
        if (!existingInsc) {
          const camp = draft.campagnes.find((cp) => cp.id === cand.campagneId);
          const seq = String(draft.inscriptions.length + 20).padStart(4, '0');
          draft.inscriptions.unshift({
            id: newId('insc'),
            reference: `INSC-2026-${seq}`,
            candidatureId: cand.id,
            candidatId: cand.candidatId,
            sujetId: sujet.id,
            laboratoireId: sujet.laboratoireId,
            cedId: sujet.cedId,
            anneeUniversitaire: camp?.anneeUniversitaire || '2026-2027',
            statut: 'EN_ATTENTE_VERIFICATION',
            dossierVerifie: false,
            commentaireAdmin: 'Dossier transmis automatiquement suite à l\'admission en commission.',
            createdAt: now,
          });

          notifyRole(draft, 'ADMIN', {
            titre: 'Nouveau candidat admis à inscrire',
            message: `${cand.prenom} ${cand.nom} (${cand.reference}) a été admis(e) et attend la validation de son inscription administrative.`,
            type: 'INFO',
            lien: '/inscriptions',
          });
        }
      } else if (parsed.decision === 'REFUSE') {
        cand.statut = 'REFUSEE';
      }
      cand.updatedAt = now;

      draft.validations.push({
        id: newId('val'),
        cibleType: 'CANDIDATURE',
        cibleId: cand.id,
        etape: 'EVALUATION_ENTRETIEN',
        auteurId: user.id,
        auteurNom: `${user.prenom} ${user.nom}`,
        auteurRole: user.roleCode,
        decision: `${parsed.decision} (${parsed.noteSur20}/20)`,
        commentaire: parsed.commentaire,
        dateValidation: now,
      });

      if (parsed.publierResultat) {
        pushNotification(draft, {
          destinataireId: cand.candidatId,
          titre: 'Résultat d\'entretien disponible',
          message:
            parsed.decision === 'ADMIS'
              ? `Félicitations ! Vous êtes admis(e) en doctorat (Note : ${parsed.noteSur20}/20). Consultez les instructions d'inscription administrative.`
              : `Le résultat de votre entretien (${parsed.decision}) est disponible dans votre espace.`,
          type: parsed.decision === 'ADMIS' ? 'SUCCESS' : 'INFO',
          lien: parsed.decision === 'ADMIS' ? '/inscriptions' : '/entretiens',
        });
      }

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'ENREGISTREMENT_EVALUATION',
        entite: 'Evaluation',
        entiteId: evaluation.id,
        details: `Note ${parsed.noteSur20}/20 — Décision ${parsed.decision} pour ${cand.reference}.`,
        ipAddress: req.ip,
      });

      return enrichEntretien(draft, entretien, false);
    });

    res.json({ entretien: result });
  } catch (err) {
    next(err);
  }
}

export async function publishEvaluationResult(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const user = req.user!;
    const result = await dbStore.transaction((draft) => {
      const ev = draft.evaluations.find((item) => item.entretienId === req.params.id);
      if (!ev) throw new AppError('Aucune évaluation enregistrée pour cet entretien.', 404);
      ev.resultatPublie = true;

      const cand = draft.candidatures.find((c) => c.id === ev.candidatureId);
      if (cand) {
        pushNotification(draft, {
          destinataireId: cand.candidatId,
          titre: 'Résultat d\'admission publié',
          message: `Votre résultat d'entretien pour ${cand.reference} est désormais consultable.`,
          type: ev.decision === 'ADMIS' ? 'SUCCESS' : 'INFO',
          lien: '/entretiens',
        });
      }

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'PUBLICATION_RESULTAT',
        entite: 'Evaluation',
        entiteId: ev.id,
        details: `Publication du résultat pour l'entretien ${req.params.id}.`,
        ipAddress: req.ip,
      });

      const entretien = draft.entretiens.find((e) => e.id === req.params.id)!;
      return enrichEntretien(draft, entretien, false);
    });

    res.json({ entretien: result });
  } catch (err) {
    next(err);
  }
}
