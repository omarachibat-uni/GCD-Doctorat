export type RoleCode =
  | 'CANDIDAT'
  | 'DIRECTEUR_THESE'
  | 'COMMISSION'
  | 'DIRECTEUR_LABO'
  | 'DIRECTEUR_CED'
  | 'ADMIN';

export const ROLE_LABELS: Record<RoleCode, string> = {
  CANDIDAT: 'Candidat / Doctorant',
  DIRECTEUR_THESE: 'Directeur de thèse',
  COMMISSION: 'Commission scientifique',
  DIRECTEUR_LABO: 'Directeur de laboratoire',
  DIRECTEUR_CED: 'Directeur du CED',
  ADMIN: 'Administrateur',
};

export const ROLE_DASHBOARD_PATHS: Record<RoleCode, string> = {
  CANDIDAT: '/espace-candidat',
  DIRECTEUR_THESE: '/espace-directeur',
  COMMISSION: '/espace-commission',
  DIRECTEUR_LABO: '/espace-laboratoire',
  DIRECTEUR_CED: '/espace-ced',
  ADMIN: '/espace-administration',
};

export function getRoleDashboardPath(roleCode: RoleCode): string {
  return ROLE_DASHBOARD_PATHS[roleCode] || '/espace-candidat';
}

export interface Utilisateur {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  roleId: number;
  roleCode: RoleCode;
  estDoctorant: boolean;
  actif: boolean;
  avatarUrl?: string | null;
  telephone?: string | null;
  dateNaissance?: string | null;
  adresse?: string | null;
  diplome?: string | null;
  etablissementOrigine?: string | null;
  specialite?: string | null;
  laboratoireId?: string | null;
  laboratoireCode?: string | null;
  cedId?: string | null;
  cedCode?: string | null;
  derniereConnexion?: string | null;
  createdAt: string;
}

export interface DemoAccount {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  roleCode: RoleCode;
  roleLabel?: string;
  estDoctorant: boolean;
  specialite: string;
  passwordHint?: string;
}

export interface AuthConfig {
  googleConfigured: boolean;
  googleTemporarilyDisabled?: boolean;
  emailVerificationConfigured?: boolean;
  demoModeEnabled: boolean;
  allowedDomain: string;
  allowExternalCandidates: boolean;
  callbackUrl: string;
  demoAccounts: DemoAccount[];
}

export interface ValidationItem {
  id: string;
  cibleType: string;
  cibleId: string;
  etape: string;
  auteurId: string;
  auteurNom: string;
  auteurRole: RoleCode;
  decision: string;
  commentaire?: string | null;
  dateValidation: string;
}

export interface DocumentItem {
  id: string;
  proprietaireId: string;
  candidatureId?: string | null;
  reinscriptionId?: string | null;
  typeDocument: string;
  nomOriginal: string;
  mimeType: string;
  tailleOctets: number;
  verifie: boolean;
  createdAt: string;
}

export interface SujetThese {
  id: string;
  reference: string;
  titre: string;
  description: string;
  motsCles: string;
  prerequis: string;
  categorieId: string;
  categorieNom: string;
  laboratoireId: string;
  laboratoireCode: string;
  laboratoireNom: string;
  cedId: string;
  cedNom: string;
  directeurId: string;
  directeurNom: string;
  campagneId: string;
  campagneTitre: string;
  statut: string;
  motifRefus?: string | null;
  dateProposition: string;
  datePublication?: string | null;
  nbCandidatures: number;
  validations: ValidationItem[];
}

export interface PublicSujet {
  id: string;
  reference: string;
  titre: string;
  description: string;
  motsCles: string;
  prerequis: string;
  categorieId: string;
  categorieNom: string;
  laboratoireId: string;
  laboratoireCode: string;
  laboratoireNom: string;
  cedId: string;
  cedNom: string;
  directeurNom: string;
  campagneId: string;
  campagneTitre: string;
  datePublication: string;
  statutCandidature: string;
}

export interface PublicCatalogueResponse {
  sujets: PublicSujet[];
  totalOuverts: number;
  campagneActive: {
    id: string;
    titre: string;
    anneeUniversitaire: string;
    dateCloture: string;
  } | null;
  categories: Array<{ id: string; code: string; nom: string }>;
  laboratoires: Array<{ id: string; code: string; nom: string; etablissement: string }>;
}

export interface ChoixSujetItem {
  id: string;
  sujetId: string;
  ordrePriorite: number;
  sujetReference: string;
  sujetTitre: string;
  laboratoireCode: string;
  directeurNom: string;
}

export interface Candidature {
  id: string;
  reference: string;
  candidatId: string;
  campagneId: string;
  campagneTitre: string;
  statut: string;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  dateNaissance: string;
  adresse: string;
  diplome: string;
  etablissementOrigine: string;
  specialite: string;
  lettreMotivation?: string | null;
  dateSoumission?: string | null;
  createdAt: string;
  updatedAt: string;
  choixSujets: ChoixSujetItem[];
  documents: DocumentItem[];
  preselections: Array<{
    id: string;
    sujetId: string;
    decision: 'ACCEPTEE' | 'REFUSEE';
    commentaire?: string | null;
    dateDecision: string;
  }>;
  entretiens: Entretien[];
  evaluations: Evaluation[];
  validations: ValidationItem[];
}

export interface Evaluation {
  id: string;
  entretienId: string;
  candidatureId: string;
  sujetId: string;
  evaluateurId: string;
  evaluateurNom?: string;
  noteSur20: number;
  commentaire: string;
  decision: 'ADMIS' | 'LISTE_ATTENTE' | 'REFUSE';
  resultatPublie: boolean;
  dateEvaluation: string;
}

export interface Entretien {
  id: string;
  candidatureId: string;
  candidatureReference: string;
  candidatId: string;
  candidatNom: string;
  candidatEmail: string;
  sujetId: string;
  sujetReference: string;
  sujetTitre: string;
  laboratoireCode: string;
  dateEntretien: string;
  heureDebut: string;
  mode: 'PRESENTIEL' | 'VISIOCONFERENCE';
  lieuOuLien: string;
  statut: 'PROGRAMME' | 'TERMINE' | 'ANNULE';
  convocationPubliee: boolean;
  evaluations: Evaluation[];
}

export interface Inscription {
  id: string;
  reference: string;
  candidatureId: string;
  candidatureReference: string;
  candidatId: string;
  candidatNom: string;
  candidatEmail: string;
  sujetId: string;
  sujetReference: string;
  sujetTitre: string;
  directeurNom: string;
  laboratoireCode: string;
  laboratoireNom: string;
  cedNom: string;
  anneeUniversitaire: string;
  statut: string;
  dossierVerifie: boolean;
  commentaireAdmin?: string | null;
  dateConfirmation?: string | null;
  createdAt: string;
  documents: DocumentItem[];
  validations: ValidationItem[];
}

export interface DoctorantProfile {
  id: string;
  utilisateurId: string;
  cneOuCodeApogee: string;
  anneeDoctorale: number;
  statut: string;
  nomComplet?: string;
  email?: string;
  sujetTitre?: string;
  sujetReference?: string;
  directeurNom?: string;
  laboratoireCode?: string;
  datePremiereInscription: string;
}

export interface Reinscription {
  id: string;
  reference: string;
  doctorantId: string;
  doctorantNom: string;
  doctorantEmail: string;
  cneOuCodeApogee: string;
  anneeDoctoraleActuelle: number;
  anneeUniversitaire: string;
  anneeDoctoraleVisee: number;
  resumeTravaux: string;
  publications?: string | null;
  sujetReference: string;
  sujetTitre: string;
  directeurNom: string;
  laboratoireCode: string;
  cedNom: string;
  statut: string;
  createdAt: string;
  rapportActivite?: {
    id: string;
    titre: string;
    avancementPourcent: number;
    difficultes?: string | null;
    perspectives?: string | null;
    documentId?: string | null;
  } | null;
  documents: DocumentItem[];
  validations: ValidationItem[];
}

export interface NotificationItem {
  id: string;
  titre: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  lien: string;
  lue: boolean;
  createdAt: string;
}

export interface Referentiels {
  roles: Array<{ id: number; code: RoleCode; libelle: string; description: string }>;
  ceds: Array<{ id: string; code: string; nom: string; description: string }>;
  laboratoires: Array<{ id: string; code: string; nom: string; etablissement: string; cedId: string }>;
  categories: Array<{ id: string; code: string; nom: string; description: string }>;
  campagnes: Array<{
    id: string;
    code: string;
    titre: string;
    anneeUniversitaire: string;
    dateOuverture: string;
    dateCloture: string;
    statut: string;
    maxChoixSujets: number;
  }>;
  config: {
    autoriserCandidatsExternes: boolean;
    domaineInstitutionnel: string;
    tailleMaxDocumentMo: number;
    justificatifsRequis: string[];
  };
}
