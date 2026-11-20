export type RoleCode =
  | 'CANDIDAT'
  | 'DIRECTEUR_THESE'
  | 'COMMISSION'
  | 'DIRECTEUR_LABO'
  | 'DIRECTEUR_CED'
  | 'ADMIN';

export type StatutSujet =
  | 'BROUILLON'
  | 'SOUMIS'
  | 'EN_ATTENTE_VALIDATION'
  | 'VALIDE_LABO'
  | 'VALIDE_CED'
  | 'PUBLIE'
  | 'REFUSE';

export type StatutCandidature =
  | 'BROUILLON'
  | 'SOUMISE'
  | 'EN_COURS_EXAMEN'
  | 'PRESELECTIONNEE'
  | 'NON_PRESELECTIONNEE'
  | 'ENTRETIEN_PROGRAMME'
  | 'ADMISE'
  | 'REFUSEE'
  | 'INSCRIPTION_EN_COURS'
  | 'INSCRITE';

export type StatutInscription =
  | 'EN_ATTENTE_VERIFICATION'
  | 'DOCUMENTS_VERIFIES'
  | 'CONFIRMEE'
  | 'REFUSEE';

export type StatutReinscription =
  | 'BROUILLON'
  | 'SOUMISE'
  | 'AVIS_DIRECTEUR_FAVORABLE'
  | 'AVIS_DIRECTEUR_DEFAVORABLE'
  | 'VALIDE_LABO'
  | 'REFUSE_LABO'
  | 'VALIDE_CED'
  | 'REFUSE_CED';

export type DecisionEvaluation = 'ADMIS' | 'LISTE_ATTENTE' | 'REFUSE';

export interface RoleRecord {
  id: number;
  code: RoleCode;
  libelle: string;
  description: string;
}

export interface CEDRecord {
  id: string;
  code: string;
  nom: string;
  description: string;
  directeurId: string | null;
  createdAt: string;
}

export interface LaboratoireRecord {
  id: string;
  code: string;
  nom: string;
  etablissement: string;
  cedId: string;
  directeurId: string | null;
  createdAt: string;
}

export interface UtilisateurRecord {
  id: string;
  email: string;
  nom: string;
  prenom: string;
  roleId: number;
  roleCode: RoleCode;
  estDoctorant: boolean;
  estCompteDemo?: boolean;
  actif: boolean;
  emailVerifie?: boolean;
  verificationTokenHash?: string | null;
  verificationTokenExpiresAt?: string | null;
  passwordHash?: string | null;
  googleSub?: string | null;
  avatarUrl?: string | null;
  telephone?: string | null;
  dateNaissance?: string | null;
  adresse?: string | null;
  diplome?: string | null;
  etablissementOrigine?: string | null;
  specialite?: string | null;
  laboratoireId?: string | null;
  cedId?: string | null;
  derniereConnexion?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CampagneRecord {
  id: string;
  code: string;
  titre: string;
  anneeUniversitaire: string;
  dateOuverture: string;
  dateCloture: string;
  statut: 'OUVERTE' | 'CLOTUREE' | 'PLANIFIEE';
  maxChoixSujets: number;
  createdAt: string;
}

export interface CategorieRecord {
  id: string;
  code: string;
  nom: string;
  description: string;
  createdAt: string;
}

export interface SujetTheseRecord {
  id: string;
  reference: string;
  titre: string;
  description: string;
  motsCles: string;
  prerequis: string;
  categorieId: string;
  laboratoireId: string;
  cedId: string;
  directeurId: string;
  campagneId: string;
  statut: StatutSujet;
  motifRefus?: string | null;
  dateProposition: string;
  datePublication?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChoixSujetRecord {
  id: string;
  candidatureId: string;
  sujetId: string;
  ordrePriorite: number;
}

export interface CandidatureRecord {
  id: string;
  reference: string;
  candidatId: string;
  campagneId: string;
  statut: StatutCandidature;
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
}

export interface DocumentRecord {
  id: string;
  proprietaireId: string;
  candidatureId?: string | null;
  reinscriptionId?: string | null;
  typeDocument: string;
  nomOriginal: string;
  nomStockage: string;
  mimeType: string;
  tailleOctets: number;
  cheminRelatif: string;
  verifie: boolean;
  verifieParId?: string | null;
  commentaireVerification?: string | null;
  createdAt: string;
}

export interface PreselectionRecord {
  id: string;
  candidatureId: string;
  sujetId: string;
  commissionUserId: string;
  decision: 'ACCEPTEE' | 'REFUSEE';
  commentaire?: string | null;
  dateDecision: string;
}

export interface EntretienRecord {
  id: string;
  candidatureId: string;
  sujetId: string;
  planifieParId: string;
  dateEntretien: string;
  heureDebut: string;
  mode: 'PRESENTIEL' | 'VISIOCONFERENCE';
  lieuOuLien: string;
  statut: 'PROGRAMME' | 'TERMINE' | 'ANNULE';
  convocationPubliee: boolean;
  createdAt: string;
}

export interface EvaluationRecord {
  id: string;
  entretienId: string;
  candidatureId: string;
  sujetId: string;
  evaluateurId: string;
  noteSur20: number;
  commentaire: string;
  decision: DecisionEvaluation;
  resultatPublie: boolean;
  dateEvaluation: string;
}

export interface InscriptionRecord {
  id: string;
  reference: string;
  candidatureId: string;
  candidatId: string;
  sujetId: string;
  laboratoireId: string;
  cedId: string;
  anneeUniversitaire: string;
  statut: StatutInscription;
  dossierVerifie: boolean;
  commentaireAdmin?: string | null;
  valideParId?: string | null;
  dateConfirmation?: string | null;
  createdAt: string;
}

export interface DoctorantRecord {
  id: string;
  utilisateurId: string;
  inscriptionId: string;
  sujetId: string;
  directeurId: string;
  laboratoireId: string;
  cedId: string;
  cneOuCodeApogee: string;
  anneeDoctorale: number;
  statut: 'ACTIF' | 'SUSPENDU' | 'SOUTENU';
  datePremiereInscription: string;
}

export interface ReinscriptionRecord {
  id: string;
  reference: string;
  doctorantId: string;
  anneeUniversitaire: string;
  anneeDoctoraleVisee: number;
  resumeTravaux: string;
  publications?: string | null;
  statut: StatutReinscription;
  createdAt: string;
  updatedAt: string;
}

export interface RapportActiviteRecord {
  id: string;
  reinscriptionId: string;
  documentId?: string | null;
  titre: string;
  avancementPourcent: number;
  difficultes?: string | null;
  perspectives?: string | null;
  dateDepot: string;
}

export interface ValidationRecord {
  id: string;
  cibleType: 'SUJET' | 'CANDIDATURE' | 'INSCRIPTION' | 'REINSCRIPTION';
  cibleId: string;
  etape: string;
  auteurId: string;
  auteurNom: string;
  auteurRole: RoleCode;
  decision: string;
  commentaire?: string | null;
  dateValidation: string;
}

export interface NotificationRecord {
  id: string;
  destinataireId: string;
  titre: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR';
  lien: string;
  lue: boolean;
  createdAt: string;
}

export interface JournalAuditRecord {
  id: string;
  acteurId?: string | null;
  acteurEmail: string;
  acteurRole: string;
  action: string;
  entite: string;
  entiteId: string;
  details?: string | null;
  ipAddress?: string | null;
  createdAt: string;
}

export interface SystemConfigRecord {
  autoriserCandidatsExternes: boolean;
  domaineInstitutionnel: string;
  tailleMaxDocumentMo: number;
  justificatifsRequis: string[];
}

export interface GcdDatabaseState {
  roles: RoleRecord[];
  ceds: CEDRecord[];
  laboratoires: LaboratoireRecord[];
  utilisateurs: UtilisateurRecord[];
  campagnes: CampagneRecord[];
  categories: CategorieRecord[];
  sujets: SujetTheseRecord[];
  candidatures: CandidatureRecord[];
  choixSujets: ChoixSujetRecord[];
  documents: DocumentRecord[];
  preselections: PreselectionRecord[];
  entretiens: EntretienRecord[];
  evaluations: EvaluationRecord[];
  inscriptions: InscriptionRecord[];
  doctorants: DoctorantRecord[];
  reinscriptions: ReinscriptionRecord[];
  rapportsActivite: RapportActiviteRecord[];
  validations: ValidationRecord[];
  notifications: NotificationRecord[];
  journauxAudit: JournalAuditRecord[];
  config: SystemConfigRecord;
}
