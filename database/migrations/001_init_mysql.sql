-- ============================================================================
-- Script SQL MySQL complet — Base de données : gcd_doctorat
-- Université Sidi Mohamed Ben Abdellah (USMBA) — Gestion du Cycle Doctoral
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `gcd_doctorat`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `gcd_doctorat`;

CREATE TABLE IF NOT EXISTS `Role` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `code` ENUM('CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN') NOT NULL,
  `libelle` VARCHAR(100) NOT NULL,
  `description` TEXT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `Role_code_key` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `CED` (
  `id` VARCHAR(64) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `nom` VARCHAR(255) NOT NULL,
  `description` TEXT NULL,
  `directeurId` VARCHAR(64) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `CED_code_key` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Laboratoire` (
  `id` VARCHAR(64) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `nom` VARCHAR(255) NOT NULL,
  `etablissement` VARCHAR(255) NOT NULL,
  `cedId` VARCHAR(64) NOT NULL,
  `directeurId` VARCHAR(64) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Laboratoire_code_key` (`code`),
  KEY `Laboratoire_cedId_idx` (`cedId`),
  CONSTRAINT `Laboratoire_cedId_fkey` FOREIGN KEY (`cedId`) REFERENCES `CED`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Utilisateur` (
  `id` VARCHAR(64) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `nom` VARCHAR(120) NOT NULL,
  `prenom` VARCHAR(120) NOT NULL,
  `roleId` INT NOT NULL,
  `roleCode` ENUM('CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN') NOT NULL,
  `estDoctorant` BOOLEAN NOT NULL DEFAULT FALSE,
  `estCompteDemo` BOOLEAN NOT NULL DEFAULT FALSE,
  `actif` BOOLEAN NOT NULL DEFAULT TRUE,
  `emailVerifie` BOOLEAN NOT NULL DEFAULT FALSE,
  `verificationTokenHash` VARCHAR(255) NULL,
  `verificationTokenExpiresAt` DATETIME(3) NULL,
  `passwordHash` VARCHAR(255) NULL,
  `googleSub` VARCHAR(191) NULL,
  `avatarUrl` VARCHAR(512) NULL,
  `telephone` VARCHAR(40) NULL,
  `dateNaissance` VARCHAR(20) NULL,
  `adresse` VARCHAR(255) NULL,
  `diplome` VARCHAR(191) NULL,
  `etablissementOrigine` VARCHAR(191) NULL,
  `specialite` VARCHAR(191) NULL,
  `laboratoireId` VARCHAR(64) NULL,
  `cedId` VARCHAR(64) NULL,
  `derniereConnexion` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Utilisateur_email_key` (`email`),
  UNIQUE KEY `Utilisateur_googleSub_key` (`googleSub`),
  KEY `Utilisateur_roleCode_idx` (`roleCode`),
  KEY `Utilisateur_laboratoireId_idx` (`laboratoireId`),
  CONSTRAINT `Utilisateur_roleId_fkey` FOREIGN KEY (`roleId`) REFERENCES `Role`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `Utilisateur_laboratoireId_fkey` FOREIGN KEY (`laboratoireId`) REFERENCES `Laboratoire`(`id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Campagne` (
  `id` VARCHAR(64) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `titre` VARCHAR(255) NOT NULL,
  `anneeUniversitaire` VARCHAR(32) NOT NULL,
  `dateOuverture` DATETIME(3) NOT NULL,
  `dateCloture` DATETIME(3) NOT NULL,
  `statut` VARCHAR(32) NOT NULL DEFAULT 'OUVERTE',
  `maxChoixSujets` INT NOT NULL DEFAULT 3,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Campagne_code_key` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Categorie` (
  `id` VARCHAR(64) NOT NULL,
  `code` VARCHAR(32) NOT NULL,
  `nom` VARCHAR(191) NOT NULL,
  `description` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Categorie_code_key` (`code`),
  UNIQUE KEY `Categorie_nom_key` (`nom`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `SujetThese` (
  `id` VARCHAR(64) NOT NULL,
  `reference` VARCHAR(40) NOT NULL,
  `titre` VARCHAR(255) NOT NULL,
  `description` TEXT NOT NULL,
  `motsCles` VARCHAR(255) NULL,
  `prerequis` TEXT NULL,
  `categorieId` VARCHAR(64) NOT NULL,
  `laboratoireId` VARCHAR(64) NOT NULL,
  `cedId` VARCHAR(64) NOT NULL,
  `directeurId` VARCHAR(64) NOT NULL,
  `campagneId` VARCHAR(64) NOT NULL,
  `statut` ENUM('BROUILLON', 'SOUMIS', 'EN_ATTENTE_VALIDATION', 'VALIDE_LABO', 'VALIDE_CED', 'PUBLIE', 'REFUSE') NOT NULL DEFAULT 'BROUILLON',
  `motifRefus` TEXT NULL,
  `dateProposition` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `datePublication` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `SujetThese_reference_key` (`reference`),
  KEY `SujetThese_statut_idx` (`statut`),
  KEY `SujetThese_laboratoireId_idx` (`laboratoireId`),
  KEY `SujetThese_cedId_idx` (`cedId`),
  KEY `SujetThese_directeurId_idx` (`directeurId`),
  KEY `SujetThese_categorieId_idx` (`categorieId`),
  CONSTRAINT `SujetThese_categorieId_fkey` FOREIGN KEY (`categorieId`) REFERENCES `Categorie`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `SujetThese_laboratoireId_fkey` FOREIGN KEY (`laboratoireId`) REFERENCES `Laboratoire`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `SujetThese_cedId_fkey` FOREIGN KEY (`cedId`) REFERENCES `CED`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `SujetThese_directeurId_fkey` FOREIGN KEY (`directeurId`) REFERENCES `Utilisateur`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `SujetThese_campagneId_fkey` FOREIGN KEY (`campagneId`) REFERENCES `Campagne`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Candidature` (
  `id` VARCHAR(64) NOT NULL,
  `reference` VARCHAR(40) NOT NULL,
  `candidatId` VARCHAR(64) NOT NULL,
  `campagneId` VARCHAR(64) NOT NULL,
  `statut` ENUM('BROUILLON', 'SOUMISE', 'EN_COURS_EXAMEN', 'PRESELECTIONNEE', 'NON_PRESELECTIONNEE', 'ENTRETIEN_PROGRAMME', 'ADMISE', 'REFUSEE', 'INSCRIPTION_EN_COURS', 'INSCRITE') NOT NULL DEFAULT 'BROUILLON',
  `nom` VARCHAR(120) NOT NULL,
  `prenom` VARCHAR(120) NOT NULL,
  `email` VARCHAR(191) NOT NULL,
  `telephone` VARCHAR(40) NOT NULL,
  `dateNaissance` VARCHAR(20) NOT NULL,
  `adresse` VARCHAR(255) NOT NULL,
  `diplome` VARCHAR(191) NOT NULL,
  `etablissementOrigine` VARCHAR(191) NOT NULL,
  `specialite` VARCHAR(191) NOT NULL,
  `lettreMotivation` TEXT NULL,
  `dateSoumission` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Candidature_reference_key` (`reference`),
  UNIQUE KEY `Candidature_candidatId_campagneId_key` (`candidatId`, `campagneId`),
  KEY `Candidature_statut_idx` (`statut`),
  CONSTRAINT `Candidature_candidatId_fkey` FOREIGN KEY (`candidatId`) REFERENCES `Utilisateur`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Candidature_campagneId_fkey` FOREIGN KEY (`campagneId`) REFERENCES `Campagne`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `ChoixSujet` (
  `id` VARCHAR(64) NOT NULL,
  `candidatureId` VARCHAR(64) NOT NULL,
  `sujetId` VARCHAR(64) NOT NULL,
  `ordrePriorite` INT NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `ChoixSujet_candidatureId_sujetId_key` (`candidatureId`, `sujetId`),
  UNIQUE KEY `ChoixSujet_candidatureId_ordrePriorite_key` (`candidatureId`, `ordrePriorite`),
  CONSTRAINT `ChoixSujet_candidatureId_fkey` FOREIGN KEY (`candidatureId`) REFERENCES `Candidature`(`id`) ON DELETE CASCADE,
  CONSTRAINT `ChoixSujet_sujetId_fkey` FOREIGN KEY (`sujetId`) REFERENCES `SujetThese`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Document` (
  `id` VARCHAR(64) NOT NULL,
  `proprietaireId` VARCHAR(64) NOT NULL,
  `candidatureId` VARCHAR(64) NULL,
  `reinscriptionId` VARCHAR(64) NULL,
  `typeDocument` VARCHAR(64) NOT NULL,
  `nomOriginal` VARCHAR(255) NOT NULL,
  `nomStockage` VARCHAR(255) NOT NULL,
  `mimeType` VARCHAR(120) NOT NULL,
  `tailleOctets` INT NOT NULL,
  `cheminRelatif` VARCHAR(512) NOT NULL,
  `verifie` BOOLEAN NOT NULL DEFAULT FALSE,
  `verifieParId` VARCHAR(64) NULL,
  `commentaireVerification` TEXT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Document_nomStockage_key` (`nomStockage`),
  KEY `Document_candidatureId_idx` (`candidatureId`),
  KEY `Document_reinscriptionId_idx` (`reinscriptionId`),
  CONSTRAINT `Document_proprietaireId_fkey` FOREIGN KEY (`proprietaireId`) REFERENCES `Utilisateur`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Document_candidatureId_fkey` FOREIGN KEY (`candidatureId`) REFERENCES `Candidature`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Preselection` (
  `id` VARCHAR(64) NOT NULL,
  `candidatureId` VARCHAR(64) NOT NULL,
  `sujetId` VARCHAR(64) NOT NULL,
  `commissionUserId` VARCHAR(64) NOT NULL,
  `decision` VARCHAR(32) NOT NULL,
  `commentaire` TEXT NULL,
  `dateDecision` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Preselection_candidatureId_sujetId_key` (`candidatureId`, `sujetId`),
  CONSTRAINT `Preselection_candidatureId_fkey` FOREIGN KEY (`candidatureId`) REFERENCES `Candidature`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Preselection_sujetId_fkey` FOREIGN KEY (`sujetId`) REFERENCES `SujetThese`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Preselection_commissionUserId_fkey` FOREIGN KEY (`commissionUserId`) REFERENCES `Utilisateur`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Entretien` (
  `id` VARCHAR(64) NOT NULL,
  `candidatureId` VARCHAR(64) NOT NULL,
  `sujetId` VARCHAR(64) NOT NULL,
  `planifieParId` VARCHAR(64) NOT NULL,
  `dateEntretien` VARCHAR(20) NOT NULL,
  `heureDebut` VARCHAR(10) NOT NULL,
  `mode` VARCHAR(32) NOT NULL,
  `lieuOuLien` VARCHAR(255) NOT NULL,
  `statut` VARCHAR(32) NOT NULL DEFAULT 'PROGRAMME',
  `convocationPubliee` BOOLEAN NOT NULL DEFAULT TRUE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `Entretien_candidatureId_idx` (`candidatureId`),
  KEY `Entretien_sujetId_idx` (`sujetId`),
  CONSTRAINT `Entretien_candidatureId_fkey` FOREIGN KEY (`candidatureId`) REFERENCES `Candidature`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Entretien_sujetId_fkey` FOREIGN KEY (`sujetId`) REFERENCES `SujetThese`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Entretien_planifieParId_fkey` FOREIGN KEY (`planifieParId`) REFERENCES `Utilisateur`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Evaluation` (
  `id` VARCHAR(64) NOT NULL,
  `entretienId` VARCHAR(64) NOT NULL,
  `candidatureId` VARCHAR(64) NOT NULL,
  `sujetId` VARCHAR(64) NOT NULL,
  `evaluateurId` VARCHAR(64) NOT NULL,
  `noteSur20` DOUBLE NOT NULL,
  `commentaire` TEXT NOT NULL,
  `decision` ENUM('ADMIS', 'LISTE_ATTENTE', 'REFUSE') NOT NULL,
  `resultatPublie` BOOLEAN NOT NULL DEFAULT FALSE,
  `dateEvaluation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Evaluation_entretienId_evaluateurId_key` (`entretienId`, `evaluateurId`),
  CONSTRAINT `Evaluation_entretienId_fkey` FOREIGN KEY (`entretienId`) REFERENCES `Entretien`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Evaluation_candidatureId_fkey` FOREIGN KEY (`candidatureId`) REFERENCES `Candidature`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Evaluation_sujetId_fkey` FOREIGN KEY (`sujetId`) REFERENCES `SujetThese`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Evaluation_evaluateurId_fkey` FOREIGN KEY (`evaluateurId`) REFERENCES `Utilisateur`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Inscription` (
  `id` VARCHAR(64) NOT NULL,
  `reference` VARCHAR(40) NOT NULL,
  `candidatureId` VARCHAR(64) NOT NULL,
  `candidatId` VARCHAR(64) NOT NULL,
  `sujetId` VARCHAR(64) NOT NULL,
  `laboratoireId` VARCHAR(64) NOT NULL,
  `cedId` VARCHAR(64) NOT NULL,
  `anneeUniversitaire` VARCHAR(32) NOT NULL,
  `statut` ENUM('EN_ATTENTE_VERIFICATION', 'DOCUMENTS_VERIFIES', 'CONFIRMEE', 'REFUSEE') NOT NULL DEFAULT 'EN_ATTENTE_VERIFICATION',
  `dossierVerifie` BOOLEAN NOT NULL DEFAULT FALSE,
  `commentaireAdmin` TEXT NULL,
  `valideParId` VARCHAR(64) NULL,
  `dateConfirmation` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Inscription_reference_key` (`reference`),
  UNIQUE KEY `Inscription_candidatureId_key` (`candidatureId`),
  CONSTRAINT `Inscription_candidatureId_fkey` FOREIGN KEY (`candidatureId`) REFERENCES `Candidature`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Inscription_candidatId_fkey` FOREIGN KEY (`candidatId`) REFERENCES `Utilisateur`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `Inscription_sujetId_fkey` FOREIGN KEY (`sujetId`) REFERENCES `SujetThese`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `Inscription_laboratoireId_fkey` FOREIGN KEY (`laboratoireId`) REFERENCES `Laboratoire`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `Inscription_cedId_fkey` FOREIGN KEY (`cedId`) REFERENCES `CED`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Doctorant` (
  `id` VARCHAR(64) NOT NULL,
  `utilisateurId` VARCHAR(64) NOT NULL,
  `inscriptionId` VARCHAR(64) NOT NULL,
  `sujetId` VARCHAR(64) NOT NULL,
  `directeurId` VARCHAR(64) NOT NULL,
  `laboratoireId` VARCHAR(64) NOT NULL,
  `cedId` VARCHAR(64) NOT NULL,
  `cneOuCodeApogee` VARCHAR(40) NOT NULL,
  `anneeDoctorale` INT NOT NULL DEFAULT 1,
  `statut` VARCHAR(32) NOT NULL DEFAULT 'ACTIF',
  `datePremiereInscription` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Doctorant_utilisateurId_key` (`utilisateurId`),
  UNIQUE KEY `Doctorant_inscriptionId_key` (`inscriptionId`),
  UNIQUE KEY `Doctorant_cneOuCodeApogee_key` (`cneOuCodeApogee`),
  CONSTRAINT `Doctorant_utilisateurId_fkey` FOREIGN KEY (`utilisateurId`) REFERENCES `Utilisateur`(`id`) ON DELETE CASCADE,
  CONSTRAINT `Doctorant_inscriptionId_fkey` FOREIGN KEY (`inscriptionId`) REFERENCES `Inscription`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `Doctorant_sujetId_fkey` FOREIGN KEY (`sujetId`) REFERENCES `SujetThese`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `Doctorant_directeurId_fkey` FOREIGN KEY (`directeurId`) REFERENCES `Utilisateur`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `Doctorant_laboratoireId_fkey` FOREIGN KEY (`laboratoireId`) REFERENCES `Laboratoire`(`id`) ON DELETE RESTRICT,
  CONSTRAINT `Doctorant_cedId_fkey` FOREIGN KEY (`cedId`) REFERENCES `CED`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Reinscription` (
  `id` VARCHAR(64) NOT NULL,
  `reference` VARCHAR(40) NOT NULL,
  `doctorantId` VARCHAR(64) NOT NULL,
  `anneeUniversitaire` VARCHAR(32) NOT NULL,
  `anneeDoctoraleVisee` INT NOT NULL,
  `resumeTravaux` TEXT NOT NULL,
  `publications` TEXT NULL,
  `statut` ENUM('BROUILLON', 'SOUMISE', 'AVIS_DIRECTEUR_FAVORABLE', 'AVIS_DIRECTEUR_DEFAVORABLE', 'VALIDE_LABO', 'REFUSE_LABO', 'VALIDE_CED', 'REFUSE_CED') NOT NULL DEFAULT 'SOUMISE',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `Reinscription_reference_key` (`reference`),
  UNIQUE KEY `Reinscription_doctorantId_anneeUniversitaire_key` (`doctorantId`, `anneeUniversitaire`),
  CONSTRAINT `Reinscription_doctorantId_fkey` FOREIGN KEY (`doctorantId`) REFERENCES `Doctorant`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `RapportActivite` (
  `id` VARCHAR(64) NOT NULL,
  `reinscriptionId` VARCHAR(64) NOT NULL,
  `documentId` VARCHAR(64) NULL,
  `titre` VARCHAR(255) NOT NULL,
  `avancementPourcent` INT NOT NULL DEFAULT 0,
  `difficultes` TEXT NULL,
  `perspectives` TEXT NULL,
  `dateDepot` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `RapportActivite_reinscriptionId_key` (`reinscriptionId`),
  CONSTRAINT `RapportActivite_reinscriptionId_fkey` FOREIGN KEY (`reinscriptionId`) REFERENCES `Reinscription`(`id`) ON DELETE CASCADE,
  CONSTRAINT `RapportActivite_documentId_fkey` FOREIGN KEY (`documentId`) REFERENCES `Document`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Validation` (
  `id` VARCHAR(64) NOT NULL,
  `cibleType` VARCHAR(40) NOT NULL,
  `cibleId` VARCHAR(64) NOT NULL,
  `etape` VARCHAR(64) NOT NULL,
  `auteurId` VARCHAR(64) NOT NULL,
  `auteurNom` VARCHAR(191) NOT NULL,
  `auteurRole` ENUM('CANDIDAT', 'DIRECTEUR_THESE', 'COMMISSION', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN') NOT NULL,
  `decision` VARCHAR(32) NOT NULL,
  `commentaire` TEXT NULL,
  `dateValidation` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `Validation_cibleType_cibleId_idx` (`cibleType`, `cibleId`),
  CONSTRAINT `Validation_auteurId_fkey` FOREIGN KEY (`auteurId`) REFERENCES `Utilisateur`(`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `Notification` (
  `id` VARCHAR(64) NOT NULL,
  `destinataireId` VARCHAR(64) NOT NULL,
  `titre` VARCHAR(191) NOT NULL,
  `message` TEXT NOT NULL,
  `type` VARCHAR(32) NOT NULL DEFAULT 'INFO',
  `lien` VARCHAR(255) NOT NULL,
  `lue` BOOLEAN NOT NULL DEFAULT FALSE,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `Notification_destinataireId_lue_idx` (`destinataireId`, `lue`),
  CONSTRAINT `Notification_destinataireId_fkey` FOREIGN KEY (`destinataireId`) REFERENCES `Utilisateur`(`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `JournalAudit` (
  `id` VARCHAR(64) NOT NULL,
  `acteurId` VARCHAR(64) NULL,
  `acteurEmail` VARCHAR(191) NOT NULL,
  `acteurRole` VARCHAR(64) NOT NULL,
  `action` VARCHAR(120) NOT NULL,
  `entite` VARCHAR(64) NOT NULL,
  `entiteId` VARCHAR(64) NOT NULL,
  `details` TEXT NULL,
  `ipAddress` VARCHAR(64) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `JournalAudit_entite_entiteId_idx` (`entite`, `entiteId`),
  KEY `JournalAudit_createdAt_idx` (`createdAt`),
  CONSTRAINT `JournalAudit_acteurId_fkey` FOREIGN KEY (`acteurId`) REFERENCES `Utilisateur`(`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `Role` (`id`, `code`, `libelle`, `description`) VALUES
  (1, 'CANDIDAT', 'Candidat / Doctorant', 'Candidat au cycle doctoral ou doctorant inscrit'),
  (2, 'DIRECTEUR_THESE', 'Directeur de thèse', 'Professeur encadrant et proposant des sujets de thèse'),
  (3, 'COMMISSION', 'Membre de commission', 'Commission scientifique de présélection et d\'entretien'),
  (4, 'DIRECTEUR_LABO', 'Directeur de laboratoire', 'Responsable de laboratoire validant les sujets et réinscriptions'),
  (5, 'DIRECTEUR_CED', 'Directeur du CED', 'Directeur du Centre d\'Études Doctorales'),
  (6, 'ADMIN', 'Administrateur', 'Administrateur système et scolarité doctorale');
