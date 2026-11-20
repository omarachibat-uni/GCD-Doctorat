import { Router } from 'express';
import multer from 'multer';
import { csrfProtection, requireAuth, requireRole } from '../middleware/auth.ts';
import {
  getAuthConfig,
  getGoogleAuthUrl,
  getMe,
  postDemoLogin,
  postDemoReset,
  postLogin,
  postLogout,
  postRegister,
  redirectToGoogle,
  updateMyProfile,
  verifyEmail,
} from '../controllers/authController.ts';
import {
  createSujet,
  getSujetById,
  listPublicSujets,
  listSujets,
  updateSujet,
  validateSujet,
} from '../controllers/sujetController.ts';
import {
  decidePreselection,
  getCandidatureById,
  listCandidatures,
  saveCandidature,
  submitCandidature,
} from '../controllers/candidatureController.ts';
import {
  createEntretien,
  listEntretiens,
  publishEvaluationResult,
  submitEvaluation,
} from '../controllers/entretienController.ts';
import { listInscriptions, validateInscription } from '../controllers/inscriptionController.ts';
import {
  createReinscription,
  listReinscriptions,
  validateReinscription,
} from '../controllers/reinscriptionController.ts';
import {
  deleteDocument,
  downloadDocument,
  uploadDocument,
} from '../controllers/documentController.ts';
import {
  createCampagne,
  createCategorie,
  createLaboratoire,
  deleteCategorie,
  listAuditLogs,
  listReferentiels,
  listUsers,
  updateCategorie,
  updateSystemConfig,
  updateUserByAdmin,
} from '../controllers/adminController.ts';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../controllers/notificationController.ts';
import { getDashboardStats } from '../controllers/statsController.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

export function createApiRouter(): Router {
  const router = Router();

  // CSRF protection on all mutating API requests
  router.use(csrfProtection);

  // Public auth & catalogue endpoints
  router.get('/auth/config', getAuthConfig);
  router.post('/auth/login', postLogin);
  router.post('/auth/register', postRegister);
  router.get('/auth/verify-email', verifyEmail);
  router.get('/auth/google/url', getGoogleAuthUrl);
  router.get('/auth/google', redirectToGoogle);
  router.post('/auth/demo-login', postDemoLogin);
  router.post('/auth/logout', postLogout);
  router.get('/public/sujets', listPublicSujets);

  // Authenticated profile & demo reset
  router.get('/auth/me', requireAuth, getMe);
  router.patch('/auth/me', requireAuth, updateMyProfile);
  router.post('/auth/demo-reset', requireAuth, postDemoReset);

  // Referentials & Stats
  router.get('/referentiels', requireAuth, listReferentiels);
  router.get('/stats/dashboard', requireAuth, getDashboardStats);

  // Sujets de thèse
  router.get('/sujets', requireAuth, listSujets);
  router.post('/sujets', requireAuth, requireRole('DIRECTEUR_THESE', 'ADMIN'), createSujet);
  router.get('/sujets/:id', requireAuth, getSujetById);
  router.patch('/sujets/:id', requireAuth, requireRole('DIRECTEUR_THESE', 'ADMIN'), updateSujet);
  router.post(
    '/sujets/:id/validation',
    requireAuth,
    requireRole('DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'),
    validateSujet
  );

  // Candidatures
  router.get('/candidatures', requireAuth, listCandidatures);
  router.post('/candidatures', requireAuth, requireRole('CANDIDAT', 'ADMIN'), saveCandidature);
  router.get('/candidatures/:id', requireAuth, getCandidatureById);
  router.post(
    '/candidatures/:id/soumettre',
    requireAuth,
    requireRole('CANDIDAT', 'ADMIN'),
    submitCandidature
  );
  router.post(
    '/candidatures/:id/preselection',
    requireAuth,
    requireRole('COMMISSION', 'ADMIN'),
    decidePreselection
  );

  // Entretiens & Évaluations
  router.get('/entretiens', requireAuth, listEntretiens);
  router.post('/entretiens', requireAuth, requireRole('COMMISSION', 'ADMIN'), createEntretien);
  router.post(
    '/entretiens/:id/evaluation',
    requireAuth,
    requireRole('COMMISSION', 'DIRECTEUR_THESE', 'ADMIN'),
    submitEvaluation
  );
  router.post(
    '/entretiens/:id/publier',
    requireAuth,
    requireRole('COMMISSION', 'DIRECTEUR_CED', 'ADMIN'),
    publishEvaluationResult
  );

  // Inscriptions administratives
  router.get('/inscriptions', requireAuth, listInscriptions);
  router.post(
    '/inscriptions/:id/valider',
    requireAuth,
    requireRole('ADMIN', 'DIRECTEUR_CED'),
    validateInscription
  );

  // Réinscriptions annuelles
  router.get('/reinscriptions', requireAuth, listReinscriptions);
  router.post('/reinscriptions', requireAuth, requireRole('CANDIDAT', 'ADMIN'), createReinscription);
  router.post(
    '/reinscriptions/:id/validation',
    requireAuth,
    requireRole('DIRECTEUR_THESE', 'DIRECTEUR_LABO', 'DIRECTEUR_CED', 'ADMIN'),
    validateReinscription
  );

  // Documents sécurisés
  router.post('/documents', requireAuth, upload.single('fichier'), uploadDocument);
  router.get('/documents/:id/download', requireAuth, downloadDocument);
  router.delete('/documents/:id', requireAuth, deleteDocument);

  // Notifications
  router.get('/notifications', requireAuth, listNotifications);
  router.patch('/notifications/:id/lue', requireAuth, markNotificationRead);
  router.post('/notifications/tout-lire', requireAuth, markAllNotificationsRead);

  // Administration (strictement ADMIN, sauf consultation stats/audits CED pour certaines routes)
  router.get('/users', requireAuth, requireRole('ADMIN', 'DIRECTEUR_CED'), listUsers);
  router.patch('/users/:id', requireAuth, requireRole('ADMIN'), updateUserByAdmin);
  router.post('/categories', requireAuth, requireRole('ADMIN'), createCategorie);
  router.patch('/categories/:id', requireAuth, requireRole('ADMIN'), updateCategorie);
  router.delete('/categories/:id', requireAuth, requireRole('ADMIN'), deleteCategorie);
  router.post('/laboratoires', requireAuth, requireRole('ADMIN'), createLaboratoire);
  router.post('/campagnes', requireAuth, requireRole('ADMIN'), createCampagne);
  router.patch('/config', requireAuth, requireRole('ADMIN'), updateSystemConfig);
  router.get('/audits', requireAuth, requireRole('ADMIN', 'DIRECTEUR_CED'), listAuditLogs);

  return router;
}
