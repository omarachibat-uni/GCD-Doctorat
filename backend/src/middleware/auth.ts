import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import { env } from '../config/env.ts';
import { dbStore } from '../storage/localStore.ts';
import type { RoleCode, UtilisateurRecord } from '../types/domain.ts';

export const SESSION_COOKIE_NAME = 'gcd_session';

export interface AuthenticatedRequest extends Request {
  user?: UtilisateurRecord;
  sessionMeta?: {
    userId: string;
    roleCode: RoleCode;
    authMode: 'password' | 'google' | 'demo';
    exp: number;
  };
}

interface SessionPayload {
  userId: string;
  roleCode: RoleCode;
  authMode: 'password' | 'google' | 'demo';
  iat: number;
  exp: number;
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4);
  return Buffer.from(padded, 'base64').toString('utf-8');
}

export function signSessionToken(payload: Omit<SessionPayload, 'iat' | 'exp'>, ttlSeconds = 60 * 60 * 8): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: SessionPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const encoded = base64UrlEncode(JSON.stringify(fullPayload));
  const signature = crypto
    .createHmac('sha256', env.sessionSecret)
    .update(encoded)
    .digest();
  return `${encoded}.${base64UrlEncode(signature)}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;

    const expectedSig = base64UrlEncode(
      crypto.createHmac('sha256', env.sessionSecret).update(encoded).digest()
    );

    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const payload = JSON.parse(base64UrlDecode(encoded)) as SessionPayload;
    if (!payload.userId || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function isHttpsRequest(req?: Request): boolean {
  if (req) {
    if (req.secure) return true;
    const proto = req.headers['x-forwarded-proto'];
    if (typeof proto === 'string' && proto.split(',')[0].trim() === 'https') {
      return true;
    }
  }
  return env.appUrl.startsWith('https://') || env.isProduction;
}

export function setSessionCookie(res: Response, token: string, req?: Request) {
  const isHttps = isHttpsRequest(req);
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    maxAge: 8 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res: Response, req?: Request) {
  const isHttps = isHttpsRequest(req);
  res.clearCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    secure: isHttps,
    sameSite: isHttps ? 'none' : 'lax',
    path: '/',
  });
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = req.cookies?.[SESSION_COOKIE_NAME];
  if (!token) {
    res.status(401).json({ error: 'Authentification requise. Veuillez vous connecter.' });
    return;
  }

  const payload = verifySessionToken(token);
  if (!payload) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'Session expirée ou invalide. Veuillez vous reconnecter.' });
    return;
  }

  const state = dbStore.read();
  const user = state.utilisateurs.find((u) => u.id === payload.userId);
  if (!user) {
    clearSessionCookie(res);
    res.status(401).json({ error: 'Compte utilisateur introuvable.' });
    return;
  }
  if (!user.actif) {
    clearSessionCookie(res);
    res.status(403).json({ error: 'Ce compte a été désactivé par l\'administrateur.' });
    return;
  }

  const { passwordHash: _ignoredHash, ...safeUser } = user;
  req.user = safeUser;
  req.sessionMeta = {
    userId: payload.userId,
    roleCode: user.roleCode,
    authMode: payload.authMode,
    exp: payload.exp,
  };
  next();
}

export function requireRole(...roles: RoleCode[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentification requise.' });
      return;
    }
    if (!roles.includes(req.user.roleCode)) {
      res.status(403).json({
        error: `Accès refusé. Cette action nécessite l'un des rôles suivants : ${roles.join(', ')}.`,
      });
      return;
    }
    next();
  };
}

/**
 * CSRF defense-in-depth for mutating requests:
 * Requires custom X-Requested-With header or JSON/multipart API origin match.
 */
export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    next();
    return;
  }
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith !== 'GCD-USMBA-Client') {
    res.status(403).json({ error: 'Requête bloquée par la protection CSRF (en-tête X-Requested-With manquant).' });
    return;
  }
  next();
}
