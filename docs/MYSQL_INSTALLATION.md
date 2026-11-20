# Installation et connexion MySQL (`gcd_doctorat`)

## 1. Créer la base de données MySQL

Sous MySQL 8.0+ (ou MariaDB compatible) :

```bash
mysql -u root -p < database/migrations/001_init_mysql.sql
```

Ou manuellement :
```sql
CREATE DATABASE gcd_doctorat CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

## 2. Configurer Prisma ORM

Dans votre fichier `.env` :

```env
DATABASE_URL="mysql://root:motdepasse@localhost:3306/gcd_doctorat"
STORAGE_DRIVER="prisma"
```

Générez le client Prisma et appliquez le schéma + les données initiales :

```bash
npm run prisma:generate
npm run prisma:push
npm run prisma:seed
```

## 3. Note concernant l'environnement Google AI Studio

L'environnement conteneurisé Google AI Studio ne fournit pas de serveur `mysqld` actif. En conséquence, lorsque `STORAGE_DRIVER="local"` (par défaut dans l'aperçu), le backend Express utilise une persistance transactionnelle sur disque (`.data/gcd_store.json`) qui reproduit exactement le modèle relationnel MySQL `gcd_doctorat` tout en conservant le schéma Prisma et les scripts MySQL prêts pour votre poste local.
