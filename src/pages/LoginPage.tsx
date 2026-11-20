import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Loader2,
  GraduationCap,
  Lock,
  FlaskConical,
  Eye,
  EyeOff,
  Mail,
  ArrowLeft,
  Info,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { extractErrorMessage } from '../services/api';
import { getRoleDashboardPath, ROLE_LABELS } from '../types';

type LoginUiState =
  | { status: 'idle' }
  | { status: 'loading'; message: string }
  | { status: 'success'; message: string }
  | { status: 'error'; message: string };

export function LoginPage() {
  const { user, authConfig, loginWithPassword } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const sujetId = searchParams.get('sujetId');
  const verified = searchParams.get('verified') === '1';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [uiState, setUiState] = useState<LoginUiState>({ status: 'idle' });
  const [imgFailed, setImgFailed] = useState(false);

  const allowedDomain = authConfig?.allowedDomain || 'usmba.ac.ma';

  const resolvePostLoginRoute = (roleCode: Parameters<typeof getRoleDashboardPath>[0]) => {
    if (roleCode === 'CANDIDAT' && sujetId) {
      return `/candidatures?sujetId=${encodeURIComponent(sujetId)}`;
    }
    return getRoleDashboardPath(roleCode);
  };

  useEffect(() => {
    if (user) {
      navigate(resolvePostLoginRoute(user.roleCode), { replace: true });
    }
  }, [user, navigate, sujetId]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    const normalizedEmail = email.trim().toLowerCase();
    const emailParts = normalizedEmail.split('@');
    if (
      emailParts.length !== 2 ||
      !emailParts[0] ||
      emailParts[1] !== allowedDomain ||
      !normalizedEmail.endsWith(`@${allowedDomain}`)
    ) {
      setUiState({
        status: 'error',
        message: `Accès refusé. Veuillez saisir une adresse e-mail institutionnelle se terminant exactement par @${allowedDomain}.`,
      });
      return;
    }

    if (!password) {
      setUiState({
        status: 'error',
        message: 'Veuillez saisir votre mot de passe.',
      });
      return;
    }

    setUiState({ status: 'loading', message: 'Vérification des identifiants en cours...' });
    try {
      const authenticatedUser = await loginWithPassword(normalizedEmail, password);
      setUiState({
        status: 'success',
        message: 'Connexion réussie. Redirection vers votre espace...',
      });
      navigate(resolvePostLoginRoute(authenticatedUser.roleCode), { replace: true });
    } catch (err) {
      setUiState({
        status: 'error',
        message: extractErrorMessage(err),
      });
    }
  };

  const handlePrefillDemo = (demoEmail: string, demoPassword?: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword || '');
    setUiState({ status: 'idle' });
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Panneau gauche : Identité institutionnelle & illustration universitaire */}
      <div className="relative lg:col-span-7 flex flex-col justify-between bg-[#142D4E] text-white overflow-hidden min-h-[360px] lg:min-h-screen">
        {!imgFailed && (
          <img
            src="/src/assets/images/usmba_campus_visual_1795175505178.jpg"
            alt="Campus et bibliothèque de recherche de l'Université Sidi Mohamed Ben Abdellah à Fès"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-45"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#142D4E] via-[#142D4E]/80 to-[#142D4E]/65"
          aria-hidden="true"
        />

        {/* En-tête gauche */}
        <div className="relative z-10 p-8 sm:p-12 flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <p className="font-display text-base font-bold tracking-tight text-white">
              GCD — Gestion du Cycle Doctoral
            </p>
            <p className="text-xs text-blue-200">
              Université Sidi Mohamed Ben Abdellah · Fès
            </p>
          </div>
        </div>

        {/* Message central */}
        <div className="relative z-10 px-8 sm:px-12 py-10 max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-blue-200 mb-3">
            Portail officiel des Centres d&apos;Études Doctorales (CED)
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            Bienvenue sur la plateforme de gestion du cycle doctoral
          </h1>
          <p className="mt-4 text-base text-slate-200 leading-relaxed max-w-xl">
            Un environnement numérique unifié pour piloter l&apos;ensemble du parcours doctoral à
            l&apos;USMBA : proposition et validation des sujets de thèse, candidatures, jurys
            d&apos;entretien, inscriptions administratives et réinscriptions annuelles.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-white/15 pt-6 text-sm">
            <div>
              <p className="font-display font-semibold text-white">Circuits validés</p>
              <p className="mt-0.5 text-xs text-slate-300">
                Directeur, Laboratoire, Commission et CED
              </p>
            </div>
            <div>
              <p className="font-display font-semibold text-white">Dossiers traçables</p>
              <p className="mt-0.5 text-xs text-slate-300">
                Pièces sécurisées et historique horodaté
              </p>
            </div>
            <div>
              <p className="font-display font-semibold text-white">Accès institutionnel</p>
              <p className="mt-0.5 text-xs text-slate-300">
                Comptes vérifiés @{allowedDomain}
              </p>
            </div>
          </div>
        </div>

        {/* Pied de page discret */}
        <div className="relative z-10 px-8 sm:px-12 pb-6 text-xs text-slate-300 flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>Université Sidi Mohamed Ben Abdellah (USMBA)</span>
          <span aria-hidden="true">·</span>
          <span>Fès, Royaume du Maroc</span>
        </div>
      </div>

      {/* Panneau droit : Carte de connexion institutionnelle */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-12 bg-[#F8FAFC]">
        <div className="mx-auto w-full max-w-md space-y-5">
          <div className="flex items-center justify-between text-xs">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-[#142D4E]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Retour à l&apos;accueil</span>
            </Link>
            <Link
              to="/sujets-disponibles"
              className="font-medium text-[#2563EB] hover:underline"
            >
              Sujets disponibles
            </Link>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-7 sm:p-8 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-medium text-[#2563EB] mb-2">
              <Lock className="w-3.5 h-3.5" />
              <span>Authentification institutionnelle sécurisée</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#142D4E]">
              Connexion institutionnelle
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Saisissez votre adresse e-mail{' '}
              <span className="font-mono text-xs font-semibold text-[#142D4E]">
                @{allowedDomain}
              </span>{' '}
              et votre mot de passe pour accéder à votre espace.
            </p>

            {sujetId && (
              <div className="mt-4 rounded-lg border border-blue-200 bg-[#EFF6FF] px-3.5 py-2.5 text-xs text-[#142D4E] flex items-start gap-2">
                <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                <span>
                  Connectez-vous avec votre compte <strong>Candidat</strong> pour poursuivre votre
                  candidature au sujet sélectionné.
                </span>
              </div>
            )}

            {verified && (
              <div className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-[#16A34A] flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Adresse institutionnelle confirmée. Vous pouvez maintenant vous connecter.
                </span>
              </div>
            )}

            {/* États de connexion */}
            {uiState.status !== 'idle' && (
              <div
                role={uiState.status === 'error' ? 'alert' : 'status'}
                className={`mt-5 rounded-lg border px-4 py-3 text-sm flex items-start gap-2.5 ${
                  uiState.status === 'loading'
                    ? 'border-blue-200 bg-[#EFF6FF] text-[#142D4E]'
                    : uiState.status === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-[#16A34A]'
                      : 'border-red-200 bg-red-50 text-[#DC2626]'
                }`}
              >
                {uiState.status === 'loading' && (
                  <Loader2 className="w-4 h-4 shrink-0 mt-0.5 animate-spin text-[#2563EB]" />
                )}
                {uiState.status === 'success' && (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#16A34A]" />
                )}
                {uiState.status === 'error' && (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC2626]" />
                )}
                <span className="leading-snug">{uiState.message}</span>
              </div>
            )}

            {/* Formulaire classique e-mail institutionnel + mot de passe */}
            <form onSubmit={handlePasswordLogin} className="mt-6 space-y-4" noValidate>
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-semibold text-[#142D4E] mb-1.5"
                >
                  Adresse e-mail institutionnelle
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={`prenom.nom@${allowedDomain}`}
                    disabled={uiState.status === 'loading'}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-[#142D4E] mb-1.5"
                >
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Votre mot de passe"
                    disabled={uiState.status === 'loading'}
                    className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-11 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 disabled:bg-slate-50"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#142D4E] focus-visible:outline-2 focus-visible:outline-[#2563EB]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={uiState.status === 'loading'}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] transition-colors disabled:opacity-60"
              >
                {uiState.status === 'loading' ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Connexion en cours...</span>
                  </>
                ) : (
                  <span>Se connecter</span>
                )}
              </button>
            </form>

            {/* Séparateur discret */}
            <div className="my-5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-400">ou</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Bouton secondaire Google conservé visible mais désactivé */}
            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Authentification Google temporairement désactivée — Bientôt disponible"
              className="flex w-full items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-medium text-slate-500 cursor-not-allowed opacity-75"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <svg className="h-4 w-4 shrink-0 opacity-70" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span className="truncate">Se connecter avec Google</span>
              </span>
              <span className="text-xs font-medium text-slate-400 whitespace-nowrap shrink-0">
                Bientôt disponible
              </span>
            </button>

            <div className="mt-4 text-center text-xs text-slate-600">
              Nouveau candidat à l&apos;USMBA ?{' '}
              <Link
                to={sujetId ? `/inscription?sujetId=${encodeURIComponent(sujetId)}` : '/inscription'}
                className="font-semibold text-[#2563EB] hover:underline"
              >
                Créer un compte candidat
              </Link>
            </div>

            {/* Informations sécurité & accès */}
            <div className="mt-5 rounded-lg bg-[#EFF6FF] border border-blue-100 p-4 text-xs text-slate-700 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[#142D4E]">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0" />
                <span>Contrôle de sécurité institutionnel</span>
              </div>
              <p className="leading-relaxed">
                L&apos;accès est réservé aux comptes vérifiés se terminant par{' '}
                <span className="font-mono">@{allowedDomain}</span> avec vérification
                cryptographique du mot de passe (bcrypt) côté serveur.
              </p>
            </div>
          </div>

          {/* Comptes de démonstration préconfigurés (développement uniquement) */}
          {authConfig?.demoModeEnabled && authConfig.demoAccounts.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#142D4E]">
                  <FlaskConical className="w-4 h-4 text-[#2563EB]" />
                  <span>Comptes de démonstration (développement uniquement)</span>
                </div>
                <span className="text-[11px] font-mono text-amber-700 bg-amber-50 border border-amber-200 rounded px-1.5 py-0.5">
                  DÉMO TP
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-4 leading-relaxed">
                Identifiants de test distincts pour les 6 rôles institutionnels. Réservés
                uniquement au TP — ne pas utiliser comme comptes de production.
              </p>

              <div className="space-y-2">
                {authConfig.demoAccounts.map((acc) => {
                  const label =
                    acc.roleLabel ||
                    (acc.estDoctorant ? 'Doctorant 2e année (Démo)' : ROLE_LABELS[acc.roleCode]);
                  return (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 hover:border-slate-300 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#142D4E] truncate">{label}</p>
                        <p className="text-[11px] font-mono text-slate-600 truncate">
                          {acc.email}
                        </p>
                        {acc.passwordHint && (
                          <p className="text-[11px] font-mono text-slate-400 truncate">
                            Mot de passe : {acc.passwordHint}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={uiState.status === 'loading'}
                        onClick={() => handlePrefillDemo(acc.email, acc.passwordHint)}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-[#142D4E] hover:border-[#2563EB] hover:bg-[#EFF6FF] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        Remplir
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
