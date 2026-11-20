/**
 * Adaptateur Prisma ORM pour MySQL (base de données gcd_doctorat).
 * Utilisé lors du déploiement local ou serveur avec MySQL actif (STORAGE_DRIVER="prisma").
 * Prérequis local : `npx prisma generate` (Prisma v6/v7) puis `npm run prisma:push`.
 */
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

let prismaInstance: any = null;

export function getPrismaClient(): any {
  if (!prismaInstance) {
    const pkg = require('@prisma/client');
    const PrismaClientCtor = pkg.PrismaClient || pkg.default?.PrismaClient;
    if (!PrismaClientCtor) {
      throw new Error(
        'Client Prisma non généré. Exécutez `npx prisma generate --schema=database/prisma/schema.prisma`.'
      );
    }
    prismaInstance = new PrismaClientCtor();
  }
  return prismaInstance;
}

export async function checkMySqlConnection(): Promise<boolean> {
  try {
    const prisma = getPrismaClient();
    await prisma.$queryRawUnsafe('SELECT 1');
    return true;
  } catch {
    return false;
  }
}
