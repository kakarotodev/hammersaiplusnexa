import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PublicLayout } from '../components/PublicLayout';
import { PlanCards } from '../components/PlanCards';
import { useAuth } from '../contexts/AuthContext';

export default function Plans() {
  const { session } = useAuth();
  const nav = useNavigate();
  const [busy] = useState(null);
  return (
    <PublicLayout>
      <section className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="text-center text-4xl font-extrabold text-white">Planos e preços</h1>
        <p className="mt-2 text-center text-slate-400">Compare e escolha o plano ideal. Cancele quando quiser.</p>
        <div className="mt-10">
          <PlanCards busyPlan={busy} onSelect={(p) => nav(session ? (p === 'free' ? '/chat' : '/painel') : '/cadastrar')} />
        </div>
      </section>
    </PublicLayout>
  );
}
