import type { Request, Response, NextFunction } from 'express';
import { env, isEmailVerificationConfigured, isGoogleOAuthConfigured } from '../config/env.ts';
import { dbStore } from '../storage/localStore.ts';
import {
  createGoogleAuthorizationUrl,
  getCallbackUrl,
  handleGoogleOAuthCallback,
  loginDemoUser,
  loginWithEmailPassword,
  registerCandidateAccount,
  sanitizeUser,
  verifyCandidateEmail,
} from '../services/authService.ts';
import {
  clearSessionCookie,
  setSessionCookie,
  signSessionToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { LoginSchema, RegisterSchema, UpdateProfileSchema } from '../validators/schemas.ts';
import { appendAuditLog } from '../services/auditService.ts';
import { AppError } from '../middleware/errorHandler.ts';
import { DEMO_TEST_CREDENTIALS } from '../../../database/seed/demoData.ts';

export function getAuthConfig(_req: Request, res: Response) {
  const state = dbStore.read();
  const demoAccounts = env.enableDemoMode
    ? DEMO_TEST_CREDENTIALS.flatMap((cred) => {
        const u = state.utilisateurs.find(
          (usr) => usr.email.toLowerCase() === cred.email.toLowerCase() && usr.actif
        );
        if (!u) return [];
        return [
          {
            id: u.id,
            email: u.email,
            nom: u.nom,
            prenom: u.prenom,
            roleCode: u.roleCode,
            roleLabel: cred.roleLabel,
            estDoctorant: u.estDoctorant,
            specialite: u.specialite || '',
            passwordHint: cred.password,
          },
        ];
      })
    : [];

  res.json({
    googleConfigured: isGoogleOAuthConfigured(),
    googleTemporarilyDisabled: true,
    emailVerificationConfigured: isEmailVerificationConfigured(),
    demoModeEnabled: env.enableDemoMode,
    allowedDomain: env.allowedEmailDomain,
    allowExternalCandidates: state.config.autoriserCandidatsExternes,
    callbackUrl: getCallbackUrl(),
    demoAccounts,
  });
}

export async function postLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = LoginSchema.parse(req.body);
    const user = await loginWithEmailPassword(parsed.email, parsed.password, req.ip);
    const token = signSessionToken({
      userId: user.id,
      roleCode: user.roleCode,
      authMode: 'password',
    });
    setSessionCookie(res, token, req);
    res.json({ user: sanitizeUser(user), authMode: 'password' });
  } catch (err) {
    next(err);
  }
}

export async function postRegister(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = RegisterSchema.parse(req.body);
    const origin =
      typeof req.headers.origin === 'string'
        ? req.headers.origin
        : `${req.protocol}://${req.get('host')}`;
    const result = await registerCandidateAccount(
      {
        nom: parsed.nom,
        prenom: parsed.prenom,
        email: parsed.email,
        password: parsed.password,
      },
      origin,
      req.ip
    );
    res.status(result.emailVerificationConfigured ? 201 : 202).json(result);
  } catch (err) {
    next(err);
  }
}

export async function verifyEmail(req: Request, res: Response) {
  const token = typeof req.query.token === 'string' ? req.query.token : '';
  if (!token) {
    res.status(400).send('Jeton de vérification manquant.');
    return;
  }

  try {
    await verifyCandidateEmail(token, req.ip);
    res.redirect('/connexion?verified=1');
  } catch (err) {
    const message = err instanceof AppError ? err.message : 'Vérification impossible.';
    res.status(err instanceof AppError ? err.statusCode : 400).send(message);
  }
}

export function getGoogleAuthUrl(req: Request, res: Response, next: NextFunction) {
  try {
    const origin = typeof req.query.origin === 'string' ? req.query.origin : undefined;
    const { url } = createGoogleAuthorizationUrl(origin);
    res.json({ url });
  } catch (err) {
    next(err);
  }
}

export function redirectToGoogle(req: Request, res: Response, next: NextFunction) {
  try {
    const origin = typeof req.query.origin === 'string' ? req.query.origin : undefined;
    const { url } = createGoogleAuthorizationUrl(origin);
    res.redirect(url);
  } catch (err) {
    next(err);
  }
}

function renderPopupCallbackHtml(payload: { ok: boolean; error?: string }) {
  const messageJson = JSON.stringify(
    payload.ok
      ? { type: 'OAUTH_AUTH_SUCCESS' }
      : { type: 'OAUTH_AUTH_ERROR', error: payload.error || 'Erreur d\'authentification Google.' }
  );

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="UTF-8" />
    <title>Authentification USMBA — GCD</title>
    <style>
      body { font-family: system-ui, sans-serif; background: #F8FAFC; color: #1E293B; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
      .box { background: #fff; border: 1px solid #E2E8F0; border-radius: 12px; padding: 24px 32px; max-width: 420px; text-align: center; }
      h1 { font-size: 18px; color: #142D4E; margin: 0 0 8px; }
      p { font-size: 14px; color: #475569; margin: 0; }
    </style>
  </head>
  <body>
    <div class="box">
      <h1>${payload.ok ? 'Connexion institutionnelle réussie' : 'Échec de l\'authentification'}</h1>
      <p>${payload.ok ? 'Redirection vers votre espace GCD en cours...' : (payload.error || 'Veuillez fermer cette fenêtre.')}</p>
    </div>
    <script>
      (function () {
        var msg = ${messageJson};
        if (window.opener) {
          window.opener.postMessage(msg, '*');
          setTimeout(function () { window.close(); }, ${payload.ok ? 400 : 1800});
        } else {
          window.location.href = '/';
        }
      })();
    </script>
  </body>
</html>`;
}

export async function googleCallback(req: Request, res: Response) {
  const { code, state, error } = req.query;
  if (error) {
    res.status(400).send(renderPopupCallbackHtml({ ok: false, error: `Authentification annulée ou refusée par Google (${String(error)}).` }));
    return;
  }
  if (typeof code !== 'string' || typeof state !== 'string') {
    res.status(400).send(renderPopupCallbackHtml({ ok: false, error: 'Paramètres OAuth incomplets.' }));
    return;
  }

  try {
    const user = await handleGoogleOAuthCallback(code, state, req.ip);
    const token = signSessionToken({
      userId: user.id,
      roleCode: user.roleCode,
      authMode: 'google',
    });
    setSessionCookie(res, token, req);
    res.send(renderPopupCallbackHtml({ ok: true }));
  } catch (err) {
    const message = err instanceof AppError ? err.message : 'Erreur lors de la vérification du compte Google.';
    res.status(err instanceof AppError ? err.statusCode : 500).send(renderPopupCallbackHtml({ ok: false, error: message }));
  }
}

export async function postDemoLogin(req: Request, res: Response, next: NextFunction) {
  try {
    const { email } = req.body as { email?: string };
    if (!email || typeof email !== 'string') {
      throw new AppError('Adresse e-mail de démonstration requise.', 400);
    }
    const user = await loginDemoUser(email, req.ip);
    const token = signSessionToken({
      userId: user.id,
      roleCode: user.roleCode,
      authMode: 'demo',
    });
    setSessionCookie(res, token, req);
    res.json({ user: sanitizeUser(user), authMode: 'demo' });
  } catch (err) {
    next(err);
  }
}

export function getMe(req: AuthenticatedRequest, res: Response) {
  const state = dbStore.read();
  const user = sanitizeUser(req.user!);
  const doctorant = state.doctorants.find((d) => d.utilisateurId === user.id) || null;
  const unreadNotifications = state.notifications.filter((n) => n.destinataireId === user.id && !n.lue).length;

  res.json({
    user,
    doctorant,
    unreadNotifications,
    authMode: req.sessionMeta?.authMode || 'password',
  });
}

export async function updateMyProfile(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const parsed = UpdateProfileSchema.parse(req.body);
    const userId = req.user!.id;

    const updated = await dbStore.transaction((draft) => {
      const user = draft.utilisateurs.find((u) => u.id === userId);
      if (!user) throw new AppError('Utilisateur introuvable.', 404);

      user.nom = parsed.nom;
      user.prenom = parsed.prenom;
      user.telephone = parsed.telephone || null;
      user.dateNaissance = parsed.dateNaissance || null;
      user.adresse = parsed.adresse || null;
      user.diplome = parsed.diplome || null;
      user.etablissementOrigine = parsed.etablissementOrigine || null;
      user.specialite = parsed.specialite || null;
      user.updatedAt = new Date().toISOString();

      appendAuditLog(draft, {
        acteurId: user.id,
        acteurEmail: user.email,
        acteurRole: user.roleCode,
        action: 'MISE_A_JOUR_PROFIL',
        entite: 'Utilisateur',
        entiteId: user.id,
        details: 'Mise à jour des informations personnelles du profil.',
        ipAddress: req.ip,
      });

      return sanitizeUser(user);
    });

    res.json({ user: updated });
  } catch (err) {
    next(err);
  }
}

export async function postLogout(req: AuthenticatedRequest, res: Response) {
  clearSessionCookie(res, req);
  res.json({ ok: true });
}

export async function postDemoReset(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    if (!env.enableDemoMode) {
      throw new AppError('Réinitialisation impossible en production.', 403);
    }
    await dbStore.resetToDemo();
    res.json({ ok: true, message: 'Jeu de données de démonstration réinitialisé.' });
  } catch (err) {
    next(err);
  }
}
