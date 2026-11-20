import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';

// Generate an ephemeral secret only for local dev when SESSION_SECRET is omitted.
const fallbackDevSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  port: Number(process.env.PORT || 3000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  appUrl: process.env.APP_URL || 'http://localhost:3000',
  storageDriver: (process.env.STORAGE_DRIVER || 'local') as 'local' | 'prisma',
  databaseUrl: process.env.DATABASE_URL || '',
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
  sessionSecret: process.env.SESSION_SECRET || (isProduction ? '' : fallbackDevSecret),
  allowedEmailDomain: (process.env.ALLOWED_EMAIL_DOMAIN || 'usmba.ac.ma').trim().toLowerCase(),
  allowExternalCandidates: process.env.ALLOW_EXTERNAL_CANDIDATES === 'true',
  // Security: Demo mode is strictly disabled in production!
  enableDemoMode: !isProduction && process.env.ENABLE_DEMO_MODE !== 'false',
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB || 10),
  resendApiKey: (process.env.RESEND_API_KEY || '').trim(),
  emailFrom: (process.env.EMAIL_FROM || '').trim(),
  smtpHost: (process.env.SMTP_HOST || '').trim(),
};

export function isGoogleOAuthConfigured(): boolean {
  const id = env.googleClientId;
  const secret = env.googleClientSecret;
  return (
    id.length > 10 &&
    secret.length > 6 &&
    !id.startsWith('YOUR_') &&
    !id.startsWith('MY_') &&
    !secret.startsWith('YOUR_') &&
    !secret.startsWith('MY_')
  );
}

export function isEmailVerificationConfigured(): boolean {
  return (
    env.resendApiKey.length > 10 &&
    !env.resendApiKey.startsWith('YOUR_') &&
    !env.resendApiKey.startsWith('MY_') &&
    env.emailFrom.includes('@')
  );
}
