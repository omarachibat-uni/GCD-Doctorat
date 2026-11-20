import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RotateCcw, ArrowRight } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { api, extractErrorMessage } from '../services/api';
import { ConfirmModal } from '../components/Modal';

const DEMO_STEPS = [
  {
    num: '01',
    role: 'Directeur de thèse',
    email: 'directeur.demo@usmba.ac.ma',
    action: 'Proposer un nouveau sujet de thèse et le soumettre au laboratoire.',
    route: '/sujets',
  },
  {
    num: '02',
    role: 'Directeur de laboratoire',
    email: 'labo.demo@usmba.ac.ma',
    action: 'Examiner et valider le sujet proposé au niveau du laboratoire LIIAN.',
    route: '/sujets',
  },
  {
    num: '03',
    role: 'Directeur du CED',
    email: 'ced.demo@usmba.ac.ma',
    action: 'Confirmer la validation au CED et publier le sujet pour les candidats.',
    route: '/sujets',
  },
  {
    num: '04',
    role: 'Candidat',
    email: 'candidat.demo@usmba.ac.ma',
    action: 'Consulter les sujets publiés, sélectionner jusqu\'à 3 sujets, joindre les pièces et soumettre la candidature.',
    route: '/candidatures',
  },
  {
    num: '05',
    role: 'Commission scientifique',
    email: 'commission.demo@usmba.ac.ma',
    action: 'Examiner le dossier, accepter la présélection, planifier l\'entretien et enregistrer la note sur 20.',
    route: '/commission',
  },
  {
    num: '06',
    role: 'Candidat',
    email: 'candidat.demo@usmba.ac.ma',
    action: 'Consulter la convocation, le résultat publié et les instructions d\'inscription administrative.',
    route: '/entretiens',
  },
  {
    num: '07',
    role: 'Administrateur',
    email: 'admin.demo@usmba.ac.ma',
    action: 'Vérifier les pièces justificatives et confirmer l\'inscription administrative (active le profil Doctorant).',
    route: '/inscriptions',
  },
  {
    num: '08',
    role: 'Doctorant (2e année)',
    email: 'doctorant.demo@usmba.ac.ma',
    action: 'Déposer un rapport d\'activité PDF et soumettre une demande de réinscription annuelle.',
    route: '/reinscriptions',
  },
  {
    num: '09',
    role: 'Directeur de thèse → Labo → CED',
    email: 'directeur.demo@usmba.ac.ma',
    action: 'Valider successivement la réinscription (Avis Directeur → Validation Labo → Confirmation CED).',
    route: '/reinscriptions',
  },
];

export function GuideDemoPage() {
  const { authConfig, loginDemo, user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [resetOpen, setResetOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSwitchAndGo = async (email: string, route: string) => {
    setBusy(true);
    try {
      await loginDemo(email);
      showToast(`Basculé sur le compte ${email}`, 'info');
      navigate(route);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDemo = async () => {
    setBusy(true);
    try {
      await api.post('/auth/demo-reset');
      showToast('Jeu de données de démonstration réinitialisé à l\'état initial.', 'success');
      setResetOpen(false);
    } catch (err) {
      showToast(extractErrorMessage(err), 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!authConfig?.demoModeEnabled) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Le mode démonstration est désactivé dans cet environnement.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#142D4E]">
            Scénario de démonstration TP (USMBA)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Basculez rapidement entre les rôles en développement pour démontrer le cycle doctoral complet devant votre professeur.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setResetOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Réinitialiser les données TP</span>
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
        {DEMO_STEPS.map((step) => {
          const isCurrent = user?.email.toLowerCase() === step.email.toLowerCase();
          return (
            <div
              key={step.num}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span className="font-mono font-bold text-[#2563EB]">{step.num}.</span>
                  <span className="font-semibold text-[#142D4E]">{step.role}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{step.email}</span>
                </div>
                <p className="text-sm text-slate-700">{step.action}</p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSwitchAndGo(step.email, step.route)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 ${
                  isCurrent
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-[#142D4E] text-white hover:bg-[#1B3B66]'
                }`}
              >
                <span>{isCurrent ? 'Ouvrir (session active)' : 'Tester ce rôle'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      <ConfirmModal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleResetDemo}
        title="Réinitialiser les données de démonstration ?"
        message="Toutes les modifications effectuées durant vos tests seront remplacées par le jeu de données initial du TP."
        confirmLabel="Réinitialiser"
        loading={busy}
      />
    </div>
  );
}
