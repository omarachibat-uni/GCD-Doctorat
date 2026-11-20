import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  FileCheck2,
  GraduationCap,
  ShieldCheck,
} from 'lucide-react';
import { PublicNavbar } from '../components/PublicNavbar';
import { api } from '../services/api';
import type { PublicCatalogueResponse } from '../types';

export function HomePage() {
  const [catalogue, setCatalogue] = useState<PublicCatalogueResponse | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    api
      .get<PublicCatalogueResponse>('/public/sujets')
      .then(({ data }) => setCatalogue(data))
      .catch(() => {
        // Garde une présentation propre même si l'appel met un instant
      });
  }, []);

  const totalOuverts = catalogue?.totalOuverts ?? 0;
  const totalLabs = catalogue?.laboratoires.length ?? 0;
  const totalCategories = catalogue?.categories.length ?? 0;
  const campagneTitre =
    catalogue?.campagneActive?.titre || 'Campagne d\'admission doctorale en cours';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#1E293B]">
      <PublicNavbar />

      <main className="flex-1">
        {/* Section Hero institutionnelle */}
        <section className="relative border-b border-slate-200 bg-white">
          <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-7 space-y-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  Université Sidi Mohamed Ben Abdellah · Fès
                </p>

                <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#142D4E] leading-[1.12] [text-wrap:balance]">
                  Bienvenue sur le portail du Cycle Doctoral
                </h1>

                <p className="text-lg sm:text-xl font-medium text-slate-700 leading-relaxed max-w-2xl">
                  La plateforme <strong className="text-[#142D4E]">GCD — Gestion du Cycle Doctoral</strong>{' '}
                  centralise les sujets de thèse ouverts, le dépôt dématérialisé des candidatures
                  et le suivi complet du parcours doctoral à l&apos;USMBA.
                </p>

                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                  Établissement public d&apos;enseignement supérieur et de recherche scientifique
                  implanté à Fès, l&apos;Université Sidi Mohamed Ben Abdellah fédère ses Centres
                  d&apos;Études Doctorales (CED), ses laboratoires de recherche accrédités et ses
                  commissions scientifiques pour garantir une sélection rigoureuse, transparente et
                  entièrement traçable.
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link
                    to="/sujets-disponibles"
                    className="inline-flex items-center gap-2.5 rounded-lg bg-[#2563EB] px-6 py-3.5 text-sm sm:text-base font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] transition-colors shadow-sm"
                  >
                    <BookOpen className="h-5 w-5" />
                    <span>Découvrir les sujets de thèse</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>

                  <Link
                    to="/connexion"
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-[#142D4E] hover:bg-slate-50 transition-colors"
                  >
                    <span>Accéder à mon espace</span>
                  </Link>
                </div>

                {/* Indicateurs réels issus du catalogue public */}
                <div className="pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6">
                  <div>
                    <p className="font-mono text-2xl font-bold text-[#142D4E] tabular-nums">
                      {catalogue ? totalOuverts : '—'}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      Sujets ouverts aux candidatures
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-[#142D4E] tabular-nums">
                      {catalogue ? totalLabs : '—'}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      Laboratoires de recherche USMBA
                    </p>
                  </div>
                  <div>
                    <p className="font-mono text-2xl font-bold text-[#142D4E] tabular-nums">
                      {catalogue ? totalCategories : '—'}
                    </p>
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      Domaines scientifiques couverts
                    </p>
                  </div>
                </div>
              </div>

              {/* Visuel campus USMBA */}
              <div className="lg:col-span-5">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#142D4E] shadow-sm">
                  <div className="relative aspect-[4/3] w-full bg-[#142D4E]">
                    {!imgFailed && (
                      <img
                        src="/src/assets/images/usmba_campus_visual_1795175505178.jpg"
                        alt="Campus universitaire de l'Université Sidi Mohamed Ben Abdellah à Fès"
                        referrerPolicy="no-referrer"
                        onError={() => setImgFailed(true)}
                        className="h-full w-full object-cover"
                      />
                    )}
                    <div
                      className="absolute inset-0 bg-gradient-to-t from-[#142D4E]/90 via-[#142D4E]/25 to-transparent"
                      aria-hidden="true"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-6 text-white">
                      <p className="text-xs font-medium text-blue-200">{campagneTitre}</p>
                      <p className="mt-1 font-display text-lg font-semibold leading-snug">
                        Centres d&apos;Études Doctorales · USMBA Fès
                      </p>
                    </div>
                  </div>
                  <div className="bg-white px-6 py-4 border-t border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#16A34A]">
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                      <span>Portail ouvert aux candidatures</span>
                    </span>
                    <Link
                      to="/sujets-disponibles"
                      className="font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
                    >
                      Voir le catalogue
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Parcours candidat en 3 étapes */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold text-[#142D4E]">
              Un parcours doctoral structuré et transparent
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-600">
              De la consultation des sujets validés par le CED jusqu&apos;à l&apos;inscription
              administrative et la réinscription annuelle.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                <BookOpen className="h-5 w-5" />
              </div>
              <p className="font-mono text-xs font-semibold text-slate-400">ÉTAPE 01</p>
              <h3 className="font-display text-lg font-bold text-[#142D4E]">
                Découvrir les sujets ouverts
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Explorez les thématiques publiées par les laboratoires et filtrées par domaine de
                recherche et laboratoire d&apos;accueil.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                <FileCheck2 className="h-5 w-5" />
              </div>
              <p className="font-mono text-xs font-semibold text-slate-400">ÉTAPE 02</p>
              <h3 className="font-display text-lg font-bold text-[#142D4E]">
                Déposer votre candidature
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Authentifiez-vous avec votre compte institutionnel{' '}
                <span className="font-mono text-xs text-[#142D4E]">@usmba.ac.ma</span>, sélectionnez
                jusqu&apos;à 3 sujets et joignez vos pièces justificatives.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#2563EB]">
                <Building2 className="h-5 w-5" />
              </div>
              <p className="font-mono text-xs font-semibold text-slate-400">ÉTAPE 03</p>
              <h3 className="font-display text-lg font-bold text-[#142D4E]">
                Évaluation et inscription
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed">
                Suivez en ligne les décisions de présélection, les convocations aux entretiens,
                l&apos;admission et votre inscription administrative.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Pied de page institutionnel */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 text-[#142D4E] font-medium">
            <GraduationCap className="h-4 w-4 text-[#2563EB]" />
            <span>Université Sidi Mohamed Ben Abdellah (USMBA) · Fès</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Accès sécurisé @usmba.ac.ma</span>
            </span>
            <Link to="/sujets-disponibles" className="hover:text-[#142D4E]">
              Sujets disponibles
            </Link>
            <Link to="/connexion" className="hover:text-[#142D4E]">
              Connexion
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
