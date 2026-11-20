import { getPrismaClient } from '../../backend/src/storage/prismaRepository.ts';
import { createInitialDemoState } from './demoData.ts';

async function main() {
  const prisma = getPrismaClient();
  const seed = createInitialDemoState();

  console.log('Initialisation de la base MySQL gcd_doctorat...');

  await prisma.$transaction(async (tx: any) => {
    for (const r of seed.roles) {
      await tx.role.upsert({
        where: { code: r.code },
        update: { libelle: r.libelle, description: r.description },
        create: r,
      });
    }

    for (const ced of seed.ceds) {
      await tx.cED.upsert({
        where: { id: ced.id },
        update: { nom: ced.nom, description: ced.description },
        create: {
          id: ced.id,
          code: ced.code,
          nom: ced.nom,
          description: ced.description,
          directeurId: ced.directeurId,
        },
      });
    }

    for (const lab of seed.laboratoires) {
      await tx.laboratoire.upsert({
        where: { id: lab.id },
        update: { nom: lab.nom, etablissement: lab.etablissement },
        create: {
          id: lab.id,
          code: lab.code,
          nom: lab.nom,
          etablissement: lab.etablissement,
          cedId: lab.cedId,
          directeurId: lab.directeurId,
        },
      });
    }

    for (const u of seed.utilisateurs) {
      await tx.utilisateur.upsert({
        where: { email: u.email },
        update: {
          nom: u.nom,
          prenom: u.prenom,
          roleCode: u.roleCode,
          estDoctorant: u.estDoctorant,
          estCompteDemo: Boolean(u.estCompteDemo),
          emailVerifie: u.emailVerifie !== false,
          passwordHash: u.passwordHash ?? null,
        },
        create: {
          id: u.id,
          email: u.email,
          nom: u.nom,
          prenom: u.prenom,
          roleId: u.roleId,
          roleCode: u.roleCode,
          estDoctorant: u.estDoctorant,
          estCompteDemo: Boolean(u.estCompteDemo),
          actif: u.actif,
          emailVerifie: u.emailVerifie !== false,
          passwordHash: u.passwordHash ?? null,
          telephone: u.telephone ?? null,
          dateNaissance: u.dateNaissance ?? null,
          adresse: u.adresse ?? null,
          diplome: u.diplome ?? null,
          etablissementOrigine: u.etablissementOrigine ?? null,
          specialite: u.specialite ?? null,
          laboratoireId: u.laboratoireId ?? null,
          cedId: u.cedId ?? null,
        },
      });
    }

    for (const camp of seed.campagnes) {
      await tx.campagne.upsert({
        where: { id: camp.id },
        update: { titre: camp.titre, statut: camp.statut },
        create: {
          id: camp.id,
          code: camp.code,
          titre: camp.titre,
          anneeUniversitaire: camp.anneeUniversitaire,
          dateOuverture: new Date(camp.dateOuverture),
          dateCloture: new Date(camp.dateCloture),
          statut: camp.statut,
          maxChoixSujets: camp.maxChoixSujets,
        },
      });
    }

    for (const cat of seed.categories) {
      await tx.categorie.upsert({
        where: { id: cat.id },
        update: { nom: cat.nom, description: cat.description },
        create: {
          id: cat.id,
          code: cat.code,
          nom: cat.nom,
          description: cat.description,
        },
      });
    }

    for (const s of seed.sujets) {
      await tx.sujetThese.upsert({
        where: { id: s.id },
        update: { statut: s.statut },
        create: {
          id: s.id,
          reference: s.reference,
          titre: s.titre,
          description: s.description,
          motsCles: s.motsCles,
          prerequis: s.prerequis,
          categorieId: s.categorieId,
          laboratoireId: s.laboratoireId,
          cedId: s.cedId,
          directeurId: s.directeurId,
          campagneId: s.campagneId,
          statut: s.statut,
          dateProposition: new Date(s.dateProposition),
          datePublication: s.datePublication ? new Date(s.datePublication) : null,
        },
      });
    }
  });

  console.log('Seed MySQL terminé avec succès.');
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('Erreur lors du seed Prisma:', err);
  process.exit(1);
});
