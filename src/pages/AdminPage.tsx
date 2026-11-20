import React, { useCallback, useEffect, useState } from 'react';
import {
  Users,
  FolderKanban,
  Building2,
  Settings,
  ScrollText,
  Plus,
  Trash2,
  Edit3,
  Search,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import { ConfirmModal, Modal } from '../components/Modal';
import { ROLE_LABELS, type Referentiels, type RoleCode, type Utilisateur } from '../types';

interface AuditRow {
  id: string;
  acteurEmail: string;
  acteurRole: string;
  action: string;
  entite: string;
  entiteId: string;
  details: string | null;
  createdAt: string;
}

export function AdminPage() {
  const { user, refreshConfig } = useAuth();
  const { showToast } = useToast();

  const [tab, setTab] = useState<'users' | 'categories' | 'labs' | 'config' | 'audit'>('users');
  const [users, setUsers] = useState<Utilisateur[]>([]);
  const [refs, setRefs] = useState<Referentiels | null>(null);
  const [audits, setAudits] = useState<AuditRow[]>([]);

  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('TOUS');
  const [catSearch, setCatSearch] = useState('');

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catCode, setCatCode] = useState('');
  const [catNom, setCatNom] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [deleteCatTarget, setDeleteCatTarget] = useState<{ id: string; nom: string } | null>(null);

  // Lab modal
  const [labModalOpen, setLabModalOpen] = useState(false);
  const [labCode, setLabCode] = useState('');
  const [labNom, setLabNom] = useState('');
  const [labEtab, setLabEtab] = useState('');
  const [labCedId, setLabCedId] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [uRes, rRes, aRes] = await Promise.all([
        api.get<{ utilisateurs: Utilisateur[] }>('/users', {
          params: {
            search: userSearch || undefined,
            roleCode: roleFilter !== 'TOUS' ? roleFilter : undefined,
          },
        }),
        api.get<Referentiels>('/referentiels'),
        api.get<{ journaux: AuditRow[] }>('/audits'),
      ]);
      setUsers(uRes.data.utilisateurs);
      setRefs(rRes.data);
      setAudits(aRes.data.journaux);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  }, [userSearch, roleFilter, showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleUpdateUserRole = async (targetUser: Utilisateur, newRole: RoleCode) => {
    try {
      await api.patch(`/users/${targetUser.id}`, { roleCode: newRole });
      showToast(`Rôle de ${targetUser.prenom} ${targetUser.nom} mis à jour.`, 'success');
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleToggleUserActive = async (targetUser: Utilisateur) => {
    try {
      await api.patch(`/users/${targetUser.id}`, { actif: !targetUser.actif });
      showToast(
        targetUser.actif ? 'Compte utilisateur désactivé.' : 'Compte utilisateur réactivé.',
        'success'
      );
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleSaveCategorie = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCatId) {
        await api.patch(`/categories/${editingCatId}`, {
          code: catCode,
          nom: catNom,
          description: catDesc,
        });
        showToast('Catégorie scientifique mise à jour.', 'success');
      } else {
        await api.post('/categories', {
          code: catCode,
          nom: catNom,
          description: catDesc,
        });
        showToast('Catégorie scientifique ajoutée.', 'success');
      }
      setCatModalOpen(false);
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleDeleteCategorie = async () => {
    if (!deleteCatTarget) return;
    try {
      await api.delete(`/categories/${deleteCatTarget.id}`);
      showToast('Catégorie supprimée.', 'success');
      setDeleteCatTarget(null);
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
      setDeleteCatTarget(null);
    }
  };

  const handleCreateLab = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/laboratoires', {
        code: labCode,
        nom: labNom,
        etablissement: labEtab,
        cedId: labCedId || refs?.ceds[0]?.id,
      });
      showToast('Laboratoire ajouté avec succès.', 'success');
      setLabModalOpen(false);
      setLabCode('');
      setLabNom('');
      setLabEtab('');
      await loadAll();
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  const handleToggleExternalCandidates = async () => {
    if (!refs) return;
    try {
      await api.patch('/config', {
        autoriserCandidatsExternes: !refs.config.autoriserCandidatsExternes,
      });
      showToast('Politique d\'accès Google OAuth mise à jour.', 'success');
      await Promise.all([loadAll(), refreshConfig()]);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    }
  };

  if (!user) return null;
  const isAdmin = user.roleCode === 'ADMIN';

  const filteredCategories = (refs?.categories || []).filter(
    (c) =>
      c.nom.toLowerCase().includes(catSearch.toLowerCase()) ||
      c.code.toLowerCase().includes(catSearch.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#142D4E]">
          Administration &amp; Référentiels
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Gérez les comptes utilisateurs, les rôles RBAC, les catégories scientifiques, les laboratoires et le journal d&apos;audit.
        </p>
      </div>

      {/* Onglets */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit">
        {[
          { id: 'users', label: 'Utilisateurs & Rôles', icon: Users },
          { id: 'categories', label: 'Catégories', icon: FolderKanban },
          { id: 'labs', label: 'Laboratoires & Campagnes', icon: Building2 },
          { id: 'config', label: 'Sécurité OAuth', icon: Settings },
          { id: 'audit', label: 'Journal d\'audit', icon: ScrollText },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-white text-[#142D4E] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Onglet Utilisateurs */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Rechercher par nom ou e-mail..."
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              <option value="TOUS">Tous les rôles</option>
              {Object.entries(ROLE_LABELS).map(([code, label]) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Nom complet</th>
                  <th className="py-3 px-4">E-mail institutionnel</th>
                  <th className="py-3 px-4">Rôle</th>
                  <th className="py-3 px-4">Statut</th>
                  <th className="py-3 px-4">Dernière connexion</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900">
                      {u.prenom} {u.nom}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{u.email}</td>
                    <td className="py-3 px-4">
                      {isAdmin ? (
                        <select
                          value={u.roleCode}
                          onChange={(e) => handleUpdateUserRole(u, e.target.value as RoleCode)}
                          className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs"
                        >
                          {Object.entries(ROLE_LABELS).map(([code, label]) => (
                            <option key={code} value={code}>
                              {label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-xs">{ROLE_LABELS[u.roleCode]}</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-medium ${
                          u.actif ? 'text-[#16A34A]' : 'text-[#DC2626]'
                        }`}
                      >
                        {u.actif ? 'Actif' : 'Désactivé'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 tabular-nums">
                      {u.derniereConnexion
                        ? new Date(u.derniereConnexion).toLocaleDateString('fr-FR')
                        : '—'}
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleUserActive(u)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            u.actif
                              ? 'border-red-200 text-[#DC2626] hover:bg-red-50'
                              : 'border-emerald-200 text-[#16A34A] hover:bg-emerald-50'
                          }`}
                        >
                          {u.actif ? 'Désactiver' : 'Activer'}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Onglet Catégories scientifiques */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={catSearch}
                onChange={(e) => setCatSearch(e.target.value)}
                placeholder="Rechercher une catégorie scientifique..."
                className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm"
              />
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  setEditingCatId(null);
                  setCatCode('');
                  setCatNom('');
                  setCatDesc('');
                  setCatModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" />
                <span>Ajouter une catégorie</span>
              </button>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
            {filteredCategories.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-mono font-semibold text-[#2563EB]">{c.code}</p>
                  <p className="font-medium text-[#142D4E]">{c.nom}</p>
                  <p className="text-xs text-slate-500">{c.description}</p>
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatId(c.id);
                        setCatCode(c.code);
                        setCatNom(c.nom);
                        setCatDesc(c.description);
                        setCatModalOpen(true);
                      }}
                      className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
                      aria-label="Modifier la catégorie"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCatTarget({ id: c.id, nom: c.nom })}
                      className="rounded-lg border border-red-200 p-2 text-[#DC2626] hover:bg-red-50"
                      aria-label="Supprimer la catégorie"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Onglet Laboratoires & Campagnes */}
      {tab === 'labs' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#142D4E]">
                Laboratoires de recherche
              </h2>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setLabCedId(refs?.ceds[0]?.id || '');
                    setLabModalOpen(true);
                  }}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  + Ajouter un laboratoire
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100">
              {refs?.laboratoires.map((l) => (
                <div key={l.id} className="px-5 py-3.5">
                  <p className="text-xs font-mono font-semibold text-[#2563EB]">{l.code}</p>
                  <p className="text-sm font-medium text-[#142D4E]">{l.nom}</p>
                  <p className="text-xs text-slate-500">{l.etablissement}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="font-display text-base font-semibold text-[#142D4E]">
                Campagnes doctorales
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {refs?.campagnes.map((camp) => (
                <div key={camp.id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-slate-500">
                      {camp.code} · {camp.anneeUniversitaire}
                    </p>
                    <p className="text-sm font-medium text-[#142D4E]">{camp.titre}</p>
                    <p className="text-xs text-slate-500">
                      Max {camp.maxChoixSujets} choix par candidat
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold ${
                      camp.statut === 'OUVERTE' ? 'text-[#16A34A]' : 'text-slate-500'
                    }`}
                  >
                    {camp.statut}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Onglet Sécurité OAuth */}
      {tab === 'config' && refs && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 max-w-2xl">
          <div>
            <h2 className="font-display text-base font-semibold text-[#142D4E]">
              Politique d&apos;authentification Google &amp; Documents
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Paramètres appliqués en temps réel sur les contrôles serveur.
            </p>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
            <div>
              <p className="text-sm font-medium text-slate-900">
                Autoriser les candidats externes (hors @{refs.config.domaineInstitutionnel})
              </p>
              <p className="text-xs text-slate-500">
                Par défaut, seuls les comptes vérifiés @{refs.config.domaineInstitutionnel} sont autorisés.
              </p>
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={handleToggleExternalCandidates}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white shrink-0 ${
                  refs.config.autoriserCandidatsExternes ? 'bg-[#16A34A]' : 'bg-[#142D4E]'
                }`}
              >
                {refs.config.autoriserCandidatsExternes ? 'Autorisé' : 'Restreint USMBA'}
              </button>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4 text-sm space-y-1">
            <p>
              Taille maximale des pièces justificatives :{' '}
              <strong className="font-mono tabular-nums">{refs.config.tailleMaxDocumentMo} Mo</strong>
            </p>
            <p className="text-xs text-slate-500">
              Justificatifs configurés : {refs.config.justificatifsRequis.join(', ')}
            </p>
          </div>
        </div>
      )}

      {/* Onglet Journal d'audit */}
      {tab === 'audit' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Horodatage</th>
                <th className="py-3 px-4">Acteur</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4">Détails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audits.map((a) => (
                <tr key={a.id}>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {new Date(a.createdAt).toLocaleString('fr-FR')}
                  </td>
                  <td className="py-2.5 px-4 text-xs">
                    <span className="font-medium text-slate-800">{a.acteurEmail}</span> ·{' '}
                    <span className="text-slate-500">{a.acteurRole}</span>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs font-semibold text-[#142D4E]">
                    {a.action}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{a.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modales Catégorie / Laboratoire / Confirmation suppression */}
      <Modal
        open={catModalOpen}
        onClose={() => setCatModalOpen(false)}
        title={editingCatId ? 'Modifier la catégorie scientifique' : 'Nouvelle catégorie scientifique'}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveCategorie} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
            <input
              type="text"
              required
              value={catCode}
              onChange={(e) => setCatCode(e.target.value)}
              placeholder="BIO-SANTE"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nom *</label>
            <input
              type="text"
              required
              value={catNom}
              onChange={(e) => setCatNom(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button type="submit" className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white">
              Enregistrer
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={labModalOpen}
        onClose={() => setLabModalOpen(false)}
        title="Ajouter un laboratoire"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCreateLab} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Code *</label>
            <input
              type="text"
              required
              value={labCode}
              onChange={(e) => setLabCode(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono uppercase"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nom complet *</label>
            <input
              type="text"
              required
              value={labNom}
              onChange={(e) => setLabNom(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Établissement *</label>
            <input
              type="text"
              required
              value={labEtab}
              onChange={(e) => setLabEtab(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">CED *</label>
            <select
              value={labCedId}
              onChange={(e) => setLabCedId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white"
            >
              {refs?.ceds.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setLabModalOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Annuler
            </button>
            <button type="submit" className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white">
              Créer
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleteCatTarget)}
        onClose={() => setDeleteCatTarget(null)}
        onConfirm={handleDeleteCategorie}
        title="Supprimer la catégorie scientifique ?"
        message={`Confirmez-vous la suppression de « ${deleteCatTarget?.nom} » ? Cette opération sera bloquée si des sujets y sont rattachés.`}
        confirmLabel="Supprimer"
        danger
      />
    </div>
  );
}
