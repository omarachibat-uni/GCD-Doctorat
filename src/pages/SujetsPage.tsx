import React, { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Search,
  Eye,
  CheckCircle2,
  XCircle,
  BookOpen,
  Edit3,
  Globe,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { ValidationHistory, WorkflowStepper } from '../components/Timeline';
import type { Referentiels, SujetThese } from '../types';

export function SujetsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [sujets, setSujets] = useState<SujetThese[]>([]);
  const [refs, setRefs] = useState<Referentiels | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statutFilter, setStatutFilter] = useState('TOUS');
  const [categorieFilter, setCategorieFilter] = useState('TOUTES');
  const [laboFilter, setLaboFilter] = useState('TOUS');

  const [selectedSujet, setSelectedSujet] = useState<SujetThese | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Proposal form state
  const [titre, setTitre] = useState('');
  const [description, setDescription] = useState('');
  const [motsCles, setMotsCles] = useState('');
  const [prerequis, setPrerequis] = useState('');
  const [categorieId, setCategorieId] = useState('');
  const [laboratoireId, setLaboratoireId] = useState('');
  const [campagneId, setCampagneId] = useState('');
  const [soumettreImmediatement, setSoumettreImmediatement] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Validation modal state
  const [validationTarget, setValidationTarget] = useState<{
    sujet: SujetThese;
    decision: 'VALIDER' | 'REFUSER' | 'PUBLIER';
  } | null>(null);
  const [validationComment, setValidationComment] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sujetsRes, refsRes] = await Promise.all([
        api.get<{ sujets: SujetThese[] }>('/sujets', {
          params: {
            search: search || undefined,
            statut: statutFilter !== 'TOUS' ? statutFilter : undefined,
            categorieId: categorieFilter !== 'TOUTES' ? categorieFilter : undefined,
            laboratoireId: laboFilter !== 'TOUS' ? laboFilter : undefined,
          },
        }),
        api.get<Referentiels>('/referentiels'),
      ]);
      setSujets(sujetsRes.data.sujets);
      setRefs(refsRes.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statutFilter, categorieFilter, laboFilter, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreateModal = () => {
    setEditingId(null);
    setTitre('');
    setDescription('');
    setMotsCles('');
    setPrerequis('');
    setCategorieId(refs?.categories[0]?.id || '');
    setLaboratoireId(user?.laboratoireId || refs?.laboratoires[0]?.id || '');
    setCampagneId(refs?.campagnes.find((c) => c.statut === 'OUVERTE')?.id || refs?.campagnes[0]?.id || '');
    setSoumettreImmediatement(true);
    setFormOpen(true);
  };

  const openEditModal = (s: SujetThese) => {
    setEditingId(s.id);
    setTitre(s.titre);
    setDescription(s.description);
    setMotsCles(s.motsCles);
    setPrerequis(s.prerequis || '');
    setCategorieId(s.categorieId);
    setLaboratoireId(s.laboratoireId);
    setCampagneId(s.campagneId);
    setSoumettreImmediatement(true);
    setFormOpen(true);
  };

  const handleSaveSujet = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        titre,
        description,
        motsCles,
        prerequis,
        categorieId,
        laboratoireId,
        campagneId,
        soumettreImmediatement,
      };
      if (editingId) {
        await api.patch(`/sujets/${editingId}`, payload);
        showToast('Sujet de thèse mis à jour.', 'success');
      } else {
        await api.post('/sujets', payload);
        showToast(
          soumettreImmediatement
            ? 'Sujet proposé et transmis au directeur de laboratoire.'
            : 'Brouillon de sujet enregistré.',
          'success'
        );
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleValidationConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validationTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/sujets/${validationTarget.sujet.id}/validation`, {
        decision: validationTarget.decision,
        commentaire: validationComment,
      });
      showToast('Décision de validation enregistrée avec succès.', 'success');
      setValidationTarget(null);
      setValidationComment('');
      setSelectedSujet(null);
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (!user) return null;

  const canPropose = user.roleCode === 'DIRECTEUR_THESE' || user.roleCode === 'ADMIN';

  const getSujetSteps = (s: SujetThese) => [
    { key: 'prop', label: 'Proposition', done: true },
    {
      key: 'labo',
      label: 'Validation Labo',
      done: ['VALIDE_LABO', 'VALIDE_CED', 'PUBLIE'].includes(s.statut),
      active: ['SOUMIS', 'EN_ATTENTE_VALIDATION'].includes(s.statut),
      failed: s.statut === 'REFUSE' && !s.validations.some((v) => v.etape === 'VALIDATION_CED'),
    },
    {
      key: 'ced',
      label: 'Confirmation CED',
      done: ['VALIDE_CED', 'PUBLIE'].includes(s.statut),
      active: s.statut === 'VALIDE_LABO',
      failed: s.statut === 'REFUSE' && s.validations.some((v) => v.etape === 'VALIDATION_CED'),
    },
    {
      key: 'pub',
      label: 'Publication',
      done: s.statut === 'PUBLIE',
      active: s.statut === 'VALIDE_CED',
    },
  ];

  return (
    <div className="space-y-6">
      {/* En-tête de page */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142D4E]">Sujets de thèse</h1>
          <p className="mt-1 text-sm text-slate-600">
            {user.roleCode === 'CANDIDAT'
              ? 'Consultez les sujets de recherche publiés par les laboratoires de l\'USMBA.'
              : 'Proposez, examinez et validez les sujets de thèse du cycle doctoral.'}
          </p>
        </div>
        {canPropose && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Proposer un sujet</span>
          </button>
        )}
      </div>

      {/* Barre de recherche et filtres */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher par titre, référence, mot-clé..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
          />
        </div>

        <select
          value={categorieFilter}
          onChange={(e) => setCategorieFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#2563EB] focus:outline-none"
        >
          <option value="TOUTES">Tous les domaines scientifiques</option>
          {refs?.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>

        <select
          value={laboFilter}
          onChange={(e) => setLaboFilter(e.target.value)}
          className="rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#2563EB] focus:outline-none"
        >
          <option value="TOUS">Tous les laboratoires</option>
          {refs?.laboratoires.map((l) => (
            <option key={l.id} value={l.id}>
              {l.code} — {l.nom}
            </option>
          ))}
        </select>

        {user.roleCode !== 'CANDIDAT' && (
          <select
            value={statutFilter}
            onChange={(e) => setStatutFilter(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#2563EB] focus:outline-none"
          >
            <option value="TOUS">Tous les statuts</option>
            <option value="BROUILLON">Brouillon</option>
            <option value="EN_ATTENTE_VALIDATION">En attente de validation</option>
            <option value="VALIDE_LABO">Validé par le laboratoire</option>
            <option value="VALIDE_CED">Validé par le CED</option>
            <option value="PUBLIE">Publié</option>
            <option value="REFUSE">Refusé</option>
          </select>
        )}
      </div>

      {/* Liste des sujets */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : sujets.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="Aucun sujet trouvé"
          description="Aucun sujet de thèse ne correspond aux critères sélectionnés."
          action={
            canPropose ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Proposer un nouveau sujet
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {sujets.map((s) => {
            const canLaboValidate =
              user.roleCode === 'DIRECTEUR_LABO' &&
              ['SOUMIS', 'EN_ATTENTE_VALIDATION'].includes(s.statut);
            const canCedValidate =
              (user.roleCode === 'DIRECTEUR_CED' || user.roleCode === 'ADMIN') &&
              ['VALIDE_LABO', 'VALIDE_CED'].includes(s.statut);
            const canEdit =
              (user.roleCode === 'ADMIN' || (user.roleCode === 'DIRECTEUR_THESE' && s.directeurId === user.id)) &&
              ['BROUILLON', 'REFUSE'].includes(s.statut);

            return (
              <article
                key={s.id}
                className="rounded-xl border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#142D4E] tabular-nums">
                        {s.reference}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{s.laboratoireCode}</span>
                      <span aria-hidden="true">·</span>
                      <span>{s.categorieNom}</span>
                      <span aria-hidden="true">·</span>
                      <span>Dir. {s.directeurNom}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(s.dateProposition).toLocaleDateString('fr-FR')}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-semibold text-[#142D4E] leading-snug">
                      {s.titre}
                    </h2>

                    <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
                      {s.description}
                    </p>

                    <p className="text-xs text-slate-500">
                      Mots-clés : {s.motsCles} ·{' '}
                      <span className="tabular-nums font-medium text-slate-700">
                        {s.nbCandidatures} candidature(s)
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col items-start lg:items-end gap-3 shrink-0">
                    <StatusBadge status={s.statut} />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedSujet(s)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Détails</span>
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(s)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Modifier</span>
                        </button>
                      )}

                      {canLaboValidate && (
                        <>
                          <button
                            type="button"
                            onClick={() => setValidationTarget({ sujet: s, decision: 'VALIDER' })}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Valider (Labo)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setValidationTarget({ sujet: s, decision: 'REFUSER' })}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Refuser</span>
                          </button>
                        </>
                      )}

                      {canCedValidate && (
                        <>
                          <button
                            type="button"
                            onClick={() => setValidationTarget({ sujet: s, decision: 'PUBLIER' })}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                          >
                            <Globe className="w-3.5 h-3.5" />
                            <span>Valider &amp; Publier (CED)</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setValidationTarget({ sujet: s, decision: 'REFUSER' })}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#DC2626] px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700 whitespace-nowrap"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Refuser</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modale Détails d'un sujet */}
      <Modal
        open={Boolean(selectedSujet)}
        onClose={() => setSelectedSujet(null)}
        title={selectedSujet?.titre || ''}
        subtitle={
          selectedSujet
            ? `${selectedSujet.reference} · ${selectedSujet.laboratoireNom} · ${selectedSujet.campagneTitre}`
            : undefined
        }
        maxWidthClass="max-w-3xl"
      >
        {selectedSujet && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StatusBadge status={selectedSujet.statut} />
              <span className="text-xs text-slate-500">
                Proposé par <strong className="text-slate-800">{selectedSujet.directeurNom}</strong> le{' '}
                <span className="font-mono tabular-nums">
                  {new Date(selectedSujet.dateProposition).toLocaleDateString('fr-FR')}
                </span>
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-[#142D4E] mb-3">Circuit de validation</p>
              <WorkflowStepper steps={getSujetSteps(selectedSujet)} />
            </div>

            <div>
              <h3 className="text-sm font-semibold text-[#142D4E] mb-1.5">Description scientifique</h3>
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                {selectedSujet.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-1">Domaine &amp; Mots-clés</h4>
                <p className="text-slate-800">{selectedSujet.categorieNom}</p>
                <p className="text-xs text-slate-500 mt-1">{selectedSujet.motsCles}</p>
              </div>
              <div>
                <h4 className="text-xs font-semibold text-slate-500 mb-1">Prérequis attendus</h4>
                <p className="text-slate-800">
                  {selectedSujet.prerequis || 'Master ou diplôme équivalent dans la spécialité.'}
                </p>
              </div>
            </div>

            {selectedSujet.motifRefus && (
              <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-[#DC2626]">
                <strong>Motif du refus :</strong> {selectedSujet.motifRefus}
              </div>
            )}

            <div>
              <h3 className="text-sm font-semibold text-[#142D4E] mb-2">Historique des validations</h3>
              <ValidationHistory validations={selectedSujet.validations} />
            </div>
          </div>
        )}
      </Modal>

      {/* Modale Proposer / Modifier un sujet */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Modifier la proposition de sujet' : 'Proposer un nouveau sujet de thèse'}
        subtitle="Le sujet suivra le circuit : Directeur de thèse → Directeur du laboratoire → Directeur du CED."
      >
        <form onSubmit={handleSaveSujet} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Titre du sujet de thèse *
            </label>
            <input
              type="text"
              required
              minLength={8}
              value={titre}
              onChange={(e) => setTitre(e.target.value)}
              placeholder="Ex. : Intelligence artificielle explicable pour la maintenance prédictive..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catégorie scientifique *
              </label>
              <select
                required
                value={categorieId}
                onChange={(e) => setCategorieId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                {refs?.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Laboratoire de rattachement *
              </label>
              <select
                required
                value={laboratoireId}
                onChange={(e) => setLaboratoireId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#2563EB] focus:outline-none"
              >
                {refs?.laboratoires.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.code} — {l.nom}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Campagne doctorale *
            </label>
            <select
              required
              value={campagneId}
              onChange={(e) => setCampagneId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#2563EB] focus:outline-none"
            >
              {refs?.campagnes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.titre} ({c.statut})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description détaillée &amp; problématique *
            </label>
            <textarea
              required
              minLength={20}
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Décrivez les objectifs scientifiques, la méthodologie envisagée et les retombées..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mots-clés *</label>
              <input
                type="text"
                required
                value={motsCles}
                onChange={(e) => setMotsCles(e.target.value)}
                placeholder="Deep Learning, IoT, Optimisation..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prérequis</label>
              <input
                type="text"
                value={prerequis}
                onChange={(e) => setPrerequis(e.target.value)}
                placeholder="Master Recherche Informatique..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={soumettreImmediatement}
              onChange={(e) => setSoumettreImmediatement(e.target.checked)}
              className="rounded border-slate-300 text-[#2563EB]"
            />
            <span>Soumettre immédiatement pour validation au directeur de laboratoire</span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? 'Enregistrement...' : editingId ? 'Enregistrer' : 'Valider la proposition'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modale Décision de validation Labo / CED */}
      <Modal
        open={Boolean(validationTarget)}
        onClose={() => setValidationTarget(null)}
        title={
          validationTarget?.decision === 'REFUSER'
            ? 'Refuser la proposition de sujet'
            : validationTarget?.decision === 'PUBLIER'
              ? 'Valider (CED) et publier le sujet'
              : 'Valider la proposition de sujet (Laboratoire)'
        }
        subtitle={validationTarget?.sujet.titre}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleValidationConfirm} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Avis / Commentaire {validationTarget?.decision === 'REFUSER' ? '(requis)' : '(optionnel)'}
            </label>
            <textarea
              required={validationTarget?.decision === 'REFUSER'}
              rows={3}
              value={validationComment}
              onChange={(e) => setValidationComment(e.target.value)}
              placeholder="Saisissez votre avis motivé..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => setValidationTarget(null)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`rounded-lg px-4 py-2 text-sm font-medium text-white disabled:opacity-50 ${
                validationTarget?.decision === 'REFUSER'
                  ? 'bg-[#DC2626] hover:bg-red-700'
                  : 'bg-[#16A34A] hover:bg-emerald-700'
              }`}
            >
              {submitting ? 'Validation...' : 'Confirmer la décision'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
