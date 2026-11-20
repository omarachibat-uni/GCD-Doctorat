import type { Response } from 'express';
import { dbStore } from '../storage/localStore.ts';
import type { AuthenticatedRequest } from '../middleware/auth.ts';

export function getDashboardStats(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const user = req.user!;

  const sujetsParStatut = [
    { statut: 'Publiés', count: state.sujets.filter((s) => s.statut === 'PUBLIE').length },
    { statut: 'Validés CED', count: state.sujets.filter((s) => s.statut === 'VALIDE_CED').length },
    { statut: 'Validés Labo', count: state.sujets.filter((s) => s.statut === 'VALIDE_LABO').length },
    {
      statut: 'En attente',
      count: state.sujets.filter((s) => ['SOUMIS', 'EN_ATTENTE_VALIDATION'].includes(s.statut)).length,
    },
    { statut: 'Refusés', count: state.sujets.filter((s) => s.statut === 'REFUSE').length },
  ];

  const candidaturesParStatut = [
    { statut: 'Soumises', count: state.candidatures.filter((c) => c.statut === 'SOUMISE').length },
    { statut: 'Présélectionnées', count: state.candidatures.filter((c) => c.statut === 'PRESELECTIONNEE').length },
    { statut: 'Entretien', count: state.candidatures.filter((c) => c.statut === 'ENTRETIEN_PROGRAMME').length },
    { statut: 'Admises', count: state.candidatures.filter((c) => ['ADMISE', 'INSCRIPTION_EN_COURS', 'INSCRITE'].includes(c.statut)).length },
    { statut: 'Refusées', count: state.candidatures.filter((c) => ['REFUSEE', 'NON_PRESELECTIONNEE'].includes(c.statut)).length },
  ];

  const parLaboratoire = state.laboratoires.map((lab) => ({
    code: lab.code,
    sujets: state.sujets.filter((s) => s.laboratoireId === lab.id).length,
    doctorants: state.doctorants.filter((d) => d.laboratoireId === lab.id).length,
  }));

  const myNotifications = state.notifications
    .filter((n) => n.destinataireId === user.id)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  const recentAudits = state.journauxAudit.slice(0, 8);

  if (user.roleCode === 'CANDIDAT') {
    const myCandidatures = state.candidatures.filter((c) => c.candidatId === user.id);
    const myCandIds = new Set(myCandidatures.map((c) => c.id));
    const myChoix = state.choixSujets.filter((ch) => myCandIds.has(ch.candidatureId));
    const myDocs = state.documents.filter((d) => d.proprietaireId === user.id);
    const myEntretiens = state.entretiens.filter((e) => myCandIds.has(e.candidatureId) && e.convocationPubliee);
    const myDoctorant = state.doctorants.find((d) => d.utilisateurId === user.id) || null;
    const myReinscriptions = myDoctorant
      ? state.reinscriptions.filter((r) => r.doctorantId === myDoctorant.id)
      : [];

    res.json({
      roleCode: user.roleCode,
      kpis: {
        mesCandidatures: myCandidatures.length,
        sujetsSelectionnes: myChoix.length,
        documentsDeposes: myDocs.length,
        statutDossier: myCandidatures[0]?.statut || (myDoctorant ? 'INSCRITE' : 'AUCUNE'),
        prochainsEntretiens: myEntretiens.filter((e) => e.statut === 'PROGRAMME').length,
        sujetsPublies: state.sujets.filter((s) => s.statut === 'PUBLIE').length,
        estDoctorant: user.estDoctorant,
        anneeDoctorale: myDoctorant?.anneeDoctorale || null,
        mesReinscriptions: myReinscriptions.length,
      },
      myCandidatures,
      myEntretiens,
      myNotifications,
    });
    return;
  }

  if (user.roleCode === 'DIRECTEUR_THESE') {
    const mySujets = state.sujets.filter((s) => s.directeurId === user.id);
    const mySujetIds = new Set(mySujets.map((s) => s.id));
    const candIds = new Set(
      state.choixSujets.filter((ch) => mySujetIds.has(ch.sujetId)).map((ch) => ch.candidatureId)
    );
    const myDoctorants = state.doctorants.filter((d) => d.directeurId === user.id);
    const myDocIds = new Set(myDoctorants.map((d) => d.id));
    const reinscriptionsAExaminer = state.reinscriptions.filter(
      (r) => myDocIds.has(r.doctorantId) && r.statut === 'SOUMISE'
    );

    res.json({
      roleCode: user.roleCode,
      kpis: {
        sujetsProposes: mySujets.length,
        sujetsValides: mySujets.filter((s) => ['VALIDE_CED', 'PUBLIE'].includes(s.statut)).length,
        candidaturesAssociees: candIds.size,
        doctorantsEncadres: myDoctorants.length,
        reinscriptionsAExaminer: reinscriptionsAExaminer.length,
      },
      sujetsParStatut,
      parLaboratoire,
      myNotifications,
    });
    return;
  }

  if (user.roleCode === 'COMMISSION') {
    const dossiersRecus = state.candidatures.filter((c) => c.statut !== 'BROUILLON');
    const dossiersAExaminer = dossiersRecus.filter((c) => ['SOUMISE', 'EN_COURS_EXAMEN'].includes(c.statut));
    const preselectionnes = dossiersRecus.filter((c) => c.statut === 'PRESELECTIONNEE');
    const entretiensProgrammes = state.entretiens.filter((e) => e.statut === 'PROGRAMME');
    const resultatsAPublier = state.evaluations.filter((ev) => !ev.resultatPublie);

    res.json({
      roleCode: user.roleCode,
      kpis: {
        dossiersRecus: dossiersRecus.length,
        dossiersAExaminer: dossiersAExaminer.length,
        candidatsPreselectionnes: preselectionnes.length,
        entretiensProgrammes: entretiensProgrammes.length,
        resultatsAPublier: resultatsAPublier.length,
      },
      candidaturesParStatut,
      myNotifications,
    });
    return;
  }

  if (user.roleCode === 'DIRECTEUR_LABO') {
    const labSujets = user.laboratoireId
      ? state.sujets.filter((s) => s.laboratoireId === user.laboratoireId)
      : state.sujets;
    const labDocs = user.laboratoireId
      ? state.doctorants.filter((d) => d.laboratoireId === user.laboratoireId)
      : state.doctorants;
    const labDocIds = new Set(labDocs.map((d) => d.id));
    const reinsEnAttente = state.reinscriptions.filter(
      (r) => labDocIds.has(r.doctorantId) && r.statut === 'AVIS_DIRECTEUR_FAVORABLE'
    );

    res.json({
      roleCode: user.roleCode,
      kpis: {
        sujetsEnAttente: labSujets.filter((s) => ['SOUMIS', 'EN_ATTENTE_VALIDATION'].includes(s.statut)).length,
        sujetsValides: labSujets.filter((s) => ['VALIDE_LABO', 'VALIDE_CED', 'PUBLIE'].includes(s.statut)).length,
        doctorantsLabo: labDocs.length,
        reinscriptionsEnAttente: reinsEnAttente.length,
      },
      sujetsParStatut,
      parLaboratoire,
      myNotifications,
    });
    return;
  }

  if (user.roleCode === 'DIRECTEUR_CED') {
    res.json({
      roleCode: user.roleCode,
      kpis: {
        sujetsAValider: state.sujets.filter((s) => s.statut === 'VALIDE_LABO').length,
        sujetsProposes: state.sujets.length,
        reinscriptionsAValider: state.reinscriptions.filter((r) => r.statut === 'VALIDE_LABO').length,
        doctorantsInscrits: state.doctorants.length,
        campagnesActives: state.campagnes.filter((c) => c.statut === 'OUVERTE').length,
      },
      sujetsParStatut,
      candidaturesParStatut,
      parLaboratoire,
      myNotifications,
      recentAudits,
    });
    return;
  }

  // ADMIN
  res.json({
    roleCode: user.roleCode,
    kpis: {
      totalUtilisateurs: state.utilisateurs.length,
      totalCandidats: state.utilisateurs.filter((u) => u.roleCode === 'CANDIDAT').length,
      totalSujets: state.sujets.length,
      totalCandidatures: state.candidatures.length,
      totalInscriptions: state.inscriptions.length,
      totalReinscriptions: state.reinscriptions.length,
      inscriptionsEnAttente: state.inscriptions.filter((i) => i.statut !== 'CONFIRMEE' && i.statut !== 'REFUSEE').length,
    },
    sujetsParStatut,
    candidaturesParStatut,
    parLaboratoire,
    myNotifications,
    recentAudits,
  });
}
