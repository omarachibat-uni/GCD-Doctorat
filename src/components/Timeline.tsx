import { CheckCircle2, Circle, XCircle } from 'lucide-react';
import type { ValidationItem } from '../types';

export interface TimelineStep {
  key: string;
  label: string;
  done: boolean;
  active?: boolean;
  failed?: boolean;
}

export function WorkflowStepper({ steps }: { steps: TimelineStep[] }) {
  return (
    <div className="flex flex-wrap items-center gap-y-3 gap-x-2">
      {steps.map((step, index) => {
        const Icon = step.failed ? XCircle : step.done ? CheckCircle2 : Circle;
        const color = step.failed
          ? 'text-[#DC2626]'
          : step.done
            ? 'text-[#16A34A]'
            : step.active
              ? 'text-[#2563EB]'
              : 'text-slate-300';
        const textColor = step.failed
          ? 'text-[#DC2626] font-semibold'
          : step.done
            ? 'text-slate-900 font-medium'
            : step.active
              ? 'text-[#2563EB] font-semibold'
              : 'text-slate-400';

        return (
          <div key={step.key} className="flex items-center gap-2">
            <div className="flex items-center gap-1.5">
              <Icon className={`w-4 h-4 shrink-0 ${color}`} />
              <span className={`text-xs whitespace-nowrap ${textColor}`}>{step.label}</span>
            </div>
            {index < steps.length - 1 && (
              <div
                className={`h-px w-6 sm:w-10 ${
                  step.done ? 'bg-[#16A34A]' : 'bg-slate-200'
                }`}
                aria-hidden="true"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function ValidationHistory({ validations }: { validations: ValidationItem[] }) {
  if (!validations || validations.length === 0) {
    return (
      <p className="text-sm text-slate-500">Aucune décision enregistrée pour le moment.</p>
    );
  }

  return (
    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-white">
      {validations.map((v) => (
        <div key={v.id} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-semibold text-[#142D4E]">{v.etape.replace(/_/g, ' ')}</span>
              <span aria-hidden="true">·</span>
              <span>{v.auteurNom}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {new Date(v.dateValidation).toLocaleString('fr-FR')}
              </span>
            </div>
            {v.commentaire && (
              <p className="mt-1 text-sm text-slate-700">{v.commentaire}</p>
            )}
          </div>
          <span className="text-xs font-mono font-semibold text-slate-800 shrink-0">
            {v.decision}
          </span>
        </div>
      ))}
    </div>
  );
}
