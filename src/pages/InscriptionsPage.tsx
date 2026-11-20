import React, { useCallback, useEffect, useState } from 'react';
import {
  GraduationCap,
  CheckCircle2,
  ShieldCheck,
  XCircle,
  Download,
  FileCheck2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { ValidationHistory } from '../components/Timeline';
import type { Inscription } from '../types';

export function InscriptionsPage() {
  const { user, refreshMe } = useAuth();
  const { showToast } = useToast();

  const [inscriptions, setInscriptions] = useState<Inscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionTarget, setActionTarget] = useState<{
    insc: Inscription;
    decision: 'VERIFIER_DOCUMENTS' | 'CONFIRMER' | 'REFUSER';
  } | null>(null);
  const [commentaireAdmin, setCommentaireAdmin] = useState('');
  const [cneOuCodeApogee, setCneOuCodeApogee] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<{ inscriptions: Inscription[] }>('/inscriptions');
      setInscriptions(data.inscriptions);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/inscriptions/${actionTarget.insc.id}/valider`, {
        decision: actionTarget.decision,
        commentaireAdmin,
        cneOuCodeApogee: cneOuCodeApogee || undefined,
      });
      showToast('Décision d\'inscription administrative enregistrée.', 'success');
      setActionTarget(null);
      setCommentaireAdmin('');
      setCneOuCodeApogee('');
      await Promise.all([loadData(), refreshMe()]);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  const canValidate = user.roleCode === 'ADMIN' || user.roleCode === 'DIRECTEUR_CED';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#142D4E]">
          Inscriptions administratives
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {user.roleCode === 'CANDIDAT'
            ? 'Consultez les instructions d\'inscription administrative et l\'état de confirmation de votre dossier.'
            : 'Vérifiez les pièces justificatives et confirmez l\'inscription administrative des candidats admis.'}
        </p>
      </div>

      {/* Instructions pour les candidats admis */}
      {user.roleCode === 'CANDIDAT' && (
        <div className="rounded-xl border border-blue-200 bg-[#EFF6FF] p-5 text-sm text-[#142D4E]">
          <p className="font-display font-semibold mb-1.5">
            Procédure d&apos;inscription administrative à l&apos;USMBA
          </p>
          <p className="text-slate-700 leading-relaxed">
            Une fois admis(e) par la commission, votre dossier est transmis au service de la
            scolarité doctorale. Présentez les originaux de vos diplômes, relevés de notes, CNIE
            et la charte de thèse signée pour confirmation définitive et activation de votre espace
            doctorant.
          </p>
        </div>
      )}

      {loading ? (
        <div className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : inscriptions.length === 0 ? (
        <EmptyState
          icon={GraduationCap}
          title="Aucun dossier d'inscription"
          description="Les dossiers d'inscription sont créés automatiquement lorsqu'un candidat obtient la décision « Admis » à l'issue de l'entretien."
        />
      ) : (
        <div className="space-y-4">
          {inscriptions.map((insc) => (
            <div key={insc.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#142D4E] tabular-nums">
                      {insc.reference}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{insc.anneeUniversitaire}</span>
                    <span aria-hidden="true">·</span>
                    <span>{insc.laboratoireCode}</span>
                    <span aria-hidden="true">·</span>
                    <span>{insc.cedNom}</span>
                  </div>
                  <h2 className="font-display text-lg font-semibold text-[#142D4E]">
                    {insc.candidatNom} — {insc.sujetTitre}
                  </h2>
                  <p className="text-xs text-slate-600">
                    Directeur de thèse : {insc.directeurNom} · Sujet {insc.sujetReference}
                  </p>
                  {insc.commentaireAdmin && (
                    <p className="text-xs text-slate-600 pt-1">
                      Note administrative : {insc.commentaireAdmin}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 shrink-0">
                  <StatusBadge status={insc.statut} />
                  {canValidate && insc.statut !== 'CONFIRMEE' && insc.statut !== 'REFUSEE' && (
                    <div className="flex flex-wrap items-center gap-2">
                      {!insc.dossierVerifie && (
                        <button
                          type="button"
                          onClick={() =>
                            setActionTarget({ insc, decision: 'VERIFIER_DOCUMENTS' })
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <FileCheck2 className="w-3.5 h-3.5 text-[#2563EB]" />
                          <span>Vérifier pièces</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActionTarget({ insc, decision: 'CONFIRMER' })}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Confirmer l&apos;inscription</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionTarget({ insc, decision: 'REFUSER' })}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Refuser</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Pièces du dossier */}
              {insc.documents.length > 0 && (
                <div className="border-t border-slate-100 pt-3 flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-slate-500">Pièces jointes :</span>
                  {insc.documents.map((d) => (
                    <a
                      key={d.id}
                      href={`/api/documents/${d.id}/download`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {d.typeDocument} ({d.verifie ? 'Vérifié' : 'À vérifier'})
                      </span>
                    </a>
                  ))}
                </div>
              )}

              {insc.validations.length > 0 && (
                <div className="border-t border-slate-100 pt-3">
                  <ValidationHistory validations={insc.validations} />
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(actionTarget)}
        onClose={() => setActionTarget(null)}
        title={
          actionTarget?.decision === 'CONFIRMER'
            ? 'Confirmer l\'inscription administrative'
            : actionTarget?.decision === 'VERIFIER_DOCUMENTS'
              ? 'Marquer les pièces comme vérifiées'
              : 'Refuser le dossier d\'inscription'
        }
        subtitle={actionTarget ? `${actionTarget.insc.candidatNom} · ${actionTarget.insc.reference}` : undefined}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleValidate} className="space-y-4">
          {actionTarget?.decision === 'CONFIRMER' && (
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Code Apogée / CNE Doctorant (généré automatiquement si vide)
              </label>
              <input
                type="text"
                value={cneOuCodeApogee}
                onChange={(e) => setCneOuCodeApogee(e.target.value)}
                placeholder="Ex. : USMBA-DOC-260101"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Commentaire administratif
            </label>
            <textarea
              rows={3}
              value={commentaireAdmin}
              onChange={(e) => setCommentaireAdmin(e.target.value)}
              placeholder="Observations sur la conformité du dossier..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setActionTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-medium text-white ${
                actionTarget?.decision === 'REFUSER'
                  ? 'bg-[#DC2626]'
                  : actionTarget?.decision === 'CONFIRMER'
                    ? 'bg-[#16A34A]'
                    : 'bg-[#2563EB]'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{submitting ? 'Traitement...' : 'Valider'}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
