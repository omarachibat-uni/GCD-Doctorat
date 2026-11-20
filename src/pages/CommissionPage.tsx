import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  CalendarPlus,
  Award,
  Download,
  ClipboardCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import type { Candidature, Entretien } from '../types';

export function CommissionPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [candidatures, setCandidatures] = useState<Candidature[]>([]);
  const [entretiens, setEntretiens] = useState<Entretien[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'dossiers' | 'entretiens'>('dossiers');

  // Preselection modal
  const [preselTarget, setPreselTarget] = useState<{
    cand: Candidature;
    decision: 'ACCEPTEE' | 'REFUSEE';
  } | null>(null);
  const [preselSujetId, setPreselSujetId] = useState('');
  const [preselComment, setPreselComment] = useState('');

  // Schedule interview modal
  const [schedTarget, setSchedTarget] = useState<Candidature | null>(null);
  const [schedSujetId, setSchedSujetId] = useState('');
  const [dateEntretien, setDateEntretien] = useState('2026-11-25');
  const [heureDebut, setHeureDebut] = useState('10:00');
  const [mode, setMode] = useState<'PRESENTIEL' | 'VISIOCONFERENCE'>('PRESENTIEL');
  const [lieuOuLien, setLieuOuLien] = useState('Salle de réunion LIIAN — FSDM Fès');

  // Evaluation modal
  const [evalTarget, setEvalTarget] = useState<Entretien | null>(null);
  const [noteSur20, setNoteSur20] = useState('16');
  const [evalDecision, setEvalDecision] = useState<'ADMIS' | 'LISTE_ATTENTE' | 'REFUSE'>('ADMIS');
  const [evalComment, setEvalComment] = useState('');
  const [publierResultat, setPublierResultat] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [candRes, entRes] = await Promise.all([
        api.get<{ candidatures: Candidature[] }>('/candidatures'),
        api.get<{ entretiens: Entretien[] }>('/entretiens'),
      ]);
      setCandidatures(candRes.data.candidatures);
      setEntretiens(entRes.data.entretiens);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openPreselection = (cand: Candidature, decision: 'ACCEPTEE' | 'REFUSEE') => {
    setPreselTarget({ cand, decision });
    setPreselSujetId(cand.choixSujets[0]?.sujetId || '');
    setPreselComment('');
  };

  const handlePreselection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preselTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/candidatures/${preselTarget.cand.id}/preselection`, {
        sujetId: preselSujetId,
        decision: preselTarget.decision,
        commentaire: preselComment,
      });
      showToast('Décision de présélection enregistrée.', 'success');
      setPreselTarget(null);
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const openSchedule = (cand: Candidature) => {
    setSchedTarget(cand);
    setSchedSujetId(cand.choixSujets[0]?.sujetId || '');
  };

  const handleSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schedTarget) return;
    setSubmitting(true);
    try {
      await api.post('/entretiens', {
        candidatureId: schedTarget.id,
        sujetId: schedSujetId,
        dateEntretien,
        heureDebut,
        mode,
        lieuOuLien,
      });
      showToast('Entretien programmé et convocation envoyée au candidat.', 'success');
      setSchedTarget(null);
      setTab('entretiens');
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/entretiens/${evalTarget.id}/evaluation`, {
        noteSur20: Number(noteSur20),
        decision: evalDecision,
        commentaire: evalComment,
        publierResultat,
      });
      showToast('Évaluation enregistrée et procès-verbal mis à jour.', 'success');
      setEvalTarget(null);
      setEvalComment('');
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  const canManageCommission = user.roleCode === 'COMMISSION' || user.roleCode === 'ADMIN';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142D4E]">
            Commission — Présélection &amp; Entretiens
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Examinez les dossiers soumis, décidez des présélections, planifiez les entretiens et enregistrez les notes.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
          <button
            type="button"
            onClick={() => setTab('dossiers')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'dossiers' ? 'bg-white text-[#142D4E] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Dossiers &amp; Présélection ({candidatures.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('entretiens')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === 'entretiens' ? 'bg-white text-[#142D4E] shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Entretiens &amp; Évaluations ({entretiens.length})
          </button>
        </div>
      </div>

      {loading ? (
        <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : tab === 'dossiers' ? (
        candidatures.length === 0 ? (
          <EmptyState
            icon={ClipboardCheck}
            title="Aucun dossier à examiner"
            description="Les candidatures soumises par les candidats apparaîtront ici."
          />
        ) : (
          <div className="space-y-4">
            {candidatures.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#142D4E] tabular-nums">
                      {c.reference}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{c.email}</span>
                    <span aria-hidden="true">·</span>
                    <span>{c.diplome}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#142D4E]">
                    {c.prenom} {c.nom}
                  </h2>
                  <p className="text-xs text-slate-600">
                    Sujets demandés :{' '}
                    {c.choixSujets.map((ch) => `${ch.sujetReference} (${ch.sujetTitre})`).join(' · ')}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    {c.documents.map((d) => (
                      <a
                        key={d.id}
                        href={`/api/documents/${d.id}/download`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{d.typeDocument}</span>
                      </a>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 shrink-0">
                  <StatusBadge status={c.statut} />
                  {canManageCommission && (
                    <div className="flex flex-wrap items-center gap-2">
                      {['SOUMISE', 'EN_COURS_EXAMEN'].includes(c.statut) && (
                        <>
                          <button
                            type="button"
                            onClick={() => openPreselection(c, 'ACCEPTEE')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Présélectionner</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openPreselection(c, 'REFUSEE')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Refuser</span>
                          </button>
                        </>
                      )}

                      {c.statut === 'PRESELECTIONNEE' && (
                        <button
                          type="button"
                          onClick={() => openSchedule(c)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                        >
                          <CalendarPlus className="w-3.5 h-3.5" />
                          <span>Planifier entretien</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : entretiens.length === 0 ? (
        <EmptyState
          icon={CalendarPlus}
          title="Aucun entretien programmé"
          description="Présélectionnez un candidat pour planifier son entretien devant le jury."
        />
      ) : (
        <div className="space-y-4">
          {entretiens.map((ent) => (
            <div
              key={ent.id}
              className="rounded-xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-[#142D4E] tabular-nums">
                    {ent.dateEntretien} · {ent.heureDebut}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{ent.mode === 'PRESENTIEL' ? 'Présentiel' : 'Visioconférence'}</span>
                  <span aria-hidden="true">·</span>
                  <span>{ent.sujetReference}</span>
                </div>
                <h2 className="font-display text-lg font-semibold text-[#142D4E]">
                  {ent.candidatNom} ({ent.candidatureReference})
                </h2>
                <p className="text-sm text-slate-700">{ent.sujetTitre}</p>
                <p className="text-xs text-slate-500">Lieu / Lien : {ent.lieuOuLien}</p>

                {ent.evaluations.length > 0 && (
                  <div className="pt-2 space-y-1">
                    {ent.evaluations.map((ev) => (
                      <p key={ev.id} className="text-xs text-slate-700">
                        Note :{' '}
                        <strong className="font-mono tabular-nums text-[#142D4E]">
                          {ev.noteSur20} / 20
                        </strong>{' '}
                        · Décision : <strong>{ev.decision}</strong> · {ev.commentaire}
                      </p>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 shrink-0">
                <StatusBadge status={ent.statut} />
                {(canManageCommission || user.roleCode === 'DIRECTEUR_THESE') && (
                  <button
                    type="button"
                    onClick={() => {
                      setEvalTarget(ent);
                      setNoteSur20(String(ent.evaluations[0]?.noteSur20 ?? '16'));
                      setEvalDecision(ent.evaluations[0]?.decision ?? 'ADMIS');
                      setEvalComment(ent.evaluations[0]?.commentaire ?? '');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                  >
                    <Award className="w-3.5 h-3.5" />
                    <span>{ent.evaluations.length > 0 ? 'Modifier évaluation' : 'Évaluer / Noter'}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modale Présélection */}
      <Modal
        open={Boolean(preselTarget)}
        onClose={() => setPreselTarget(null)}
        title={
          preselTarget?.decision === 'ACCEPTEE'
            ? 'Accepter la présélection'
            : 'Refuser la présélection'
        }
        subtitle={
          preselTarget ? `${preselTarget.cand.prenom} ${preselTarget.cand.nom} (${preselTarget.cand.reference})` : undefined
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handlePreselection} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sujet concerné *
            </label>
            <select
              required
              value={preselSujetId}
              onChange={(e) => setPreselSujetId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              {preselTarget?.cand.choixSujets.map((ch) => (
                <option key={ch.sujetId} value={ch.sujetId}>
                  #{ch.ordrePriorite} · {ch.sujetReference} — {ch.sujetTitre}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Commentaire de la commission
            </label>
            <textarea
              rows={3}
              value={preselComment}
              onChange={(e) => setPreselComment(e.target.value)}
              placeholder="Motivation académique..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setPreselTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
                preselTarget?.decision === 'ACCEPTEE' ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
              }`}
            >
              Confirmer
            </button>
          </div>
        </form>
      </Modal>

      {/* Modale Planification entretien */}
      <Modal
        open={Boolean(schedTarget)}
        onClose={() => setSchedTarget(null)}
        title="Planifier un entretien"
        subtitle={schedTarget ? `${schedTarget.prenom} ${schedTarget.nom}` : undefined}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSchedule} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sujet *</label>
            <select
              required
              value={schedSujetId}
              onChange={(e) => setSchedSujetId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              {schedTarget?.choixSujets.map((ch) => (
                <option key={ch.sujetId} value={ch.sujetId}>
                  {ch.sujetReference} — {ch.sujetTitre}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={dateEntretien}
                onChange={(e) => setDateEntretien(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Heure *</label>
              <input
                type="time"
                required
                value={heureDebut}
                onChange={(e) => setHeureDebut(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Modalité *</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as 'PRESENTIEL' | 'VISIOCONFERENCE')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              <option value="PRESENTIEL">Présentiel</option>
              <option value="VISIOCONFERENCE">Visioconférence</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lieu ou lien de visioconférence *
            </label>
            <input
              type="text"
              required
              value={lieuOuLien}
              onChange={(e) => setLieuOuLien(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setSchedTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white"
            >
              Envoyer la convocation
            </button>
          </div>
        </form>
      </Modal>

      {/* Modale Évaluation sur 20 */}
      <Modal
        open={Boolean(evalTarget)}
        onClose={() => setEvalTarget(null)}
        title="Enregistrer l'évaluation d'entretien"
        subtitle={evalTarget ? `${evalTarget.candidatNom} · ${evalTarget.sujetReference}` : undefined}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleEvaluation} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Note sur 20 (0 à 20) *
              </label>
              <input
                type="number"
                step="0.25"
                min="0"
                max="20"
                required
                value={noteSur20}
                onChange={(e) => setNoteSur20(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Décision *</label>
              <select
                value={evalDecision}
                onChange={(e) => setEvalDecision(e.target.value as 'ADMIS' | 'LISTE_ATTENTE' | 'REFUSE')}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
              >
                <option value="ADMIS">Admis</option>
                <option value="LISTE_ATTENTE">Liste d&apos;attente</option>
                <option value="REFUSE">Refusé</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Commentaire du jury *
            </label>
            <textarea
              required
              minLength={5}
              rows={3}
              value={evalComment}
              onChange={(e) => setEvalComment(e.target.value)}
              placeholder="Appréciation scientifique, maîtrise du sujet et motivation..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={publierResultat}
              onChange={(e) => setPublierResultat(e.target.checked)}
              className="rounded border-slate-300 text-[#2563EB]"
            />
            <span>Publier immédiatement le résultat au candidat</span>
          </label>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setEvalTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-medium text-white"
            >
              Enregistrer la note
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
