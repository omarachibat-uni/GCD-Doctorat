import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  Info,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  User,
} from 'lucide-react';
import { useAuth, type RegisterCandidateResult } from '../contexts/AuthContext';

export function RegisterPage() {
  const { authConfig, registerCandidate } = useAuth();
  const [searchParams] = useSearchParams();
  const sujetId = searchParams.get('sujetId');

  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<RegisterCandidateResult | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const allowedDomain = authConfig?.allowedDomain || 'usmba.ac.ma';
  const loginHref = sujetId
    ? `/connexion?sujetId=${encodeURIComponent(sujetId)}`
    : '/connexion';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const normalizedEmail = email.trim().toLowerCase();
    const emailParts = normalizedEmail.split('@');
    if (
      emailParts.length !== 2 ||
      !emailParts[0] ||
      emailParts[1] !== allowedDomain ||
      !normalizedEmail.endsWith(`@${allowedDomain}`)
    ) {
      setErrorMsg(
        `Seules les adresses e-mail institutionnelles se terminant exactement par @${allowedDomain} sont acceptées.`
      );
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Les deux mots de passe ne correspondent pas.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerCandidate({
        nom: nom.trim(),
        prenom: prenom.trim(),
        email: normalizedEmail,
        password,
        confirmPassword,
      });
      setResult(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Impossible de finaliser l\'inscription.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#F8FAFC]">
      {/* Panneau gauche institutionnel */}
      <div className="relative lg:col-span-6 flex flex-col justify-between bg-[#142D4E] text-white overflow-hidden min-h-[280px] lg:min-h-screen">
        {!imgFailed && (
          <img
            src="/src/assets/images/usmba_campus_visual_1795175505178.jpg"
            alt="Campus de l'Université Sidi Mohamed Ben Abdellah à Fès"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#142D4E] via-[#142D4E]/85 to-[#142D4E]/70"
          aria-hidden="true"
        />

        <div className="relative z-10 p-8 sm:p-10 flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2563EB] text-white shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <p className="font-display text-base font-bold tracking-tight text-white">
              GCD — Gestion du Cycle Doctoral
            </p>
            <p className="text-xs text-blue-200">Université Sidi Mohamed Ben Abdellah · Fès</p>
          </div>
        </div>

        <div className="relative z-10 px-8 sm:px-10 py-8 max-w-xl space-y-4">
          <p className="text-xs font-medium tracking-wide text-blue-200">
            Espace Candidat · Création de compte
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-white leading-tight [text-wrap:balance]">
            Créer un compte candidat institutionnel
          </h1>
          <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
            L&apos;inscription publique est strictement réservée au rôle{' '}
            <strong className="text-white">Candidat</strong> avec une adresse universitaire{' '}
            <span className="font-mono text-blue-200">@{allowedDomain}</span> vérifiée. Aucun rôle
            administratif ou d&apos;encadrement ne peut être attribué lors de l&apos;inscription.
          </p>
        </div>

        <div className="relative z-10 px-8 sm:px-10 pb-6 text-xs text-slate-300">
          Université Sidi Mohamed Ben Abdellah (USMBA) · Fès
        </div>
      </div>

      {/* Panneau droit : formulaire d'inscription */}
      <div className="lg:col-span-6 flex flex-col justify-center px-6 py-10 sm:px-10 lg:px-12 bg-[#F8FAFC]">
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
            <h2 className="font-display text-2xl font-bold text-[#142D4E]">
              Créer un compte candidat
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Renseignez vos informations et votre adresse{' '}
              <span className="font-mono text-xs font-semibold text-[#142D4E]">
                @{allowedDomain}
              </span>
              .
            </p>

            {/* Note sécurité mot de passe */}
            <div className="mt-4 rounded-lg border border-blue-100 bg-[#EFF6FF] p-3.5 text-xs text-slate-700 flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Choisissez un mot de passe <strong>spécifique à la plateforme GCD</strong>. Ne
                saisissez jamais le mot de passe de votre messagerie Google ou institutionnelle.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-[#DC2626] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {result ? (
              <div className="mt-5 space-y-4">
                <div
                  role="status"
                  className={`rounded-lg border p-4 text-sm space-y-2 ${
                    result.verificationEmailSent
                      ? 'border-emerald-200 bg-emerald-50 text-[#142D4E]'
                      : 'border-amber-200 bg-amber-50 text-slate-800'
                  }`}
                >
                  <div className="flex items-start gap-2.5 font-semibold text-[#142D4E]">
                    {result.verificationEmailSent ? (
                      <CheckCircle2 className="h-5 w-5 text-[#16A34A] shrink-0 mt-0.5" />
                    ) : (
                      <Info className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>
                      {result.verificationEmailSent
                        ? 'Vérification par e-mail requise'
                        : 'Compte enregistré en attente de vérification'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">{result.message}</p>
                </div>

                <div className="flex flex-col gap-2.5 pt-1">
                  <Link
                    to={loginHref}
                    className="flex w-full items-center justify-center rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
                  >
                    Accéder à la page de connexion
                  </Link>
                  <Link
                    to="/sujets-disponibles"
                    className="flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-[#142D4E] hover:bg-slate-50 transition-colors"
                  >
                    Retourner aux sujets disponibles
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="reg-nom"
                      className="block text-xs font-semibold text-[#142D4E] mb-1.5"
                    >
                      Nom
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-nom"
                        type="text"
                        required
                        value={nom}
                        onChange={(e) => setNom(e.target.value)}
                        placeholder="Ex. Bennani"
                        disabled={submitting}
                        className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="reg-prenom"
                      className="block text-xs font-semibold text-[#142D4E] mb-1.5"
                    >
                      Prénom
                    </label>
                    <input
                      id="reg-prenom"
                      type="text"
                      required
                      value={prenom}
                      onChange={(e) => setPrenom(e.target.value)}
                      placeholder="Ex. Salma"
                      disabled={submitting}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-semibold text-[#142D4E] mb-1.5"
                  >
                    Adresse e-mail institutionnelle
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={`prenom.nom@${allowedDomain}`}
                      disabled={submitting}
                      className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-semibold text-[#142D4E] mb-1.5"
                  >
                    Mot de passe (minimum 8 caractères)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mot de passe GCD"
                      disabled={submitting}
                      className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-11 py-2.5 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="block text-xs font-semibold text-[#142D4E] mb-1.5"
                  >
                    Confirmation du mot de passe
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="reg-confirm"
                      type={showConfirm ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirmez votre mot de passe"
                      disabled={submitting}
                      className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-11 py-2.5 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      aria-label={
                        showConfirm
                          ? 'Masquer la confirmation du mot de passe'
                          : 'Afficher la confirmation du mot de passe'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#2563EB] px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Création en cours...</span>
                    </>
                  ) : (
                    <span>Créer mon compte candidat</span>
                  )}
                </button>
              </form>
            )}

            <div className="mt-5 pt-4 border-t border-slate-100 text-center text-xs text-slate-600">
              Vous avez déjà un compte ?{' '}
              <Link to={loginHref} className="font-semibold text-[#2563EB] hover:underline">
                Se connecter
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
