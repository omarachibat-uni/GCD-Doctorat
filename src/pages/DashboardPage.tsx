import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  BookOpen,
  FileText,
  CalendarCheck,
  Users,
  GraduationCap,
  RefreshCw,
  ArrowRight,
  Bell,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { ROLE_LABELS, type NotificationItem } from '../types';

interface DashboardResponse {
  roleCode: string;
  kpis: Record<string, any>;
  sujetsParStatut?: Array<{ statut: string; count: number }>;
  candidaturesParStatut?: Array<{ statut: string; count: number }>;
  parLaboratoire?: Array<{ code: string; sujets: number; doctorants: number }>;
  myCandidatures?: Array<{ id: string; reference: string; statut: string; updatedAt: string }>;
  myEntretiens?: Array<{ id: string; dateEntretien: string; heureDebut: string; lieuOuLien: string; mode: string }>;
  myNotifications?: NotificationItem[];
  recentAudits?: Array<{
    id: string;
    acteurEmail: string;
    action: string;
    details: string | null;
    createdAt: string;
  }>;
}

function KpiCard({
  label,
  value,
  sub,
}: {
  label: string;
  value: string | number;
  sub?: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-2 font-display text-2xl font-bold text-[#142D4E] tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export function DashboardPage() {
  const { user, doctorant } = useAuth();
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<DashboardResponse>('/stats/dashboard')
      .then((res) => setData(res.data))
      .finally(() => setLoading(false));
  }, []);

  if (!user) return null;

  if (loading || !data) {
    return (
      <div className="space-y-6">
        <div className="h-24 rounded-xl bg-white border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* Bannière d'accueil sobre */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#2563EB]">
            {user.estDoctorant && user.roleCode === 'CANDIDAT'
              ? `Espace Doctorant · Code Apogée ${doctorant?.cneOuCodeApogee || ''}`
              : ROLE_LABELS[user.roleCode]}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-[#142D4E]">
            Bonjour, {user.prenom} {user.nom}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Synthèse en temps réel de votre activité sur la plateforme GCD — USMBA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user.roleCode === 'CANDIDAT' && !user.estDoctorant && (
            <Link
              to="/candidatures"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <FileText className="w-4 h-4" />
              <span>Gérer ma candidature</span>
            </Link>
          )}
          {user.roleCode === 'CANDIDAT' && user.estDoctorant && (
            <Link
              to="/reinscriptions"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Ma réinscription annuelle</span>
            </Link>
          )}
          {user.roleCode === 'DIRECTEUR_THESE' && (
            <Link
              to="/sujets"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>Proposer un sujet</span>
            </Link>
          )}
          {user.roleCode === 'COMMISSION' && (
            <Link
              to="/commission"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>Examiner les dossiers</span>
            </Link>
          )}
          {(user.roleCode === 'DIRECTEUR_LABO' || user.roleCode === 'DIRECTEUR_CED') && (
            <Link
              to="/sujets"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>Valider les sujets</span>
            </Link>
          )}
          {user.roleCode === 'ADMIN' && (
            <Link
              to="/inscriptions"
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <GraduationCap className="w-4 h-4" />
              <span>Valider les inscriptions</span>
            </Link>
          )}
        </div>
      </div>

      {/* Cartes KPI selon le rôle */}
      {user.roleCode === 'CANDIDAT' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard label="Mes candidatures" value={kpis.mesCandidatures} sub="Campagne active" />
          <KpiCard
            label="Sujets sélectionnés"
            value={`${kpis.sujetsSelectionnes} / 3`}
            sub="Limite par campagne"
          />
          <KpiCard label="Documents déposés" value={kpis.documentsDeposes} sub="Pièces sécurisées" />
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-medium text-slate-500">État du dossier</p>
            <div className="mt-2.5">
              {kpis.statutDossier === 'AUCUNE' ? (
                <span className="text-sm font-semibold text-slate-700">Non démarré</span>
              ) : (
                <StatusBadge status={kpis.statutDossier} />
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              {kpis.estDoctorant ? `Doctorant · ${kpis.anneeDoctorale}e année` : 'Candidat'}
            </p>
          </div>
          <KpiCard
            label="Entretiens à venir"
            value={kpis.prochainsEntretiens}
            sub={`${kpis.sujetsPublies} sujets publiés`}
          />
        </div>
      )}

      {user.roleCode === 'DIRECTEUR_THESE' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard label="Sujets proposés" value={kpis.sujetsProposes} />
          <KpiCard label="Sujets validés / publiés" value={kpis.sujetsValides} />
          <KpiCard label="Candidatures associées" value={kpis.candidaturesAssociees} />
          <KpiCard label="Doctorants encadrés" value={kpis.doctorantsEncadres} />
          <KpiCard label="Réinscriptions à examiner" value={kpis.reinscriptionsAExaminer} />
        </div>
      )}

      {user.roleCode === 'COMMISSION' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard label="Dossiers reçus" value={kpis.dossiersRecus} />
          <KpiCard label="Dossiers à examiner" value={kpis.dossiersAExaminer} />
          <KpiCard label="Candidats présélectionnés" value={kpis.candidatsPreselectionnes} />
          <KpiCard label="Entretiens programmés" value={kpis.entretiensProgrammes} />
          <KpiCard label="Résultats à publier" value={kpis.resultatsAPublier} />
        </div>
      )}

      {user.roleCode === 'DIRECTEUR_LABO' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <KpiCard label="Sujets en attente" value={kpis.sujetsEnAttente} sub="Validation laboratoire" />
          <KpiCard label="Sujets validés" value={kpis.sujetsValides} />
          <KpiCard label="Doctorants du laboratoire" value={kpis.doctorantsLabo} />
          <KpiCard label="Réinscriptions en attente" value={kpis.reinscriptionsEnAttente} />
        </div>
      )}

      {user.roleCode === 'DIRECTEUR_CED' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <KpiCard label="Sujets à valider (CED)" value={kpis.sujetsAValider} />
          <KpiCard label="Total sujets proposés" value={kpis.sujetsProposes} />
          <KpiCard label="Réinscriptions à valider" value={kpis.reinscriptionsAValider} />
          <KpiCard label="Doctorants inscrits" value={kpis.doctorantsInscrits} />
          <KpiCard label="Campagnes ouvertes" value={kpis.campagnesActives} />
        </div>
      )}

      {user.roleCode === 'ADMIN' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <KpiCard label="Utilisateurs" value={kpis.totalUtilisateurs} />
          <KpiCard label="Candidats" value={kpis.totalCandidats} />
          <KpiCard label="Sujets de thèse" value={kpis.totalSujets} />
          <KpiCard label="Candidatures" value={kpis.totalCandidatures} />
          <KpiCard label="Inscriptions" value={kpis.totalInscriptions} sub={`${kpis.inscriptionsEnAttente} en attente`} />
          <KpiCard label="Réinscriptions" value={kpis.totalReinscriptions} />
        </div>
      )}

      {/* Graphiques statistiques dynamiques (pour les rôles superviseurs/commission/admin) */}
      {user.roleCode !== 'CANDIDAT' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {data.sujetsParStatut && (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#142D4E]">
                    Répartition des sujets de thèse
                  </h2>
                  <p className="text-xs text-slate-500">Données issues de la base active</p>
                </div>
                <Link to="/sujets" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-1">
                  <span>Voir tout</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.sujetsParStatut} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="statut" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: '#E2E8F0',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" name="Nombre de sujets" fill="#2563EB" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {data.candidaturesParStatut ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#142D4E]">
                    Avancement des candidatures
                  </h2>
                  <p className="text-xs text-slate-500">Suivi du processus de sélection</p>
                </div>
                <Link to="/candidatures" className="text-xs font-medium text-[#2563EB] hover:underline flex items-center gap-1">
                  <span>Dossiers</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.candidaturesParStatut} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="statut" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: 8,
                        borderColor: '#E2E8F0',
                        fontSize: 12,
                      }}
                    />
                    <Bar dataKey="count" name="Candidatures" fill="#142D4E" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : data.parLaboratoire ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display text-base font-semibold text-[#142D4E]">
                    Activité par laboratoire
                  </h2>
                  <p className="text-xs text-slate-500">Sujets et doctorants rattachés</p>
                </div>
              </div>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.parLaboratoire} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="code" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ borderRadius: 8, borderColor: '#E2E8F0', fontSize: 12 }} />
                    <Bar dataKey="sujets" name="Sujets" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="doctorants" name="Doctorants" fill="#16A34A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : null}
        </div>
      )}

      {/* Notifications récentes & Activités / Convocations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#2563EB]" />
              <h2 className="font-display text-base font-semibold text-[#142D4E]">
                Notifications récentes
              </h2>
            </div>
            <Link to="/notifications" className="text-xs font-medium text-[#2563EB] hover:underline">
              Centre de notifications
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data.myNotifications || data.myNotifications.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">Aucune notification récente.</p>
            ) : (
              data.myNotifications.map((n) => (
                <Link
                  key={n.id}
                  to={n.lien || '/notifications'}
                  className="block px-6 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-sm font-medium ${!n.lue ? 'text-[#142D4E] font-semibold' : 'text-slate-700'}`}>
                      {n.titre}
                    </span>
                    <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                      {new Date(n.createdAt).toLocaleDateString('fr-FR')}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">{n.message}</p>
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Panneau droit contextuel : Entretiens pour Candidat ou Journal d'audit pour Admin/CED ou Accès rapides */}
        {user.roleCode === 'CANDIDAT' ? (
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <CalendarCheck className="w-4 h-4 text-[#2563EB]" />
                <h2 className="font-display text-base font-semibold text-[#142D4E]">
                  Convocations & Étapes suivantes
                </h2>
              </div>
              <Link to="/entretiens" className="text-xs font-medium text-[#2563EB] hover:underline">
                Voir tout
              </Link>
            </div>
            <div className="p-6 space-y-4">
              {data.myEntretiens && data.myEntretiens.length > 0 ? (
                data.myEntretiens.map((ent) => (
                  <div key={ent.id} className="rounded-lg border border-slate-200 p-4">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono tabular-nums font-semibold text-[#142D4E]">
                        {ent.dateEntretien} · {ent.heureDebut}
                      </span>
                      <span>{ent.mode}</span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-slate-800">{ent.lieuOuLien}</p>
                  </div>
                ))
              ) : (
                <div className="text-sm text-slate-600 space-y-3">
                  <p>Aucune convocation programmée pour le moment.</p>
                  <div className="flex flex-wrap gap-3">
                    <Link
                      to="/sujets"
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Consulter les sujets publiés →
                    </Link>
                    <Link
                      to="/candidatures"
                      className="text-xs font-semibold text-[#2563EB] hover:underline"
                    >
                      Suivre ma candidature →
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#2563EB]" />
                <h2 className="font-display text-base font-semibold text-[#142D4E]">
                  {data.recentAudits ? 'Activités récentes du système' : 'Accès rapides'}
                </h2>
              </div>
              {user.roleCode === 'ADMIN' && (
                <Link to="/administration" className="text-xs font-medium text-[#2563EB] hover:underline">
                  Journal complet
                </Link>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {data.recentAudits ? (
                data.recentAudits.slice(0, 5).map((aud) => (
                  <div key={aud.id} className="px-6 py-3.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#142D4E]">{aud.action}</span>
                      <span className="font-mono tabular-nums">
                        {new Date(aud.createdAt).toLocaleString('fr-FR')}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {aud.details} · {aud.acteurEmail}
                    </p>
                  </div>
                ))
              ) : (
                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Link
                    to="/sujets"
                    className="rounded-lg border border-slate-200 p-3.5 hover:border-[#2563EB] transition-colors"
                  >
                    <p className="text-sm font-semibold text-[#142D4E]">Sujets de thèse</p>
                    <p className="text-xs text-slate-500 mt-0.5">Consulter ou valider les propositions</p>
                  </Link>
                  <Link
                    to="/candidatures"
                    className="rounded-lg border border-slate-200 p-3.5 hover:border-[#2563EB] transition-colors"
                  >
                    <p className="text-sm font-semibold text-[#142D4E]">Candidatures</p>
                    <p className="text-xs text-slate-500 mt-0.5">Examiner les dossiers soumis</p>
                  </Link>
                  <Link
                    to="/reinscriptions"
                    className="rounded-lg border border-slate-200 p-3.5 hover:border-[#2563EB] transition-colors"
                  >
                    <p className="text-sm font-semibold text-[#142D4E]">Réinscriptions</p>
                    <p className="text-xs text-slate-500 mt-0.5">Suivre les doctorants et rapports</p>
                  </Link>
                  <Link
                    to="/profil"
                    className="rounded-lg border border-slate-200 p-3.5 hover:border-[#2563EB] transition-colors"
                  >
                    <p className="text-sm font-semibold text-[#142D4E]">Mon profil</p>
                    <p className="text-xs text-slate-500 mt-0.5">Mettre à jour mes coordonnées</p>
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
