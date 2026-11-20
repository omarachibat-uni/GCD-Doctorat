import { z } from 'zod';

export const RoleCodeEnum = z.enum([
  'CANDIDAT',
  'DIRECTEUR_THESE',
  'COMMISSION',
  'DIRECTEUR_LABO',
  'DIRECTEUR_CED',
  'ADMIN',
]);

export const LoginSchema = z
  .object({
    email: z.string().trim().email('Adresse e-mail institutionnelle invalide.').max(191),
    password: z.string().min(1, 'Le mot de passe est requis.').max(200),
  })
  .strict();

export const RegisterSchema = z
  .object({
    nom: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères.').max(120),
    prenom: z.string().trim().min(2, 'Le prénom doit contenir au moins 2 caractères.').max(120),
    email: z.string().trim().email('Adresse e-mail institutionnelle invalide.').max(191),
    password: z
      .string()
      .min(8, 'Le mot de passe doit contenir au moins 8 caractères.')
      .max(200),
    confirmPassword: z.string().min(1, 'La confirmation du mot de passe est requise.').max(200),
  })
  .strict()
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les deux mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  });

export const UpdateProfileSchema = z.object({
  nom: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères').max(120),
  prenom: z.string().trim().min(2, 'Le prénom doit contenir au moins 2 caractères').max(120),
  telephone: z.string().trim().min(8, 'Numéro de téléphone invalide').max(40).optional().or(z.literal('')),
  dateNaissance: z.string().trim().max(20).optional().or(z.literal('')),
  adresse: z.string().trim().max(255).optional().or(z.literal('')),
  diplome: z.string().trim().max(191).optional().or(z.literal('')),
  etablissementOrigine: z.string().trim().max(191).optional().or(z.literal('')),
  specialite: z.string().trim().max(191).optional().or(z.literal('')),
});

export const AdminUpdateUserSchema = z.object({
  roleCode: RoleCodeEnum.optional(),
  actif: z.boolean().optional(),
  estDoctorant: z.boolean().optional(),
  laboratoireId: z.string().nullable().optional(),
  cedId: z.string().nullable().optional(),
});

export const CreateCategorieSchema = z.object({
  code: z.string().trim().min(2).max(32),
  nom: z.string().trim().min(3, 'Le nom de la catégorie est requis').max(191),
  description: z.string().trim().max(1000).optional().default(''),
});

export const UpdateCategorieSchema = CreateCategorieSchema.partial();

export const CreateLaboratoireSchema = z.object({
  code: z.string().trim().min(2).max(32),
  nom: z.string().trim().min(3).max(255),
  etablissement: z.string().trim().min(2).max(255),
  cedId: z.string().min(1),
  directeurId: z.string().nullable().optional(),
});

export const CreateCampagneSchema = z.object({
  code: z.string().trim().min(2).max(32),
  titre: z.string().trim().min(3).max(255),
  anneeUniversitaire: z.string().trim().min(4).max(32),
  dateOuverture: z.string().min(4),
  dateCloture: z.string().min(4),
  statut: z.enum(['OUVERTE', 'CLOTUREE', 'PLANIFIEE']).default('OUVERTE'),
  maxChoixSujets: z.number().int().min(1).max(5).default(3),
});

export const CreateSujetSchema = z.object({
  titre: z.string().trim().min(8, 'Le titre doit contenir au moins 8 caractères').max(255),
  description: z.string().trim().min(20, 'La description doit être détaillée').max(5000),
  motsCles: z.string().trim().min(3).max(255),
  prerequis: z.string().trim().max(2000).optional().default(''),
  categorieId: z.string().min(1, 'La catégorie scientifique est requise'),
  laboratoireId: z.string().min(1, 'Le laboratoire est requis'),
  campagneId: z.string().min(1, 'La campagne est requise'),
  soumettreImmediatement: z.boolean().optional().default(true),
});

export const UpdateSujetSchema = CreateSujetSchema.partial();

export const ValidateSujetSchema = z.object({
  decision: z.enum(['VALIDER', 'REFUSER', 'PUBLIER']),
  commentaire: z.string().trim().max(2000).optional().default(''),
});

export const SaveCandidatureSchema = z.object({
  campagneId: z.string().min(1),
  nom: z.string().trim().min(2, 'Nom requis').max(120),
  prenom: z.string().trim().min(2, 'Prénom requis').max(120),
  email: z.string().email('Adresse e-mail invalide'),
  telephone: z.string().trim().min(8, 'Téléphone requis').max(40),
  dateNaissance: z.string().trim().min(4, 'Date de naissance requise').max(20),
  adresse: z.string().trim().min(5, 'Adresse requise').max(255),
  diplome: z.string().trim().min(2, 'Diplôme requis').max(191),
  etablissementOrigine: z.string().trim().min(2, 'Établissement requis').max(191),
  specialite: z.string().trim().min(2, 'Spécialité requise').max(191),
  lettreMotivation: z.string().trim().max(5000).optional().default(''),
  sujetIds: z
    .array(z.string().min(1))
    .max(3, 'Vous ne pouvez sélectionner au maximum que 3 sujets de thèse par campagne.'),
});

export const PreselectionSchema = z.object({
  sujetId: z.string().min(1),
  decision: z.enum(['ACCEPTEE', 'REFUSEE']),
  commentaire: z.string().trim().max(2000).optional().default(''),
});

export const CreateEntretienSchema = z.object({
  candidatureId: z.string().min(1),
  sujetId: z.string().min(1),
  dateEntretien: z.string().min(4),
  heureDebut: z.string().min(3),
  mode: z.enum(['PRESENTIEL', 'VISIOCONFERENCE']),
  lieuOuLien: z.string().trim().min(3, 'Le lieu ou le lien de visioconférence est requis').max(255),
});

export const CreateEvaluationSchema = z.object({
  noteSur20: z.number().min(0, 'La note doit être comprise entre 0 et 20').max(20, 'La note doit être comprise entre 0 et 20'),
  commentaire: z.string().trim().min(5, 'Un commentaire d\'évaluation est requis').max(3000),
  decision: z.enum(['ADMIS', 'LISTE_ATTENTE', 'REFUSE']),
  publierResultat: z.boolean().optional().default(true),
});

export const ValidateInscriptionSchema = z.object({
  decision: z.enum(['VERIFIER_DOCUMENTS', 'CONFIRMER', 'REFUSER']),
  commentaireAdmin: z.string().trim().max(2000).optional().default(''),
  cneOuCodeApogee: z.string().trim().max(40).optional(),
});

export const CreateReinscriptionSchema = z.object({
  anneeUniversitaire: z.string().trim().min(4).max(32),
  anneeDoctoraleVisee: z.number().int().min(2).max(6),
  resumeTravaux: z.string().trim().min(20, 'Le résumé des travaux est requis').max(5000),
  publications: z.string().trim().max(3000).optional().default(''),
  titreRapport: z.string().trim().min(5, 'Le titre du rapport est requis').max(255),
  avancementPourcent: z.number().int().min(0).max(100),
  difficultes: z.string().trim().max(2000).optional().default(''),
  perspectives: z.string().trim().max(2000).optional().default(''),
  documentId: z.string().nullable().optional(),
});

export const ValidateReinscriptionSchema = z.object({
  decision: z.enum(['VALIDER', 'REFUSER']),
  commentaire: z.string().trim().min(3, 'Un avis motivé est requis').max(2000),
});

export const UpdateSystemConfigSchema = z.object({
  autoriserCandidatsExternes: z.boolean().optional(),
  tailleMaxDocumentMo: z.number().int().min(1).max(50).optional(),
  justificatifsRequis: z.array(z.string().trim().min(2)).optional(),
});
