import express from 'express';
import cookieParser from 'cookie-parser';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { env } from './backend/src/config/env.ts';
import { createApiRouter } from './backend/src/routes/apiRoutes.ts';
import { googleCallback } from './backend/src/controllers/authController.ts';
import { errorHandler } from './backend/src/middleware/errorHandler.ts';

async function bootstrap() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  // Google OAuth 2.0 callback routes (with and without trailing slash)
  app.get(['/auth/callback', '/auth/callback/'], googleCallback);
  app.get(['/api/auth/google/callback', '/api/auth/google/callback/'], googleCallback);

  // API REST
  app.use('/api', createApiRouter());

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'GCD USMBA API',
      storageDriver: env.storageDriver,
      demoMode: env.enableDemoMode,
    });
  });

  // Centralized error handler for API
  app.use('/api', errorHandler);

  if (!env.isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(env.port, '0.0.0.0', () => {
    console.log(`[GCD USMBA] Serveur actif sur le port ${env.port} (${env.nodeEnv})`);
  });
}

bootstrap().catch((err) => {
  console.error('Échec du démarrage du serveur GCD USMBA:', err);
  process.exit(1);
});
