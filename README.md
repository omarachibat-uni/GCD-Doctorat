# GCD — Gestion du Cycle Doctoral (USMBA)

Plateforme web institutionnelle complète dédiée à la digitalisation du cycle doctoral à l'**Université Sidi Mohamed Ben Abdellah (USMBA — Fès)** : proposition et validation des sujets de thèse, candidatures en ligne (jusqu'à 3 sujets), présélection, entretiens et évaluations, inscriptions administratives et réinscriptions annuelles.

## Architecture du projet

- **Frontend** (`src/`) : React 19, TypeScript, Tailwind CSS v4, React Router, Axios, Recharts, Lucide React.
- **Backend** (`server.ts` + `backend/src/`) : Node.js, Express, TypeScript, validation Zod, sessions signées HttpOnly (HMAC-SHA256), protection CSRF, contrôle RBAC côté serveur, téléversement sécurisé (`multer` + vérification par magic bytes).
- **Base de données** (`database/`) :
  - Schéma **MySQL** complet (`gcd_doctorat`) via **Prisma ORM** (`database/prisma/schema.prisma`) et script DDL SQL (`database/migrations/001_init_mysql.sql`).
  - Jeu de données de démonstration complet (`database/seed/demoData.ts` et `database/seed/prismaSeed.ts`).
  - Persistance locale atomique (`backend/src/storage/localStore.ts` → `.data/gcd_store.json`) utilisée automatiquement lorsque le démon MySQL n'est pas disponible dans l'environnement d'aperçu Google AI Studio.

## Démarrage rapide (développement & TP)

1. Installer les dépendances :
   ```bash
   npm install
   ```
2. Copier `.env.example` vers `.env` et configurer les variables.
3. Lancer l'application :
   ```bash
   npm run dev
   ```
4. Ouvrir `http://localhost:3000`.

## Configuration MySQL locale (`gcd_doctorat`)

Consultez le guide détaillé : [`docs/MYSQL_INSTALLATION.md`](docs/MYSQL_INSTALLATION.md).

## Configuration Google OAuth 2.0 (`@usmba.ac.ma`)

Consultez le guide détaillé : [`docs/GOOGLE_OAUTH_SETUP.md`](docs/GOOGLE_OAUTH_SETUP.md).
