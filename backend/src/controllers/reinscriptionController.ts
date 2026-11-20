import type { Response, NextFunction } from 'express';
import { dbStore, newId } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { CreateReinscriptionSchema, ValidateReinscriptionSchema } from '../validators/schemas.ts';
import { appendAuditLog } from '../services/auditService.ts';
import { notifyRole, pushNotification } from '../services/notificationService.ts';
import type { GcdDatabaseState, ReinscriptionRecord } from '../types/domain.ts';

function enrichReinscription(state: GcdDatabaseState, r: ReinscriptionRecord) {
  const doctorant = state.doctorants.find((d) => d.id === r.doctorantId);
  const user = doctorant ? state.utilisateurs.find((u) => u.id === doctorant.utilisateurId) : undefined;
  const sujet = doctorant ? state.sujets.find((s) => s.id === doctorant.sujetId) : undefined;
  const directeur = doctorant ? state.utilisateurs.find((u) => u.id === doctorant.directeurId) : undefined;
  const labo = doctorant ? state.laboratoires.find((l) => l.id === doctorant.laboratoireId) : undefined;
  const ced = doctorant ? state.ceds.find((c) => c.id === doctorant.cedId) : undefined;
  const rapport = state.rapportsActivite.find((rap) => rap.reinscriptionId === r.id) || null;
  const documents = state.documents.filter((d) => d.reinscriptionId === r.id || (rapport?.documentId && d.id === rapport.documentId));
  const validations = state.validations.filter((v) => v.cibleType === 'REINSCRIPTION' && v.cibleId === r.id);

  return {
    ...r,
    doctorantNom: user ? `${user.prenom} ${user.nom}` : 'Doctorant',
    doctorantEmail: user?.email || '',
    cneOuCodeApogee: doctorant?.cneOuCodeApogee || '',
    anneeDoctoraleActuelle: doctorant?.anneeDoctorale || 1,
    sujetReference: sujet?.reference || '',
    sujetTitre: sujet?.titre || '',
    directeurId: doctorant?.directeurId || '',
    directeurNom: directeur ? `${directeur.prenom} ${directeur.nom}` : '',
    laboratoireId: doctorant?.laboratoireId || '',
    laboratoireCode: labo?.code || '',
    laboratoireNom: labo?.nom || '',
    cedId: doctorant?.cedId || '',
    cedNom: ced?.nom || '',
    rapportActivite: rapport,
    documents,
    validations,
  };
}

export function listReinscriptions(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const user = req.user!;

  let list = state.reinscriptions.slice();
  if (user.roleCode === 'CANDIDAT') {
    const doc = state.doctorants.find((d) => d.utilisateurId === user.id);
    list = doc ? list.filter((r) => r.doctorantId === doc.id) : [];
  } else if (user.roleCode === 'DIRECTEUR_THESE') {
    const myDocIds = new Set(state.doctorants.filter((d) => d.directeurId === user.id).map((d) => d.id));
    list = list.filter((r) => myDocIds.has(r.doctorantId));
  } else if (user.roleCode === 'DIRECTEUR_LABO' && user.laboratoireId) {
    const labDocIds = new Set(state.doctorants.filter((d) => d.laboratoireId === user.laboratoireId).map((d) => d.id));
    list = list.filter((r) => labDocIds.has(r.doctorantId));
  }

  list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  // Also return supervised doctorants for directors/lab/CED/admin
  let doctorants = state.doctorants.slice();
  if (user.roleCode === 'CANDIDAT') {
    doctorants = doctorants.filter((d) => d.utilisateurId === user.id);
  } else if (user.roleCode === 'DIRECTEUR_THESE') {
    doctorants = doctorants.filter((d) => d.directeurId === user.id);
  } else if (user.roleCode === 'DIRECTEUR_LABO' && user.laboratoireId) {
    doctorants = doctorants.filter((d) => d.laboratoireId === user.laboratoireId);
  }

  const enrichedDoctorants = doctorants.map((d) => {
    const u = state.utilisateurs.find((usr) => usr.id === d.utilisateurId);
    const s = state.sujets.find((suj) => suj.id === d.sujetId);
    const dir = state.utilisateurs.find((usr) => usr.id === d.directeurId);
    const lab = state.laboratoires.find((l) => l.id === d.laboratoireId);
    return {
      ...d,
      nomComplet: u ? `${u.prenom} ${u.nom}` : '',
      email: u?.email || '',
      sujetTitre: s?.titre || '',
      sujetReference: s?.reference || '',
      directeurNom: dir ? `${dir.prenom} ${dir.nom}` : '',
      laboratoireCode: lab?.code || '',
    };
  });

  res.json({
    reinscriptions: list.map((r) => enrichReinscription(state, r)),
    doctorants: enrichedDoctorants,
  });
}

export async function createReinscription(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = CreateReinscriptionSchema.parse(req.body);
    const user = req.user!;

    const created = await dbStore.transaction((draft) => {
      const doctorant = draft.doctorants.find((d) => d.utilisateurId === user.id);
      if (!doctorant) {
        throw new AppError(
          'Seuls les doctorants officiellement inscrits peuvent déposer une demande de réinscription.',
          403
        );
      }

      const duplicate = draft.reinscriptions.find(
        (r) => r.doctorantId === doctorant.id && r.anneeUniversitaire === parsed.anneeUniversitaire
      );
      if (duplicate) {
        throw new AppError(
          `Une demande de réinscription existe déjà pour l'année universitaire ${parsed.anneeUniversitaire}.`,
          400
        );
      }

      const now = new Date().toISOString();
      const seq = String(draft.reinscriptions.length + 32).padStart(4, '0');
      const reinscription: ReinscriptionRecord = {
        id: newId('reins'),
        reference: `REINS-2026-${seq}`,
        doctorantId: doctorant.id,
        anneeUniversitaire: parsed.anneeUniversitaire,
        anneeDoctoraleVisee: parsed.anneeDoctoraleVisee,
        resumeTravaux: parsed.resumeTravaux,
        publications: parsed.publications || '',
        statut: 'SOUMISE',
        createdAt: now,
        updatedAt: now,
      };
      draft.reinscriptions.unshift(reinscription);

      draft.rapportsActivite.unshift({
        id: newId('rap'),
        reinscriptionId: reinscription.id,
        documentId: parsed.documentId || null,
        titre: parsed.titreRapport,
        avancementPourcent: parsed.avancementPourcent,
        difficultes: parsed.difficultes || '',
        perspectives: parsed.perspectives || '',
        dateDepot: now,
      });

      if (parsed.documentId) {
        const doc = draft.documents.find((d) => d.id === parsed.documentId);
        if (doc) doc.reinscriptionId = reinscription.id;
      }

      pushNotification(draft, {
        destinataireId: doctorant.directeurId,
        titre: 'Demande de réinscription à examiner',
        message: `${user.prenom} ${user.nom} a soumis son rapport d'activité et sa demande de réinscription (${reinscription.reference}) en ${parsed.anneeDoctoraleVisee}e année.`,
        type: 'INFO',
        lien: '/reinscriptions',
      });

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'SOUMISSION_REINSCRIPTION',
        entite: 'Reinscription',
        entiteId: reinscription.id,
        details: `Soumission de ${reinscription.reference} (avancement ${parsed.avancementPourcent}%).`,
        ipAddress: req.ip,
      });

      return enrichReinscription(draft, reinscription);
    });

    res.status(201).json({ reinscription: created });
  } catch (err) {
    next(err);
  }
}

export async function validateReinscription(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = ValidateReinscriptionSchema.parse(req.body);
    const user = req.user!;

    const updated = await dbStore.transaction((draft) => {
      const reins = draft.reinscriptions.find((r) => r.id === req.params.id);
      if (!reins) throw new AppError('Demande de réinscription introuvable.', 404);

      const doctorant = draft.doctorants.find((d) => d.id === reins.doctorantId);
      if (!doctorant) throw new AppError('Profil doctorant introuvable.', 404);

      const now = new Date().toISOString();
      let etape = '';
      let decisionRecord = '';

      if (user.roleCode === 'DIRECTEUR_THESE') {
        if (doctorant.directeurId !== user.id) {
          throw new AppError('Vous n\'encadrez pas ce doctorant.', 403);
        }
        if (reins.statut !== 'SOUMISE') {
          throw new AppError('Cette demande n\'est pas à l\'étape d\'avis du directeur de thèse.', 400);
        }
        etape = 'AVIS_DIRECTEUR_THESE';
        if (parsed.decision === 'VALIDER') {
          reins.statut = 'AVIS_DIRECTEUR_FAVORABLE';
          decisionRecord = 'AVIS_FAVORABLE';
          notifyRole(draft, 'DIRECTEUR_LABO', {
            titre: 'Réinscription avec avis favorable du directeur',
            message: `La demande ${reins.reference} a reçu l'avis favorable du directeur de thèse et attend la validation du laboratoire.`,
            type: 'INFO',
            lien: '/reinscriptions',
            laboratoireId: doctorant.laboratoireId,
          });
        } else {
          reins.statut = 'AVIS_DIRECTEUR_DEFAVORABLE';
          decisionRecord = 'AVIS_DEFAVORABLE';
          pushNotification(draft, {
            destinataireId: doctorant.utilisateurId,
            titre: 'Avis défavorable sur votre réinscription',
            message: `Le directeur de thèse a émis un avis défavorable sur ${reins.reference} : ${parsed.commentaire}`,
            type: 'ERROR',
            lien: '/reinscriptions',
          });
        }
      } else if (user.roleCode === 'DIRECTEUR_LABO') {
        if (reins.statut !== 'AVIS_DIRECTEUR_FAVORABLE') {
          throw new AppError('La réinscription requiert d\'abord un avis favorable du directeur de thèse.', 400);
        }
        etape = 'VALIDATION_LABORATOIRE';
        if (parsed.decision === 'VALIDER') {
          reins.statut = 'VALIDE_LABO';
          decisionRecord = 'VALIDE';
          notifyRole(draft, 'DIRECTEUR_CED', {
            titre: 'Réinscription validée par le laboratoire',
            message: `La demande ${reins.reference} a été validée par le directeur de laboratoire et attend la confirmation du CED.`,
            type: 'INFO',
            lien: '/reinscriptions',
            cedId: doctorant.cedId,
          });
        } else {
          reins.statut = 'REFUSE_LABO';
          decisionRecord = 'REFUSE';
          pushNotification(draft, {
            destinataireId: doctorant.utilisateurId,
            titre: 'Réinscription refusée par le laboratoire',
            message: `Le directeur de laboratoire a refusé ${reins.reference} : ${parsed.commentaire}`,
            type: 'ERROR',
            lien: '/reinscriptions',
          });
        }
      } else if (user.roleCode === 'DIRECTEUR_CED' || user.roleCode === 'ADMIN') {
        if (reins.statut !== 'VALIDE_LABO') {
          throw new AppError('La réinscription doit d\'abord être validée par le directeur de laboratoire.', 400);
        }
        etape = 'CONFIRMATION_CED';
        if (parsed.decision === 'VALIDER') {
          reins.statut = 'VALIDE_CED';
          decisionRecord = 'VALIDE_DEFINITIF';
          doctorant.anneeDoctorale = reins.anneeDoctoraleVisee;

          pushNotification(draft, {
            destinataireId: doctorant.utilisateurId,
            titre: 'Réinscription annuelle validée',
            message: `Félicitations ! Votre réinscription (${reins.reference}) en ${reins.anneeDoctoraleVisee}e année de doctorat a été confirmée par le CED.`,
            type: 'SUCCESS',
            lien: '/reinscriptions',
          });
          pushNotification(draft, {
            destinataireId: doctorant.directeurId,
            titre: 'Réinscription confirmée par le CED',
            message: `La réinscription ${reins.reference} de votre doctorant a été validée définitivement.`,
            type: 'SUCCESS',
            lien: '/reinscriptions',
          });
        } else {
          reins.statut = 'REFUSE_CED';
          decisionRecord = 'REFUSE';
          pushNotification(draft, {
            destinataireId: doctorant.utilisateurId,
            titre: 'Réinscription refusée par le CED',
            message: `La direction du CED a refusé ${reins.reference} : ${parsed.commentaire}`,
            type: 'ERROR',
            lien: '/reinscriptions',
          });
        }
      } else {
        throw new AppError('Vous n\'avez pas les droits nécessaires pour valider cette réinscription.', 403);
      }

      reins.updatedAt = now;
      draft.validations.push({
        id: newId('val'),
        cibleType: 'REINSCRIPTION',
        cibleId: reins.id,
        etape,
        auteurId: user.id,
        auteurNom: `${user.prenom} ${user.nom}`,
        auteurRole: user.roleCode,
        decision: decisionRecord,
        commentaire: parsed.commentaire,
        dateValidation: now,
      });

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: `REINSCRIPTION_${decisionRecord}`,
        entite: 'Reinscription',
        entiteId: reins.id,
        details: `${etape} : ${decisionRecord} (${reins.reference}).`,
        ipAddress: req.ip,
      });

      return enrichReinscription(draft, reins);
    });

    res.json({ reinscription: updated });
  } catch (err) {
    next(err);
  }
}
