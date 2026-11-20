import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { OAuth2Client } from 'google-auth-library';
import { env, isEmailVerificationConfigured, isGoogleOAuthConfigured } from '../config/env.ts';
import { dbStore, newId } from '../storage/localStore.ts';
import { appendAuditLog } from './auditService.ts';
import { AppError } from '../middleware/errorHandler.ts';
import type { UtilisateurRecord } from '../types/domain.ts';

const DUMMY_BCRYPT_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8lK0zR5h9mQ8T3r1xL7vN2pW4yZ6aK';

export function sanitizeUser(user: UtilisateurRecord): UtilisateurRecord {
  const {
    passwordHash: _ignoredHash,
    verificationTokenHash: _ignoredTokenHash,
    verificationTokenExpiresAt: _ignoredTokenExp,
    ...safeUser
  } = user;
  return safeUser;
}

interface PendingOAuthState {
  nonce: string;
  redirectUri: string;
  expiresAt: number;
}

const pendingOAuthStates = new Map<string, PendingOAuthState>();

function cleanupExpiredStates() {
  const now = Date.now();
  for (const [key, val] of pendingOAuthStates.entries()) {
    if (val.expiresAt < now) {
      pendingOAuthStates.delete(key);
    }
  }
}

const ALLOWED_ORIGIN_PATTERNS = [
  /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.[a-z0-9-]+\.run\.app$/,
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
];

export function resolveTrustedBaseUrl(requestedOrigin?: string): string {
  const fallback = env.appUrl.replace(/\/$/, '');
  if (!requestedOrigin) return fallback;
  const cleaned = requestedOrigin.trim().replace(/\/$/, '');
  if (cleaned === fallback) return cleaned;
  if (ALLOWED_ORIGIN_PATTERNS.some((rx) => rx.test(cleaned))) {
    return cleaned;
  }
  return fallback;
}

export function getCallbackUrl(requestedOrigin?: string): string {
  return `${resolveTrustedBaseUrl(requestedOrigin)}/auth/callback`;
}

export function createGoogleAuthorizationUrl(requestedOrigin?: string): { url: string; state: string } {
  if (!isGoogleOAuthConfigured()) {
    throw new AppError(
      'Google OAuth 2.0 n\'est pas encore configuré (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET manquants). Veuillez configurer ces variables d\'environnement.',
      503,
      'OAUTH_NOT_CONFIGURED'
    );
  }

  cleanupExpiredStates();
  const state = crypto.randomBytes(24).toString('hex');
  const nonce = crypto.randomBytes(24).toString('hex');
  const redirectUri = getCallbackUrl(requestedOrigin);

  pendingOAuthStates.set(state, {
    nonce,
    redirectUri,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });

  const client = new OAuth2Client(env.googleClientId, env.googleClientSecret, redirectUri);

  // Security note: `hd` is only an account-chooser UX hint, never relied upon for authorization.
  const url = client.generateAuthUrl({
    access_type: 'online',
    scope: ['openid', 'email', 'profile'],
    state,
    nonce,
    prompt: 'select_account',
    hd: env.allowedEmailDomain,
  });

  return { url, state };
}

export async function handleGoogleOAuthCallback(
  code: string,
  state: string,
  ipAddress?: string
): Promise<UtilisateurRecord> {
  if (!isGoogleOAuthConfigured()) {
    throw new AppError('Google OAuth non configuré sur le serveur.', 503, 'OAUTH_NOT_CONFIGURED');
  }

  cleanupExpiredStates();
  const saved = pendingOAuthStates.get(state);
  if (!saved) {
    throw new AppError('Jeton de sécurité OAuth (state) invalide ou expiré.', 400, 'INVALID_OAUTH_STATE');
  }
  pendingOAuthStates.delete(state);

  const client = new OAuth2Client(env.googleClientId, env.googleClientSecret, saved.redirectUri);
  const { tokens } = await client.getToken(code);

  if (!tokens.id_token) {
    throw new AppError('Jeton d\'identité OpenID Connect absent dans la réponse Google.', 401, 'MISSING_ID_TOKEN');
  }

  // Cryptographic verification of signature, issuer, audience, expiration
  const ticket = await client.verifyIdToken({
    idToken: tokens.id_token,
    audience: env.googleClientId,
  });

  const payload = ticket.getPayload();
  if (!payload) {
    throw new AppError('Impossible de décoder le jeton d\'identité Google.', 401, 'INVALID_ID_TOKEN');
  }

  const validIssuers = ['https://accounts.google.com', 'accounts.google.com'];
  if (!payload.iss || !validIssuers.includes(payload.iss)) {
    throw new AppError('Émetteur OpenID Connect non reconnu.', 401, 'INVALID_ISSUER');
  }

  if (payload.aud !== env.googleClientId) {
    throw new AppError('Audience du jeton Google invalide.', 401, 'INVALID_AUDIENCE');
  }

  if (payload.nonce !== saved.nonce) {
    throw new AppError('Validation du nonce OpenID Connect échouée.', 401, 'INVALID_NONCE');
  }

  if (!payload.email || payload.email_verified !== true) {
    throw new AppError(
      'Votre adresse e-mail Google n\'est pas vérifiée.',
      403,
      'EMAIL_NOT_VERIFIED'
    );
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  const emailParts = normalizedEmail.split('@');
  const domain = emailParts.length === 2 ? emailParts[1] : '';
  const requiredDomain = env.allowedEmailDomain; // 'usmba.ac.ma'

  const endsWithInstitutionalDomain = normalizedEmail.endsWith(`@${requiredDomain}`);
  const exactDomainMatch = domain === requiredDomain;
  const hdMatches = !payload.hd || payload.hd.toLowerCase() === requiredDomain;

  if (!endsWithInstitutionalDomain || !exactDomainMatch || !hdMatches) {
    throw new AppError(
      `Accès refusé. Veuillez utiliser un compte institutionnel USMBA autorisé (@${requiredDomain}).`,
      403,
      'UNAUTHORIZED_DOMAIN'
    );
  }

  return dbStore.transaction((draft) => {
    const now = new Date().toISOString();
    let user = draft.utilisateurs.find((u) => u.email.toLowerCase() === normalizedEmail);

    if (!user) {
      // Never auto-assign privileged roles from email domain; default strictly to CANDIDAT.
      user = {
        id: newId('usr'),
        email: normalizedEmail,
        nom: payload.family_name || 'Utilisateur',
        prenom: payload.given_name || normalizedEmail.split('@')[0],
        roleId: 1,
        roleCode: 'CANDIDAT',
        estDoctorant: false,
        actif: true,
        googleSub: payload.sub,
        avatarUrl: payload.picture || null,
        derniereConnexion: now,
        createdAt: now,
        updatedAt: now,
      };
      draft.utilisateurs.push(user);

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'CREATION_COMPTE_GOOGLE',
        entite: 'Utilisateur',
        entiteId: user.id,
        details: `Nouveau compte créé via Google OpenID Connect (domaine ${domain}).`,
        ipAddress,
      });
    } else {
      if (!user.actif) {
        throw new AppError(
          'Votre compte a été désactivé par l\'administration USMBA.',
          403,
          'ACCOUNT_DISABLED'
        );
      }
      user.googleSub = payload.sub;
      if (payload.picture) user.avatarUrl = payload.picture;
      user.derniereConnexion = now;
      user.updatedAt = now;

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'CONNEXION_GOOGLE',
        entite: 'Utilisateur',
        entiteId: user.id,
        details: 'Connexion réussie via Google OAuth 2.0 / OpenID Connect.',
        ipAddress,
      });
    }

    return sanitizeUser(user);
  });
}

export async function loginWithEmailPassword(
  email: string,
  password: string,
  ipAddress?: string
): Promise<UtilisateurRecord> {
  const normalizedEmail = email.trim().toLowerCase();
  const requiredDomain = env.allowedEmailDomain; // 'usmba.ac.ma'
  const emailParts = normalizedEmail.split('@');
  const domain = emailParts.length === 2 ? emailParts[1] : '';

  if (
    emailParts.length !== 2 ||
    !emailParts[0] ||
    domain !== requiredDomain ||
    !normalizedEmail.endsWith(`@${requiredDomain}`)
  ) {
    throw new AppError(
      `Accès refusé. Veuillez utiliser une adresse e-mail institutionnelle se terminant exactement par @${requiredDomain}.`,
      403,
      'UNAUTHORIZED_DOMAIN'
    );
  }

  const state = dbStore.read();
  const candidateUser = state.utilisateurs.find((u) => u.email.toLowerCase() === normalizedEmail);
  const hashToVerify = candidateUser?.passwordHash || DUMMY_BCRYPT_HASH;
  const passwordMatches = await bcrypt.compare(password, hashToVerify);

  if (!candidateUser || !candidateUser.passwordHash || !passwordMatches) {
    throw new AppError(
      'Adresse e-mail institutionnelle ou mot de passe incorrect.',
      401,
      'INVALID_CREDENTIALS'
    );
  }

  if (candidateUser.emailVerifie === false) {
    throw new AppError(
      'Votre compte candidat est en attente de vérification de votre adresse e-mail institutionnelle @' +
        requiredDomain +
        '. La confirmation réelle de votre boîte e-mail est requise avant la première connexion.',
      403,
      'EMAIL_NOT_VERIFIED'
    );
  }

  if (!candidateUser.actif) {
    throw new AppError(
      'Votre compte a été désactivé par l\'administration USMBA.',
      403,
      'ACCOUNT_DISABLED'
    );
  }

  if (env.isProduction && candidateUser.estCompteDemo) {
    throw new AppError(
      'Les comptes de démonstration ne sont pas utilisables en environnement de production.',
      403,
      'DEMO_ACCOUNT_DISABLED_IN_PROD'
    );
  }

  return dbStore.transaction((draft) => {
    const user = draft.utilisateurs.find((u) => u.id === candidateUser.id);
    if (!user) {
      throw new AppError('Compte utilisateur introuvable.', 404);
    }

    const now = new Date().toISOString();
    user.derniereConnexion = now;
    user.updatedAt = now;

    appendAuditLog(draft, {
      acteurId: user.id,
      acteurEmail: user.email,
      acteurRole: user.roleCode,
      action: 'CONNEXION_MOT_DE_PASSE',
      entite: 'Utilisateur',
      entiteId: user.id,
      details: `Connexion réussie par e-mail institutionnel et mot de passe (${user.roleCode}).`,
      ipAddress,
    });

    return sanitizeUser(user);
  });
}

export async function loginDemoUser(email: string, ipAddress?: string): Promise<UtilisateurRecord> {
  if (!env.enableDemoMode) {
    throw new AppError(
      'Le mode démonstration est strictement désactivé en environnement de production.',
      403,
      'DEMO_DISABLED'
    );
  }

  return dbStore.transaction((draft) => {
    const user = draft.utilisateurs.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      throw new AppError('Compte de démonstration introuvable.', 404);
    }
    if (!user.actif) {
      throw new AppError('Ce compte est actuellement désactivé.', 403);
    }
    const now = new Date().toISOString();
    user.derniereConnexion = now;
    user.updatedAt = now;

    appendAuditLog(draft, {
      acteurId: user.id,
      acteurEmail: user.email,
      acteurRole: user.roleCode,
      action: 'CONNEXION_DEMO',
      entite: 'Utilisateur',
      entiteId: user.id,
      details: `Connexion en mode démonstration TP (${user.roleCode}).`,
      ipAddress,
    });

    return sanitizeUser(user);
  });
}

function assertInstitutionalEmail(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const requiredDomain = env.allowedEmailDomain; // 'usmba.ac.ma'
  const emailParts = normalizedEmail.split('@');
  const domain = emailParts.length === 2 ? emailParts[1] : '';

  if (
    emailParts.length !== 2 ||
    !emailParts[0] ||
    domain !== requiredDomain ||
    !normalizedEmail.endsWith(`@${requiredDomain}`)
  ) {
    throw new AppError(
      `Inscription refusée. Seules les adresses e-mail institutionnelles se terminant exactement par @${requiredDomain} sont autorisées.`,
      403,
      'UNAUTHORIZED_DOMAIN'
    );
  }
  return normalizedEmail;
}

async function sendVerificationEmailViaResend(params: {
  to: string;
  prenom: string;
  nom: string;
  verifyUrl: string;
}) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: env.emailFrom,
      to: [params.to],
      subject: 'GCD USMBA — Vérification de votre compte candidat',
      html: `<p>Bonjour ${params.prenom} ${params.nom},</p>
        <p>Vous avez demandé la création d'un compte candidat sur le portail <strong>GCD — Gestion du Cycle Doctoral (USMBA)</strong>.</p>
        <p>Pour confirmer la possession de votre adresse institutionnelle et activer votre compte, cliquez sur le lien ci-dessous (valable 24 heures) :</p>
        <p><a href="${params.verifyUrl}">${params.verifyUrl}</a></p>
        <p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>`,
    }),
  });

  if (!response.ok) {
    throw new AppError(
      'Échec de l\'envoi de l\'e-mail de vérification institutionnelle.',
      502,
      'EMAIL_DISPATCH_FAILED'
    );
  }
}

export async function registerCandidateAccount(
  input: {
    nom: string;
    prenom: string;
    email: string;
    password: string;
  },
  requestedOrigin?: string,
  ipAddress?: string
): Promise<{
  user: UtilisateurRecord;
  accountCreated: boolean;
  activated: boolean;
  emailVerificationConfigured: boolean;
  verificationEmailSent: boolean;
  message: string;
}> {
  const normalizedEmail = assertInstitutionalEmail(input.email);
  const passwordHash = await bcrypt.hash(input.password, 10);
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const tokenExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const emailConfigured = isEmailVerificationConfigured();

  const createdUser = await dbStore.transaction((draft) => {
    const existing = draft.utilisateurs.find((u) => u.email.toLowerCase() === normalizedEmail);
    if (existing) {
      if (existing.emailVerifie === false) {
        throw new AppError(
          'Une demande de création de compte existe déjà pour cette adresse et demeure en attente de vérification réelle par e-mail.',
          409,
          'ACCOUNT_PENDING_VERIFICATION'
        );
      }
      throw new AppError(
        'Un compte institutionnel est déjà enregistré avec cette adresse e-mail.',
        409,
        'EMAIL_ALREADY_EXISTS'
      );
    }

    const now = new Date().toISOString();
    // Sécurité : attribution stricte et exclusive du rôle CANDIDAT côté serveur.
    // Tant que la vérification réelle de l'adresse @usmba.ac.ma n'est pas aboutie, le compte reste inactif.
    const newUser: UtilisateurRecord = {
      id: newId('usr'),
      email: normalizedEmail,
      nom: input.nom.trim(),
      prenom: input.prenom.trim(),
      roleId: 1,
      roleCode: 'CANDIDAT',
      estDoctorant: false,
      estCompteDemo: false,
      actif: false,
      emailVerifie: false,
      verificationTokenHash: tokenHash,
      verificationTokenExpiresAt: tokenExpiresAt,
      passwordHash,
      laboratoireId: null,
      cedId: null,
      createdAt: now,
      updatedAt: now,
    };

    draft.utilisateurs.push(newUser);

    appendAuditLog(draft, {
      acteurId: newUser.id,
      acteurEmail: newUser.email,
      acteurRole: 'CANDIDAT',
      action: 'DEMANDE_INSCRIPTION_CANDIDAT',
      entite: 'Utilisateur',
      entiteId: newUser.id,
      details: emailConfigured
        ? 'Création compte candidat en attente de confirmation par e-mail.'
        : 'Demande enregistrée (compte inactif : service d\'envoi d\'e-mail de vérification non configuré).',
      ipAddress,
    });

    return sanitizeUser(newUser);
  });

  if (emailConfigured) {
    const baseUrl = resolveTrustedBaseUrl(requestedOrigin);
    const verifyUrl = `${baseUrl}/api/auth/verify-email?token=${encodeURIComponent(rawToken)}`;
    try {
      await sendVerificationEmailViaResend({
        to: normalizedEmail,
        prenom: input.prenom.trim(),
        nom: input.nom.trim(),
        verifyUrl,
      });
    } catch (err) {
      await dbStore.transaction((draft) => {
        draft.utilisateurs = draft.utilisateurs.filter((u) => u.id !== createdUser.id);
      });
      throw err;
    }

    return {
      user: createdUser,
      accountCreated: true,
      activated: false,
      emailVerificationConfigured: true,
      verificationEmailSent: true,
      message: `Un lien de vérification vient d'être envoyé à ${normalizedEmail}. Veuillez valider votre adresse pour activer votre compte candidat.`,
    };
  }

  return {
    user: createdUser,
    accountCreated: true,
    activated: false,
    emailVerificationConfigured: false,
    verificationEmailSent: false,
    message:
      'Votre compte candidat a été enregistré avec le rôle CANDIDAT et un mot de passe haché (bcrypt), mais il reste inactif : l\'envoi d\'e-mail de vérification n\'est pas configuré dans cet environnement d\'aperçu. La plateforme ne simule aucune validation factice d\'adresse @usmba.ac.ma. Pour tester le dépôt de candidature, utilisez un compte de test @usmba.ac.ma préconfiguré.',
  };
}

export async function verifyCandidateEmail(
  rawToken: string,
  ipAddress?: string
): Promise<UtilisateurRecord> {
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  return dbStore.transaction((draft) => {
    const user = draft.utilisateurs.find((u) => u.verificationTokenHash === tokenHash);
    if (!user) {
      throw new AppError('Jeton de vérification e-mail invalide ou déjà utilisé.', 400, 'INVALID_VERIFY_TOKEN');
    }

    if (
      user.verificationTokenExpiresAt &&
      new Date(user.verificationTokenExpiresAt).getTime() < Date.now()
    ) {
      throw new AppError('Le lien de vérification a expiré.', 400, 'EXPIRED_VERIFY_TOKEN');
    }

    const now = new Date().toISOString();
    user.emailVerifie = true;
    user.actif = true;
    user.verificationTokenHash = null;
    user.verificationTokenExpiresAt = null;
    user.updatedAt = now;

    appendAuditLog(draft, {
      acteurId: user.id,
      acteurEmail: user.email,
      acteurRole: user.roleCode,
      action: 'VERIFICATION_EMAIL_CANDIDAT',
      entite: 'Utilisateur',
      entiteId: user.id,
      details: 'Adresse institutionnelle vérifiée par lien sécurisé ; compte candidat activé.',
      ipAddress,
    });

    return sanitizeUser(user);
  });
}
