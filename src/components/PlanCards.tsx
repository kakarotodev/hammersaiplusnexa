import { Check } from 'lucide-react';
import { PLANS, brl, type PlanId } from '../config/app';

interface Props {
  currentPlan?: PlanId;
  busyPlan?: PlanId | null;
  onSelect: (plan: PlanId) => void;
  labelFor?: (plan: PlanId) => string;
}

export function PlanCards({ currentPlan, busyPlan, onSelect, labelFor }: Props) {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      {PLANS.map((p) => {
        const current = currentPlan === p.id;
        return (
          <div key={p.id} className={`card relative flex flex-col p-6 ${p.highlight ? 'border-brand-500 shadow-xl shadow-brand-600/20' : ''}`}>
            {p.highlight && <span className="absolute -top-3 left-6 rounded-full bg-gradient-to-r from-brand-600 to-sky2-500 px-3 py-0.5 text-xs font-semibold text-white">Mais popular</span>}
            <h3 className="text-lg font-bold text-white">{p.name}</h3>
            <p className="mt-3 text-3xl font-extrabold text-white">
              {p.price === 0 ? 'Grátis' : brl(p.price)}
              {p.price > 0 && <span className="text-sm font-medium text-slate-400">/mês</span>}
            </p>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-slate-300">
              {p.features.map((f) => (
                <li key={f} className="flex gap-2"><Check size={16} className="mt-0.5 shrink-0 text-brand-400" />{f}</li>
              ))}
            </ul>
            <button
              className={`mt-6 ${p.highlight ? 'btn-primary' : 'btn-ghost'}`}
              disabled={current || busyPlan === p.id}
              onClick={() => onSelect(p.id)}
            >
              {current ? 'Plano atual' : busyPlan === p.id ? 'Aguarde…' : labelFor?.(p.id) ?? 'Escolher plano'}
            </button>
          </div>
        );
      })}
    </div>
  );
}
