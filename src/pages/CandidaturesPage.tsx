import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  Upload,
  Trash2,
  Send,
  Save,
  Download,
  Eye,
  Plus,
  Check,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import { ValidationHistory, WorkflowStepper } from '../components/Timeline';
import type { Candidature, Referentiels, SujetThese } from '../types';

const DOC_TYPES = [
  { value: 'CV', label: 'Curriculum Vitae (PDF)' },
  { value: 'DIPLOME', label: 'Diplôme / Attestation de réussite' },
  { value: 'RELEVE_NOTES', label: 'Relevés de notes (Master / Licence)' },
  { value: 'PIECE_IDENTITE', label: 'Pièce d\'identité (CNIE / Passeport)' },
  { value: 'AUTRE_JUSTIFICATIF', label: 'Autre justificatif académique' },
];

export function CandidaturesPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const handledSujetParamRef = useRef<string | null>(null);

  const [candidatures, setCandidatures] = useState<Candidature[]>([]);
  const [sujetsPublies, setSujetsPublies] = useState<SujetThese[]>([]);
  const [refs, setRefs] = useState<Referentiels | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedCand, setSelectedCand] = useState<Candidature | null>(null);

  // Candidate Form State
  const [formOpen, setFormOpen] = useState(false);
  const [nom, setNom] = useState('');
  const [prenom, setPrenom] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [dateNaissance, setDateNaissance] = useState('');
  const [adresse, setAdresse] = useState('');
  const [diplome, setDiplome] = useState('');
  const [etablissementOrigine, setEtablissementOrigine] = useState('');
  const [specialite, setSpecialite] = useState('');
  const [lettreMotivation, setLettreMotivation] = useState('');
  const [selectedSujetIds, setSelectedSujetIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  // Upload state
  const [docType, setDocType] = useState('CV');
  const [uploading, setUploading] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [candRes, sujetsRes, refsRes] = await Promise.all([
        api.get<{ candidatures: Candidature[] }>('/candidatures'),
        api.get<{ sujets: SujetThese[] }>('/sujets', { params: { statut: 'PUBLIE' } }),
        api.get<Referentiels>('/referentiels'),
      ]);
      setCandidatures(candRes.data.candidatures);
      setSujetsPublies(sujetsRes.data.sujets);
      setRefs(refsRes.data);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const initCandidateForm = useCallback(
    (existing?: Candidature, preselectSujetId?: string) => {
      if (existing) {
        setNom(existing.nom);
        setPrenom(existing.prenom);
        setEmail(existing.email);
        setTelephone(existing.telephone);
        setDateNaissance(existing.dateNaissance);
        setAdresse(existing.adresse);
        setDiplome(existing.diplome);
        setEtablissementOrigine(existing.etablissementOrigine);
        setSpecialite(existing.specialite);
        setLettreMotivation(existing.lettreMotivation || '');
        const existingIds = existing.choixSujets.map((c) => c.sujetId);
        if (
          preselectSujetId &&
          !existingIds.includes(preselectSujetId) &&
          existingIds.length < 3
        ) {
          setSelectedSujetIds([...existingIds, preselectSujetId]);
        } else {
          setSelectedSujetIds(existingIds);
        }
      } else if (user) {
        setNom(user.nom);
        setPrenom(user.prenom);
        setEmail(user.email);
        setTelephone(user.telephone || '');
        setDateNaissance(user.dateNaissance || '');
        setAdresse(user.adresse || '');
        setDiplome(user.diplome || '');
        setEtablissementOrigine(user.etablissementOrigine || '');
        setSpecialite(user.specialite || '');
        setLettreMotivation('');
        setSelectedSujetIds(preselectSujetId ? [preselectSujetId] : []);
      }
      setFormOpen(true);
    },
    [user]
  );

  useEffect(() => {
    const sujetIdParam = searchParams.get('sujetId');
    if (!sujetIdParam || loading || !user || user.roleCode !== 'CANDIDAT') return;
    if (handledSujetParamRef.current === sujetIdParam) return;

    const matchingSujet = sujetsPublies.find((s) => s.id === sujetIdParam);
    handledSujetParamRef.current = sujetIdParam;

    if (!matchingSujet) {
      showToast('Le sujet sélectionné n\'est plus ouvert aux candidatures.', 'error');
      setSearchParams({}, { replace: true });
      return;
    }

    const activeCand = candidatures[0];
    if (!activeCand) {
      initCandidateForm(undefined, matchingSujet.id);
      showToast(
        `Sujet ${matchingSujet.reference} présélectionné dans votre dossier de candidature.`,
        'info'
      );
    } else if (activeCand.statut === 'BROUILLON') {
      const alreadyChosen = activeCand.choixSujets.some((c) => c.sujetId === matchingSujet.id);
      if (!alreadyChosen && activeCand.choixSujets.length >= 3) {
        showToast(
          'Votre brouillon comporte déjà 3 sujets sélectionnés (maximum autorisé).',
          'error'
        );
      } else {
        initCandidateForm(activeCand, matchingSujet.id);
        if (!alreadyChosen) {
          showToast(
            `Sujet ${matchingSujet.reference} ajouté à votre brouillon de candidature.`,
            'info'
          );
        }
      }
    } else {
      showToast(
        'Votre dossier de candidature pour cette campagne a déjà été soumis.',
        'info'
      );
    }

    setSearchParams({}, { replace: true });
  }, [loading, user, sujetsPublies, candidatures, searchParams, setSearchParams, initCandidateForm, showToast]);

  const toggleSujetChoice = (id: string) => {
    setSelectedSujetIds((prev) => {
      if (prev.includes(id)) {
        return prev.filter((item) => item !== id);
      }
      if (prev.length >= 3) {
        showToast('Vous ne pouvez sélectionner au maximum que 3 sujets par campagne.', 'error');
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeCamp = refs?.campagnes.find((c) => c.statut === 'OUVERTE') || refs?.campagnes[0];
    if (!activeCamp) {
      showToast('Aucune campagne doctorale ouverte.', 'error');
      return;
    }
    setSaving(true);
    try {
      await api.post('/candidatures', {
        campagneId: activeCamp.id,
        nom,
        prenom,
        email,
        telephone,
        dateNaissance,
        adresse,
        diplome,
        etablissementOrigine,
        specialite,
        lettreMotivation,
        sujetIds: selectedSujetIds,
      });
      showToast('Brouillon de candidature enregistré.', 'success');
      setFormOpen(false);
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDoc = async (candidatureId: string, file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('fichier', file);
      formData.append('typeDocument', docType);
      formData.append('candidatureId', candidatureId);
      await api.post('/documents', formData);
      showToast('Document téléversé et vérifié avec succès.', 'success');
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId: string) => {
    try {
      await api.delete(`/documents/${docId}`);
      showToast('Document supprimé.', 'success');
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleSubmitFinal = async (candId: string) => {
    setSaving(true);
    try {
      await api.post(`/candidatures/${candId}/soumettre`);
      showToast('Candidature soumise définitivement à la commission.', 'success');
      await loadData();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setSaving(false);
    }
  };

  const getCandidatureSteps = (statut: string) => [
    { key: 'brouillon', label: 'Dossier', done: statut !== 'BROUILLON', active: statut === 'BROUILLON' },
    {
      key: 'soumise',
      label: 'Soumise',
      done: ['PRESELECTIONNEE', 'ENTRETIEN_PROGRAMME', 'ADMISE', 'INSCRIPTION_EN_COURS', 'INSCRITE'].includes(statut),
      active: ['SOUMISE', 'EN_COURS_EXAMEN'].includes(statut),
      failed: statut === 'NON_PRESELECTIONNEE',
    },
    {
      key: 'presel',
      label: 'Présélection',
      done: ['ENTRETIEN_PROGRAMME', 'ADMISE', 'INSCRIPTION_EN_COURS', 'INSCRITE'].includes(statut),
      active: statut === 'PRESELECTIONNEE',
    },
    {
      key: 'entretien',
      label: 'Entretien',
      done: ['ADMISE', 'INSCRIPTION_EN_COURS', 'INSCRITE'].includes(statut),
      active: statut === 'ENTRETIEN_PROGRAMME',
      failed: statut === 'REFUSEE',
    },
    {
      key: 'insc',
      label: 'Inscription',
      done: statut === 'INSCRITE',
      active: ['ADMISE', 'INSCRIPTION_EN_COURS'].includes(statut),
    },
  ];

  if (!user) return null;

  const isCandidate = user.roleCode === 'CANDIDAT';
  const myActiveCand = isCandidate ? candidatures[0] : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142D4E]">
            {isCandidate ? 'Ma candidature doctorale' : 'Dossiers de candidature'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isCandidate
              ? 'Complétez vos informations, sélectionnez jusqu\'à 3 sujets publiés et déposez vos justificatifs.'
              : 'Consultez les dossiers déposés par les candidats et leur progression.'}
          </p>
        </div>

        {isCandidate && (!myActiveCand || myActiveCand.statut === 'BROUILLON') && (
          <button
            type="button"
            onClick={() => initCandidateForm(myActiveCand || undefined)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{myActiveCand ? 'Modifier mon brouillon' : 'Déposer une candidature'}</span>
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-48 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : candidatures.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={isCandidate ? 'Aucune candidature démarrée' : 'Aucune candidature enregistrée'}
          description={
            isCandidate
              ? 'Démarrez votre dossier de candidature pour la campagne ouverte en sélectionnant jusqu\'à 3 sujets de thèse.'
              : 'Aucun dossier n\'a encore été soumis dans votre périmètre.'
          }
          action={
            isCandidate ? (
              <button
                type="button"
                onClick={() => initCandidateForm()}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Créer mon dossier de candidature
              </button>
            ) : undefined
          }
        />
      ) : isCandidate && myActiveCand ? (
        /* Vue détaillée du dossier Candidat */
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-mono text-slate-500">
                  {myActiveCand.reference} · {myActiveCand.campagneTitre}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold text-[#142D4E]">
                  {myActiveCand.prenom} {myActiveCand.nom}
                </h2>
                <p className="text-sm text-slate-600">
                  {myActiveCand.diplome} · {myActiveCand.etablissementOrigine}
                </p>
              </div>
              <StatusBadge status={myActiveCand.statut} />
            </div>

            <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4">
              <p className="text-xs font-semibold text-[#142D4E] mb-3">
                Chronologie de progression du dossier
              </p>
              <WorkflowStepper steps={getCandidatureSteps(myActiveCand.statut)} />
            </div>

            {/* Sujets choisis */}
            <div>
              <h3 className="text-sm font-semibold text-[#142D4E] mb-2">
                Sujets sélectionnés ({myActiveCand.choixSujets.length} / 3)
              </h3>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {myActiveCand.choixSujets.map((ch) => (
                  <div key={ch.id} className="px-4 py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-mono text-slate-500">
                        Choix #{ch.ordrePriorite} · {ch.sujetReference} · {ch.laboratoireCode}
                      </p>
                      <p className="text-sm font-medium text-slate-900">{ch.sujetTitre}</p>
                      <p className="text-xs text-slate-500">Directeur : {ch.directeurNom}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Pièces justificatives */}
            <div>
              <h3 className="text-sm font-semibold text-[#142D4E] mb-2">
                Documents justificatifs ({myActiveCand.documents.length})
              </h3>
              {myActiveCand.statut === 'BROUILLON' && (
                <div className="mb-3 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 rounded-lg border border-dashed border-slate-300 bg-[#F8FAFC] p-4">
                  <select
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {DOC_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    <Upload className="w-4 h-4 text-[#2563EB]" />
                    <span>{uploading ? 'Téléversement...' : 'Joindre PDF / Image'}</span>
                    <input
                      type="file"
                      accept=".pdf,image/png,image/jpeg"
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => handleUploadDoc(myActiveCand.id, e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              )}

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {myActiveCand.documents.length === 0 ? (
                  <p className="p-4 text-sm text-slate-500">Aucun document déposé.</p>
                ) : (
                  myActiveCand.documents.map((d) => (
                    <div key={d.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-800 truncate">{d.nomOriginal}</p>
                        <p className="text-xs text-slate-500 font-mono tabular-nums">
                          {d.typeDocument} · {(d.tailleOctets / 1024).toFixed(1)} Ko
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={`/api/documents/${d.id}/download`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Ouvrir</span>
                        </a>
                        {myActiveCand.statut === 'BROUILLON' && (
                          <button
                            type="button"
                            onClick={() => handleDeleteDoc(d.id)}
                            className="rounded-lg border border-red-200 p-1.5 text-[#DC2626] hover:bg-red-50"
                            aria-label="Supprimer le document"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {myActiveCand.statut === 'BROUILLON' && (
              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => initCandidateForm(myActiveCand)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Modifier les informations
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSubmitFinal(myActiveCand.id)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#16A34A] px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                  <span>Soumettre définitivement</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Vue tableau pour Directeur / Commission / Labo / CED / Admin */
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Référence</th>
                <th className="py-3 px-4">Candidat</th>
                <th className="py-3 px-4">Diplôme &amp; Spécialité</th>
                <th className="py-3 px-4">Sujets choisis</th>
                <th className="py-3 px-4">Statut</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {candidatures.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono text-xs font-semibold text-[#142D4E] tabular-nums whitespace-nowrap">
                    {c.reference}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-slate-900">
                      {c.prenom} {c.nom}
                    </p>
                    <p className="text-xs text-slate-500">{c.email}</p>
                  </td>
                  <td className="py-3 px-4">
                    <p className="text-slate-800">{c.diplome}</p>
                    <p className="text-xs text-slate-500">{c.etablissementOrigine}</p>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                    {c.choixSujets.map((ch) => ch.sujetReference).join(', ')}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={c.statut} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedCand(c)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Consulter</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modale Formulaire Candidature (brouillon) */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title="Dossier de candidature doctorale"
        subtitle="Sélectionnez jusqu'à 3 sujets de thèse publiés. Vos informations peuvent être enregistrées en brouillon."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleSaveDraft} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nom *</label>
              <input
                type="text"
                required
                value={nom}
                onChange={(e) => setNom(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Prénom *</label>
              <input
                type="text"
                required
                value={prenom}
                onChange={(e) => setPrenom(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">E-mail *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Téléphone *</label>
              <input
                type="text"
                required
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                placeholder="+212 6 ..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Date de naissance *
              </label>
              <input
                type="date"
                required
                value={dateNaissance}
                onChange={(e) => setDateNaissance(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Adresse *</label>
              <input
                type="text"
                required
                value={adresse}
                onChange={(e) => setAdresse(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Diplôme *</label>
              <input
                type="text"
                required
                value={diplome}
                onChange={(e) => setDiplome(e.target.value)}
                placeholder="Master Recherche / Ingénieur d'État"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Établissement d&apos;origine *
              </label>
              <input
                type="text"
                required
                value={etablissementOrigine}
                onChange={(e) => setEtablissementOrigine(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Spécialité *</label>
            <input
              type="text"
              required
              value={specialite}
              onChange={(e) => setSpecialite(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Lettre de motivation
            </label>
            <textarea
              rows={3}
              value={lettreMotivation}
              onChange={(e) => setLettreMotivation(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-slate-700">
                Choix des sujets de thèse (maximum 3)
              </label>
              <span className="text-xs font-mono text-[#2563EB] tabular-nums">
                {selectedSujetIds.length} / 3 sélectionné(s)
              </span>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200">
              {sujetsPublies.map((s) => {
                const idx = selectedSujetIds.indexOf(s.id);
                const selected = idx !== -1;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSujetChoice(s.id)}
                    className={`w-full text-left px-4 py-3 flex items-start justify-between gap-3 hover:bg-slate-50 transition-colors ${
                      selected ? 'bg-[#EFF6FF]/70' : ''
                    }`}
                  >
                    <div>
                      <p className="text-xs font-mono text-slate-500">
                        {s.reference} · {s.laboratoireCode} · {s.directeurNom}
                      </p>
                      <p className="text-sm font-medium text-[#142D4E]">{s.titre}</p>
                    </div>
                    <div
                      className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                        selected
                          ? 'border-[#2563EB] bg-[#2563EB] text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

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
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Enregistrement...' : 'Enregistrer le brouillon'}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Modale Consultation dossier (Commission / Directeur / Admin) */}
      <Modal
        open={Boolean(selectedCand)}
        onClose={() => setSelectedCand(null)}
        title={selectedCand ? `${selectedCand.prenom} ${selectedCand.nom}` : ''}
        subtitle={selectedCand ? `${selectedCand.reference} · ${selectedCand.email}` : undefined}
        maxWidthClass="max-w-3xl"
      >
        {selectedCand && (
          <div className="space-y-5">
            <div className="flex items-center justify-between">
              <StatusBadge status={selectedCand.statut} />
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                {selectedCand.telephone}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-y border-slate-100 py-4">
              <div>
                <p className="text-xs text-slate-500">Diplôme &amp; Établissement</p>
                <p className="font-medium text-slate-900">{selectedCand.diplome}</p>
                <p className="text-xs text-slate-600">{selectedCand.etablissementOrigine}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Spécialité</p>
                <p className="font-medium text-slate-900">{selectedCand.specialite}</p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Sujets demandés</h4>
              <ul className="space-y-1.5 text-sm">
                {selectedCand.choixSujets.map((ch) => (
                  <li key={ch.id} className="text-slate-800">
                    <span className="font-mono text-xs text-[#2563EB]">#{ch.ordrePriorite}</span>{' '}
                    {ch.sujetReference} — {ch.sujetTitre}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Pièces justificatives</h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                {selectedCand.documents.map((d) => (
                  <div key={d.id} className="px-4 py-2.5 flex items-center justify-between">
                    <span className="text-sm text-slate-800">
                      {d.typeDocument} · {d.nomOriginal}
                    </span>
                    <a
                      href={`/api/documents/${d.id}/download`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-[#2563EB] hover:underline"
                    >
                      Télécharger
                    </a>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-2">Historique des décisions</h4>
              <ValidationHistory validations={selectedCand.validations} />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
