import {
  CheckCircle2,
  Clock,
  XCircle,
  FileEdit,
  Send,
  CalendarClock,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';

interface StatusMeta {
  label: string;
  classes: string;
  Icon: typeof CheckCircle2;
}

const STATUS_MAP: Record<string, StatusMeta> = {
  // Sujets
  BROUILLON: {
    label: 'Brouillon',
    classes: 'bg-slate-50 text-slate-700 border-slate-200',
    Icon: FileEdit,
  },
  SOUMIS: {
    label: 'Soumis',
    classes: 'bg-[#EFF6FF] text-[#2563EB] border-blue-200',
    Icon: Send,
  },
  EN_ATTENTE_VALIDATION: {
    label: 'En attente de validation',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Clock,
  },
  VALIDE_LABO: {
    label: 'Validé par le laboratoire',
    classes: 'bg-[#EFF6FF] text-[#142D4E] border-blue-200',
    Icon: ShieldCheck,
  },
  VALIDE_CED: {
    label: 'Validé par le CED',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },
  PUBLIE: {
    label: 'Publié',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },
  REFUSE: {
    label: 'Refusé',
    classes: 'bg-red-50 text-[#DC2626] border-red-200',
    Icon: XCircle,
  },

  // Candidatures
  SOUMISE: {
    label: 'Soumise',
    classes: 'bg-[#EFF6FF] text-[#2563EB] border-blue-200',
    Icon: Send,
  },
  EN_COURS_EXAMEN: {
    label: 'En cours d\'examen',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Clock,
  },
  PRESELECTIONNEE: {
    label: 'Présélectionnée',
    classes: 'bg-[#EFF6FF] text-[#142D4E] border-blue-200',
    Icon: ShieldCheck,
  },
  NON_PRESELECTIONNEE: {
    label: 'Non présélectionnée',
    classes: 'bg-red-50 text-[#DC2626] border-red-200',
    Icon: XCircle,
  },
  ENTRETIEN_PROGRAMME: {
    label: 'Entretien programmé',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: CalendarClock,
  },
  ADMISE: {
    label: 'Admise',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },
  ADMIS: {
    label: 'Admis',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },
  LISTE_ATTENTE: {
    label: 'Liste d\'attente',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: AlertTriangle,
  },
  REFUSEE: {
    label: 'Refusée',
    classes: 'bg-red-50 text-[#DC2626] border-red-200',
    Icon: XCircle,
  },
  INSCRIPTION_EN_COURS: {
    label: 'Inscription en cours',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Clock,
  },
  INSCRITE: {
    label: 'Inscrite',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },

  // Inscriptions
  EN_ATTENTE_VERIFICATION: {
    label: 'En attente de vérification',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Clock,
  },
  DOCUMENTS_VERIFIES: {
    label: 'Documents vérifiés',
    classes: 'bg-[#EFF6FF] text-[#2563EB] border-blue-200',
    Icon: ShieldCheck,
  },
  CONFIRMEE: {
    label: 'Confirmée',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },

  // Réinscriptions
  AVIS_DIRECTEUR_FAVORABLE: {
    label: 'Avis directeur favorable',
    classes: 'bg-[#EFF6FF] text-[#2563EB] border-blue-200',
    Icon: ShieldCheck,
  },
  AVIS_DIRECTEUR_DEFAVORABLE: {
    label: 'Avis directeur défavorable',
    classes: 'bg-red-50 text-[#DC2626] border-red-200',
    Icon: XCircle,
  },
  REFUSE_LABO: {
    label: 'Refusée par le labo',
    classes: 'bg-red-50 text-[#DC2626] border-red-200',
    Icon: XCircle,
  },
  REFUSE_CED: {
    label: 'Refusée par le CED',
    classes: 'bg-red-50 text-[#DC2626] border-red-200',
    Icon: XCircle,
  },

  // Entretiens & Campagnes
  PROGRAMME: {
    label: 'Programmé',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: CalendarClock,
  },
  TERMINE: {
    label: 'Terminé',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },
  OUVERTE: {
    label: 'Ouverte',
    classes: 'bg-emerald-50 text-[#16A34A] border-emerald-200',
    Icon: CheckCircle2,
  },
  CLOTUREE: {
    label: 'Clôturée',
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: Clock,
  },
};

export function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_MAP[status] || {
    label: status.replace(/_/g, ' '),
    classes: 'bg-slate-100 text-slate-700 border-slate-200',
    Icon: Clock,
  };
  const { Icon } = meta;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap shrink-0 ${meta.classes}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{meta.label}</span>
    </span>
  );
}
