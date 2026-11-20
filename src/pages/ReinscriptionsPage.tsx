import React, { useCallback, useEffect, useState } from 'react';
import {
  RefreshCw,
  Plus,
  Upload,
  CheckCircle2,
  XCircle,
  Download,
  GraduationCap,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { ValidationHistory, WorkflowStepper } from '../components/Timeline';
import type { DoctorantProfile, Reinscription } from '../types';

export function ReinscriptionsPage() {
  const { user, doctorant, refreshMe } = useAuth();
  const { showToast } = useToast();

  const [reinscriptions, setReinscriptions] = useState<Reinscription[]>([]);
  const [doctorants, setDoctorants] = useState<DoctorantProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [anneeUniversitaire, setAnneeUniversitaire] = useState('2026-2027');
  const [anneeDoctoraleVisee, setAnneeDoctoraleVisee] = useState(2);
  const [resumeTravaux, setResumeTravaux] = useState('');
  const [publications, setPublications] = useState('');
  const [titreRapport, setTitreRapport] = useState('');
  const [avancementPourcent, setAvancementPourcent] = useState(40);
  const [difficultes, setDifficultes] = useState('');
  const [perspectives, setPerspectives] = useState('');
  const [uploadedDocId, setUploadedDocId] = useState<string | null>(null);
  const [uploadedDocName, setUploadedDocName] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [validationTarget, setValidationTarget] = useState<{
    reins: Reinscription;
    decision: 'VALIDER' | 'REFUSER';
  } | null>(null);
  const [valComment, setValComment] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{
        reinscriptions: Reinscription[];
        doctorants: DoctorantProfile[];
      }>('/reinscriptions');
      setReinscriptions(data.reinscriptions);
      setDoctorants(data.doctorants);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (doctorant) {
      setAnneeDoctoraleVisee(doctorant.anneeDoctorale + 1);
    }
  }, [doctorant]);

  const handleUploadRapport = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('fichier', file);
      fd.append('typeDocument', 'RAPPORT_ACTIVITE');
      const { data } = await api.post<{ document: { id: string; nomOriginal: string } }>(
        '/documents',
        fd
      );
      setUploadedDocId(data.document.id);
      setUploadedDocName(data.document.nomOriginal);
      showToast('Rapport d\'activité PDF téléversé.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleCreateReinscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/reinscriptions', {
        anneeUniversitaire,
        anneeDoctoraleVisee: Number(anneeDoctoraleVisee),
        resumeTravaux,
        publications,
        titreRapport,
        avancementPourcent: Number(avancementPourcent),
        difficultes,
        perspectives,
        documentId: uploadedDocId,
      });
      showToast('Demande de réinscription soumise au directeur de thèse.', 'success');
      setFormOpen(false);
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validationTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/reinscriptions/${validationTarget.reins.id}/validation`, {
        decision: validationTarget.decision,
        commentaire: valComment,
      });
      showToast('Avis / validation enregistré avec succès.', 'success');
      setValidationTarget(null);
      setValComment('');
      await Promise.all([loadData(), refreshMe()]);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const getReinscriptionSteps = (statut: string) => [
    { key: 'soumise', label: 'Soumission doctorant', done: true },
    {
      key: 'dir',
      label: 'Avis Directeur de thèse',
      done: ['AVIS_DIRECTEUR_FAVORABLE', 'VALIDE_LABO', 'REFUSE_LABO', 'VALIDE_CED', 'REFUSE_CED'].includes(statut),
      active: statut === 'SOUMISE',
      failed: statut === 'AVIS_DIRECTEUR_DEFAVORABLE',
    },
    {
      key: 'labo',
      label: 'Validation Laboratoire',
      done: ['VALIDE_LABO', 'VALIDE_CED', 'REFUSE_CED'].includes(statut),
      active: statut === 'AVIS_DIRECTEUR_FAVORABLE',
      failed: statut === 'REFUSE_LABO',
    },
    {
      key: 'ced',
      label: 'Confirmation CED',
      done: statut === 'VALIDE_CED',
      active: statut === 'VALIDE_LABO',
      failed: statut === 'REFUSE_CED',
    },
  ];

  if (!user) return null;

  const isDoctorant = user.roleCode === 'CANDIDAT' && user.estDoctorant;
  const isCandidateOnly = user.roleCode === 'CANDIDAT' && !user.estDoctorant;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142D4E]">
            Réinscriptions annuelles &amp; Suivi doctoral
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isDoctorant
              ? 'Déposez votre rapport annuel d\'activités et suivez les validations successives.'
              : 'Examinez les rapports d\'avancement et validez les demandes de réinscription.'}
          </p>
        </div>

        {isDoctorant && (
          <button
            type="button"
            onClick={() => setFormOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvelle demande de réinscription</span>
          </button>
        )}
      </div>

      {isCandidateOnly ? (
        <EmptyState
          icon={GraduationCap}
          title="Espace réservé aux doctorants inscrits"
          description="Votre espace doctorant et le module de réinscription annuelle seront activés dès la confirmation de votre première inscription administrative."
        />
      ) : (
        <>
          {/* Liste des doctorants actifs dans le périmètre */}
          {doctorants.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
              <div className="border-b border-slate-100 px-6 py-3.5">
                <h2 className="font-display text-sm font-semibold text-[#142D4E]">
                  {isDoctorant ? 'Mon dossier doctoral' : `Doctorants rattachés (${doctorants.length})`}
                </h2>
              </div>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Code Apogée</th>
                    <th className="py-2.5 px-4">Doctorant</th>
                    <th className="py-2.5 px-4">Sujet de thèse</th>
                    <th className="py-2.5 px-4">Directeur / Labo</th>
                    <th className="py-2.5 px-4 text-right">Année actuelle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {doctorants.map((d) => (
                    <tr key={d.id}>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-[#142D4E] tabular-nums">
                        {d.cneOuCodeApogee}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {d.nomComplet || `${user.prenom} ${user.nom}`}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{d.sujetTitre}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">
                        {d.directeurNom} · {d.laboratoireCode}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-[#2563EB] tabular-nums">
                        {d.anneeDoctorale}e année
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Demandes de réinscription */}
          {loading ? (
            <div className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ) : reinscriptions.length === 0 ? (
            <EmptyState
              icon={RefreshCw}
              title="Aucune demande de réinscription"
              description="Les demandes de réinscription annuelle et rapports d'activités apparaîtront ici."
            />
          ) : (
            <div className="space-y-4">
              {reinscriptions.map((r) => {
                const canDirValidate =
                  user.roleCode === 'DIRECTEUR_THESE' && r.statut === 'SOUMISE';
                const canLaboValidate =
                  user.roleCode === 'DIRECTEUR_LABO' && r.statut === 'AVIS_DIRECTEUR_FAVORABLE';
                const canCedValidate =
                  (user.roleCode === 'DIRECTEUR_CED' || user.roleCode === 'ADMIN') &&
                  r.statut === 'VALIDE_LABO';
                const canAct = canDirValidate || canLaboValidate || canCedValidate;

                return (
                  <div
                    key={r.id}
                    className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-[#142D4E] tabular-nums">
                            {r.reference}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>Année {r.anneeUniversitaire}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#2563EB]">
                            Passage en {r.anneeDoctoraleVisee}e année
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{r.laboratoireCode}</span>
                        </div>
                        <h3 className="font-display text-lg font-semibold text-[#142D4E]">
                          {r.doctorantNom} — {r.sujetTitre}
                        </h3>
                        <p className="text-sm text-slate-700 leading-relaxed">{r.resumeTravaux}</p>
                        {r.publications && (
                          <p className="text-xs text-slate-500">
                            Publications : {r.publications}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 shrink-0">
                        <StatusBadge status={r.statut} />
                        {canAct && (
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setValidationTarget({ reins: r, decision: 'VALIDER' })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {canDirValidate
                                  ? 'Avis favorable'
                                  : canLaboValidate
                                    ? 'Valider (Labo)'
                                    : 'Confirmer (CED)'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setValidationTarget({ reins: r, decision: 'REFUSER' })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Refuser</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Rapport d'activité */}
                    {r.rapportActivite && (
                      <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#142D4E]">
                            {r.rapportActivite.titre}
                          </p>
                          <p className="text-xs text-slate-600 mt-0.5">
                            Avancement estimé :{' '}
                            <strong className="font-mono tabular-nums text-[#2563EB]">
                              {r.rapportActivite.avancementPourcent}%
                            </strong>
                            {r.rapportActivite.perspectives
                              ? ` · Perspectives : ${r.rapportActivite.perspectives}`
                              : ''}
                          </p>
                        </div>
                        {r.documents.length > 0 && (
                          <a
                            href={`/api/documents/${r.documents[0].id}/download`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-[#2563EB] hover:bg-slate-50 shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Télécharger le rapport PDF</span>
                          </a>
                        )}
                      </div>
                    )}

                    {/* Progression des validations */}
                    <div className="border-t border-slate-100 pt-4 space-y-3">
                      <p className="text-xs font-semibold text-[#142D4E]">
                        Circuit de validation annuelle
                      </p>
                      <WorkflowStepper steps={getReinscriptionSteps(r.statut)} />
                      {r.validations.length > 0 && (
                        <ValidationHistory validations={r.validations} />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Modale Demande de réinscription */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Demande de réinscription annuelle"
        subtitle="Complétez le bilan annuel de vos travaux et déposez votre rapport d'activités."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleCreateReinscription} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Année universitaire *
              </label>
              <input
                type="text"
                required
                value={anneeUniversitaire}
                onChange={(e) => setAnneeUniversitaire(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Année doctorale visée *
              </label>
              <input
                type="number"
                min={2}
                max={6}
                required
                value={anneeDoctoraleVisee}
                onChange={(e) => setAnneeDoctoraleVisee(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Titre du rapport d&apos;activité *
            </label>
            <input
              type="text"
              required
              minLength={5}
              value={titreRapport}
              onChange={(e) => setTitreRapport(e.target.value)}
              placeholder="Rapport annuel d'avancement — 2ème année..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Résumé des travaux réalisés *
            </label>
            <textarea
              required
              minLength={20}
              rows={3}
              value={resumeTravaux}
              onChange={(e) => setResumeTravaux(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Avancement global ({avancementPourcent}%)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={avancementPourcent}
                onChange={(e) => setAvancementPourcent(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Publications / Communications
              </label>
              <input
                type="text"
                value={publications}
                onChange={(e) => setPublications(e.target.value)}
                placeholder="Articles, conférences..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Difficultés rencontrées
              </label>
              <input
                type="text"
                value={difficultes}
                onChange={(e) => setDifficultes(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Perspectives de l&apos;année suivante
              </label>
              <input
                type="text"
                value={perspectives}
                onChange={(e) => setPerspectives(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-4 flex items-center justify-between gap-4">
            <div className="text-xs text-slate-600">
              {uploadedDocName ? (
                <span className="font-medium text-[#16A34A]">Fichier joint : {uploadedDocName}</span>
              ) : (
                <span>Joindre le rapport d&apos;activité signé (PDF)</span>
              )}
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 shrink-0">
              <Upload className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>{uploading ? 'Envoi...' : 'Choisir un PDF'}</span>
              <input
                type="file"
                accept=".pdf"
                className="hidden"
                onChange={(e) => handleUploadRapport(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white"
            >
              {submitting ? 'Soumission...' : 'Soumettre la demande'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modale Avis / Validation Réinscription */}
      <Modal
        open={Boolean(validationTarget)}
        onClose={() => setValidationTarget(null)}
        title={
          validationTarget?.decision === 'VALIDER'
            ? 'Valider la demande de réinscription'
            : 'Refuser la demande de réinscription'
        }
        subtitle={
          validationTarget
            ? `${validationTarget.reins.doctorantNom} · ${validationTarget.reins.reference}`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleValidate} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Avis motivé *
            </label>
            <textarea
              required
              minLength={3}
              rows={3}
              value={valComment}
              onChange={(e) => setValComment(e.target.value)}
              placeholder="Rédigez votre avis sur l'avancement des travaux..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setValidationTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white ${
                validationTarget?.decision === 'VALIDER' ? 'bg-[#16A34A]' : 'bg-[#DC2626]'
              }`}
            >
              Confirmer
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
