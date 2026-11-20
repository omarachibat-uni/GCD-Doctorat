import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarCheck, MapPin, Video, Award } from 'lucide-react';
import { api } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';
import { EmptyState } from '../components/EmptyState';
import type { Entretien } from '../types';

export function EntretiensPage() {
  const [entretiens, setEntretiens] = useState<Entretien[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ entretiens: Entretien[] }>('/entretiens')
      .then((res) => setEntretiens(res.data.entretiens))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#142D4E]">
          Mes convocations &amp; résultats
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Consultez vos dates d&apos;entretien devant la commission et vos résultats publiés.
        </p>
      </div>

      {loading ? (
        <div className="h-44 rounded-xl border border-slate-200 bg-white animate-pulse" />
      ) : entretiens.length === 0 ? (
        <EmptyState
          icon={CalendarCheck}
          title="Aucune convocation disponible"
          description="Vos convocations d'entretien apparaîtront ici dès que la commission aura examiné et présélectionné votre dossier."
        />
      ) : (
        <div className="space-y-4">
          {entretiens.map((ent) => {
            const evalItem = ent.evaluations[0];
            return (
              <div key={ent.id} className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#142D4E] tabular-nums">
                        {ent.dateEntretien} à {ent.heureDebut}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{ent.sujetReference}</span>
                      <span aria-hidden="true">·</span>
                      <span>{ent.laboratoireCode}</span>
                    </div>
                    <h2 className="mt-1 font-display text-lg font-semibold text-[#142D4E]">
                      {ent.sujetTitre}
                    </h2>
                    <div className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                      {ent.mode === 'VISIOCONFERENCE' ? (
                        <Video className="w-4 h-4 text-[#2563EB]" />
                      ) : (
                        <MapPin className="w-4 h-4 text-[#2563EB]" />
                      )}
                      <span>{ent.lieuOuLien}</span>
                    </div>
                  </div>
                  <StatusBadge status={ent.statut} />
                </div>

                {evalItem && (
                  <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#142D4E]">
                        <Award className="w-4 h-4 text-[#2563EB]" />
                        <span>Résultat officiel publié</span>
                      </div>
                      <p className="mt-1 text-sm text-slate-700">
                        Note obtenue :{' '}
                        <strong className="font-mono tabular-nums text-[#142D4E]">
                          {evalItem.noteSur20} / 20
                        </strong>
                      </p>
                      <p className="mt-0.5 text-xs text-slate-600">{evalItem.commentaire}</p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <StatusBadge status={evalItem.decision} />
                      {evalItem.decision === 'ADMIS' && (
                        <Link
                          to="/inscriptions"
                          className="rounded-lg bg-[#16A34A] px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-700 whitespace-nowrap"
                        >
                          Procéder à l&apos;inscription →
                        </Link>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
