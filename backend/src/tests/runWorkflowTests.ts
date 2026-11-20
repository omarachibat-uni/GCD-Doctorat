/**
 * Test d'intégration bout-en-bout des workflows d'authentification, RBAC et cycle doctoral GCD USMBA.
 * Exécutable avec : npx tsx backend/src/tests/runWorkflowTests.ts
 */
import assert from 'node:assert/strict';
import { DEMO_TEST_CREDENTIALS } from '../../../database/seed/demoData.ts';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

class ApiTestClient {
  cookie = '';

  async request<T = any>(method: string, path: string, body?: unknown): Promise<{ status: number; data: T }> {
    const headers: Record<string, string> = {
      'X-Requested-With': 'GCD-USMBA-Client',
    };
    if (this.cookie) headers['Cookie'] = this.cookie;

    let payload: BodyInit | undefined;
    if (body instanceof FormData) {
      payload = body;
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    const res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: payload,
    });

    const setCookie = res.headers.get('set-cookie');
    if (setCookie) {
      const nextCookie = setCookie.split(';')[0];
      if (nextCookie.endsWith('=')) {
        this.cookie = '';
      } else {
        this.cookie = nextCookie;
      }
    }

    const data = (await res.json().catch(() => ({}))) as T;
    return { status: res.status, data };
  }

  async login(email: string, password: string) {
    const res = await this.request('POST', '/api/auth/login', { email, password });
    assert.equal(res.status, 200, `Échec connexion classique pour ${email}: ${JSON.stringify(res.data)}`);
    assert.equal((res.data.user as any).passwordHash, undefined, 'passwordHash ne doit jamais être exposé');
    return res.data;
  }

  async logout() {
    const res = await this.request('POST', '/api/auth/logout');
    assert.equal(res.status, 200);
    this.cookie = '';
  }
}

async function run() {
  const client = new ApiTestClient();

  console.log('1. Test de connexion classique pour tous les comptes de démonstration (6 rôles)...');
  for (const cred of DEMO_TEST_CREDENTIALS) {
    const loginRes = await client.login(cred.email, cred.password);
    assert.equal(loginRes.user.roleCode, cred.roleCode);
    assert.equal(loginRes.authMode, 'password');

    const meRes = await client.request('GET', '/api/auth/me');
    assert.equal(meRes.status, 200);
    assert.equal(meRes.data.user.email, cred.email);
    assert.equal(meRes.data.user.passwordHash, undefined);

    const dashRes = await client.request('GET', '/api/stats/dashboard');
    assert.equal(dashRes.status, 200);
    assert.equal(dashRes.data.roleCode, cred.roleCode);
  }

  console.log('2. Test de rejet des mots de passe incorrects...');
  const wrongPwd = await client.request('POST', '/api/auth/login', {
    email: 'admin.demo@usmba.ac.ma',
    password: 'MauvaisMotDePasse!123',
  });
  assert.equal(wrongPwd.status, 401);

  console.log('3. Test de rejet des adresses extérieures à @usmba.ac.ma...');
  for (const badEmail of [
    'etudiant@gmail.com',
    'pirate@usmba.ac.ma.evil.com',
    'user@sub.usmba.ac.ma',
  ]) {
    const badDomain = await client.request('POST', '/api/auth/login', {
      email: badEmail,
      password: 'DemoCand#2026',
    });
    assert.equal(badDomain.status, 403, `Domaine non autorisé aurait dû être rejeté: ${badEmail}`);
  }

  console.log('4. Test anti-escalade de privilèges au login...');
  const roleInjection = await client.request('POST', '/api/auth/login', {
    email: 'candidat.demo@usmba.ac.ma',
    password: 'DemoCand#2026',
    roleCode: 'ADMIN',
  });
  assert.equal(roleInjection.status, 400);

  console.log('5. Test RBAC : un candidat ne peut pas accéder aux routes administrateur...');
  await client.login('candidat.demo@usmba.ac.ma', 'DemoCand#2026');
  const adminUsersRes = await client.request('GET', '/api/users');
  assert.equal(adminUsersRes.status, 403);
  const adminAuditRes = await client.request('GET', '/api/audits');
  assert.equal(adminAuditRes.status, 403);
  const adminCatRes = await client.request('POST', '/api/categories', {
    code: 'TEST',
    nom: 'Catégorie interdite',
  });
  assert.equal(adminCatRes.status, 403);
  const adminConfigRes = await client.request('PATCH', '/api/config', {
    tailleMaxDocumentMo: 20,
  });
  assert.equal(adminConfigRes.status, 403);

  console.log('6. Test de déconnexion...');
  await client.logout();
  const meAfterLogout = await client.request('GET', '/api/auth/me');
  assert.equal(meAfterLogout.status, 401);

  console.log('7. Test workflow Sujet -> Labo -> CED + contrôle RBAC + reset...');
  await client.login('directeur.demo@usmba.ac.ma', 'DemoDir#2026');
  const createSujet = await client.request('POST', '/api/sujets', {
    titre: 'Sujet Test Automatisé : Sécurité Zero-Trust pour Systèmes Universitaires',
    description: 'Étude et conception d\'une architecture Zero-Trust adaptée aux réseaux universitaires fédérés.',
    motsCles: 'Zero-Trust, Cybersécurité, OAuth 2.0',
    prerequis: 'Master Sécurité Informatique',
    categorieId: 'cat-sec',
    laboratoireId: 'lab-liian',
    campagneId: 'camp-2026',
    soumettreImmediatement: true,
  });
  assert.equal(createSujet.status, 201);
  const sujetId = createSujet.data.sujet.id;

  await client.login('labo.demo@usmba.ac.ma', 'DemoLab#2026');
  const valLabo = await client.request('POST', `/api/sujets/${sujetId}/validation`, {
    decision: 'VALIDER',
    commentaire: 'Avis favorable LIIAN',
  });
  assert.equal(valLabo.status, 200);
  assert.equal(valLabo.data.sujet.statut, 'VALIDE_LABO');

  await client.login('ced.demo@usmba.ac.ma', 'DemoCed#2026');
  const valCed = await client.request('POST', `/api/sujets/${sujetId}/validation`, {
    decision: 'PUBLIER',
    commentaire: 'Approuvé par le conseil du CED',
  });
  assert.equal(valCed.status, 200);
  assert.equal(valCed.data.sujet.statut, 'PUBLIE');

  await client.login('candidat.demo@usmba.ac.ma', 'DemoCand#2026');
  const forbidden = await client.request('POST', `/api/sujets/${sujetId}/validation`, {
    decision: 'PUBLIER',
  });
  assert.equal(forbidden.status, 403);

  await client.login('admin.demo@usmba.ac.ma', 'DemoAdm#2026');
  const usersCheck = await client.request('GET', '/api/users');
  assert.equal(usersCheck.status, 200);
  for (const u of usersCheck.data.utilisateurs) {
    assert.equal(u.passwordHash, undefined, 'Aucun passwordHash dans /api/users');
  }

  const reset = await client.request('POST', '/api/auth/demo-reset');
  assert.equal(reset.status, 200);
  await client.logout();

  console.log('8. Test du catalogue public (/api/public/sujets) sans authentification...');
  const pubRes = await client.request('GET', '/api/public/sujets');
  assert.equal(pubRes.status, 200);
  assert.ok(Array.isArray(pubRes.data.sujets) && pubRes.data.sujets.length >= 3);
  const ids = pubRes.data.sujets.map((s: any) => s.id);
  assert.ok(ids.includes('suj-1') && ids.includes('suj-2') && ids.includes('suj-3'));
  assert.ok(!ids.includes('suj-4'), 'Un sujet non publié (VALIDE_LABO) ne doit jamais être public');
  assert.ok(!ids.includes('suj-5'), 'Un sujet en attente ne doit jamais être public');

  const pubFiltered = await client.request('GET', '/api/public/sujets?categorieId=cat-math');
  assert.equal(pubFiltered.status, 200);
  assert.equal(pubFiltered.data.sujets.length, 1);
  assert.equal(pubFiltered.data.sujets[0].id, 'suj-3');

  console.log('9. Test d\'inscription candidat (/api/auth/register) & blocage sans vérification réelle...');
  const regBadDomain = await client.request('POST', '/api/auth/register', {
    nom: 'Test',
    prenom: 'Externe',
    email: 'externe@gmail.com',
    password: 'Password#2026',
    confirmPassword: 'Password#2026',
  });
  assert.equal(regBadDomain.status, 403);

  const regRoleInjection = await client.request('POST', '/api/auth/register', {
    nom: 'Test',
    prenom: 'Escalation',
    email: 'nouveau.candidat@usmba.ac.ma',
    password: 'Password#2026',
    confirmPassword: 'Password#2026',
    roleCode: 'ADMIN',
  });
  assert.equal(regRoleInjection.status, 400);

  const regMismatch = await client.request('POST', '/api/auth/register', {
    nom: 'Test',
    prenom: 'Mismatch',
    email: 'nouveau.candidat@usmba.ac.ma',
    password: 'Password#2026',
    confirmPassword: 'AutrePassword#2026',
  });
  assert.equal(regMismatch.status, 400);

  const regValid = await client.request('POST', '/api/auth/register', {
    nom: 'Fassi',
    prenom: 'Imane',
    email: 'imane.fassi@usmba.ac.ma',
    password: 'Candidat#2026',
    confirmPassword: 'Candidat#2026',
  });
  assert.equal(regValid.status, 202);
  assert.equal(regValid.data.user.roleCode, 'CANDIDAT');
  assert.equal(regValid.data.user.actif, false);
  assert.equal(regValid.data.user.emailVerifie, false);
  assert.equal(regValid.data.activated, false);
  assert.equal(regValid.data.user.passwordHash, undefined);
  assert.equal(regValid.data.user.verificationTokenHash, undefined);

  const unverifiedLogin = await client.request('POST', '/api/auth/login', {
    email: 'imane.fassi@usmba.ac.ma',
    password: 'Candidat#2026',
  });
  assert.equal(unverifiedLogin.status, 403);

  await client.login('admin.demo@usmba.ac.ma', 'DemoAdm#2026');
  const finalReset = await client.request('POST', '/api/auth/demo-reset');
  assert.equal(finalReset.status, 200);

  console.log('Tous les tests d\'authentification, catalogue public, inscription, RBAC et workflows ont réussi.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
