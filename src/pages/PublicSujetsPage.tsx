import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Filter,
  RotateCcw,
  Search,
  UserCheck,
} from 'lucide-react';
import { PublicNavbar } from '../components/PublicNavbar';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import type { PublicCatalogueResponse, PublicSujet } from '../types';

export function PublicSujetsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [catalogue, setCatalogue] = useState<PublicCatalogueResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categorieId, setCategorieId] = useState('TOUTES');
  const [laboratoireId, setLaboratoireId] = useState('TOUS');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchCatalogue = useCallback(
    async (params?: { search?: string; categorieId?: string; laboratoireId?: string }) => {
      setLoading(true);
      try {
        const { data } = await api.get<PublicCatalogueResponse>('/public/sujets', {
          params: {
            search: params?.search || undefined,
            categorieId: params?.categorieId && params.categorieId !== 'TOUTES' ? params.categorieId : undefined,
            laboratoireId:
              params?.laboratoireId && params.laboratoireId !== 'TOUS'
                ? params.laboratoireId
                : undefined,
          },
        });
        setCatalogue(data);
      } catch (err) {
        showToast(extractErrorMessage(err), 'error');
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCatalogue({ search, categorieId, laboratoireId });
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchCatalogue, search, categorieId, laboratoireId]);

  const handleResetFilters = () => {
    setSearch('');
    setCategorieId('TOUTES');
    setLaboratoireId('TOUS');
  };

  const handleApply = (sujet: PublicSujet) => {
    if (!user) {
      navigate(`/connexion?sujetId=${encodeURIComponent(sujet.id)}`);
      return;
    }

    if (user.roleCode === 'CANDIDAT') {
      navigate(`/candidatures?sujetId=${encodeURIComponent(sujet.id)}`);
      return;
    }

    showToast(
      `Vous êtes connecté avec le rôle ${user.roleCode}. Seul un compte Candidat peut déposer une candidature.`,
      'info'
    );
  };

  const sujets = catalogue?.sujets || [];
  const hasFilters = search.trim() !== '' || categorieId !== 'TOUTES' || laboratoireId !== 'TOUS';

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#1E293B]">
      <PublicNavbar />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
        {/* En-tête de page */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
              {catalogue?.campagneActive?.titre || 'Offre doctorale USMBA'}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#142D4E]">
              Sujets de thèse disponibles
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl">
              Consultez les sujets validés par les laboratoires et les Centres d&apos;Études
              Doctorales actuellement ouverts aux candidatures.
            </p>
          </div>

          <div className="text-left md:text-right shrink-0">
            <p className="font-mono text-xl font-bold text-[#142D4E] tabular-nums">
              {loading && !catalogue ? '—' : `${sujets.length} sujet(s)`}
            </p>
            <p className="text-xs text-slate-500">
              {catalogue?.campagneActive
                ? `Clôture le ${new Date(catalogue.campagneActive.dateCloture).toLocaleDateString('fr-FR')}`
                : 'Campagne ouverte'}
            </p>
          </div>
        </div>

        {/* Barre de recherche et filtres */}
        <section
          aria-label="Filtrer les sujets de thèse"
          className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 shadow-xs"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end">
            <div className="md:col-span-5">
              <label
                htmlFor="public-search"
                className="block text-xs font-semibold text-[#142D4E] mb-1.5"
              >
                Rechercher un sujet, un mot-clé ou un directeur
              </label>
              <div className="relative">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="public-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Ex. Apprentissage fédéré, IoT, hydrologie, El Idrissi..."
                  className="w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                />
              </div>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="filter-domaine"
                className="block text-xs font-semibold text-[#142D4E] mb-1.5"
              >
                Domaine de recherche
              </label>
              <div className="relative">
                <Filter className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="filter-domaine"
                  value={categorieId}
                  onChange={(e) => setCategorieId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2.5 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
                >
                  <option value="TOUTES">Tous les domaines</option>
                  {catalogue?.categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.nom}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="filter-labo"
                className="block text-xs font-semibold text-[#142D4E] mb-1.5"
              >
                Laboratoire
              </label>
              <select
                id="filter-labo"
                value={laboratoireId}
                onChange={(e) => setLaboratoireId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-[#1E293B] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
              >
                <option value="TOUS">Tous les laboratoires</option>
                {catalogue?.laboratoires.map((lab) => (
                  <option key={lab.id} value={lab.id}>
                    {lab.code} — {lab.nom}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-1 flex justify-end">
              <button
                type="button"
                onClick={handleResetFilters}
                disabled={!hasFilters}
                title="Réinitialiser les filtres"
                className="inline-flex h-[42px] w-full md:w-[42px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-[#142D4E] disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <RotateCcw className="h-4 w-4" />
                <span className="md:hidden">Réinitialiser</span>
              </button>
            </div>
          </div>
        </section>

        {/* Liste des sujets */}
        {loading && !catalogue ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((k) => (
              <div
                key={k}
                className="h-80 rounded-xl border border-slate-200 bg-white animate-pulse"
              />
            ))}
          </div>
        ) : sujets.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center space-y-3">
            <BookOpen className="h-10 w-10 text-slate-300 mx-auto" />
            <h2 className="font-display text-lg font-bold text-[#142D4E]">
              Aucun sujet ne correspond à vos critères
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Modifiez les mots-clés de recherche ou réinitialisez les filtres par domaine et
              laboratoire pour afficher l&apos;ensemble des sujets ouverts.
            </p>
            {hasFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-2 inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-[#142D4E] hover:bg-slate-50"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Afficher tous les sujets ouverts</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {sujets.map((sujet) => {
              const isExpanded = expandedId === sujet.id;
              return (
                <article
                  key={sujet.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-4">
                    {/* Référence + Statut sans pill */}
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <span className="font-mono text-xs font-semibold text-slate-500 tabular-nums">
                        {sujet.reference}
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                        <span>{sujet.statutCandidature}</span>
                      </span>
                    </div>

                    {/* Titre du sujet */}
                    <h2 className="font-display text-lg font-bold text-[#142D4E] leading-snug">
                      {sujet.titre}
                    </h2>

                    {/* Métadonnées structurées */}
                    <dl className="space-y-2 text-xs text-slate-600 bg-[#F8FAFC] rounded-lg border border-slate-200/80 p-3.5">
                      <div className="flex items-start gap-2">
                        <BookOpen className="h-3.5 w-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                        <div>
                          <dt className="sr-only">Domaine de recherche</dt>
                          <dd className="font-medium text-[#142D4E]">{sujet.categorieNom}</dd>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <Building2 className="h-3.5 w-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                        <div>
                          <dt className="sr-only">Laboratoire</dt>
                          <dd>
                            <span className="font-mono font-semibold text-[#142D4E]">
                              {sujet.laboratoireCode}
                            </span>{' '}
                            — {sujet.laboratoireNom}
                          </dd>
                        </div>
                      </div>
                      <div className="flex items-start gap-2">
                        <UserCheck className="h-3.5 w-3.5 text-[#2563EB] shrink-0 mt-0.5" />
                        <div>
                          <dt className="sr-only">Directeur de thèse</dt>
                          <dd>
                            Directeur :{' '}
                            <span className="font-medium text-[#142D4E]">{sujet.directeurNom}</span>
                          </dd>
                        </div>
                      </div>
                    </dl>

                    {/* Description courte */}
                    <div className="space-y-2">
                      <p
                        className={`text-sm text-slate-600 leading-relaxed ${
                          isExpanded ? '' : 'line-clamp-3'
                        }`}
                      >
                        {sujet.description}
                      </p>
                      {isExpanded && sujet.prerequis && (
                        <p className="text-xs text-slate-600 bg-[#EFF6FF]/70 border border-blue-100 rounded-lg p-3">
                          <strong className="text-[#142D4E]">Prérequis :</strong> {sujet.prerequis}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : sujet.id)}
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        {isExpanded ? 'Réduire la description' : 'Lire le détail et les prérequis'}
                      </button>
                    </div>
                  </div>

                  {/* Pied de carte : bouton Postuler */}
                  <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-500 truncate">{sujet.cedNom}</span>
                    <button
                      type="button"
                      onClick={() => handleApply(sujet)}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] transition-colors shrink-0"
                    >
                      <span>Postuler</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>Université Sidi Mohamed Ben Abdellah (USMBA) · Catalogue public doctoral</span>
          <Link to="/" className="font-medium text-[#2563EB] hover:underline">
            Retour à l&apos;accueil
          </Link>
        </div>
      </footer>
    </div>
  );
}
