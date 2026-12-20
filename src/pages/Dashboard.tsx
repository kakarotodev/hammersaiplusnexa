import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MessageSquare, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { PLANS, planName, type PlanId } from '../config/app';
import { PlanCards } from '../components/PlanCards';
import { Logo } from '../components/Logo';
import { Notice } from '../components/AuthShell';
import { cancelSubscription, startCheckout } from '../services/billing';
import type { MyStatus } from '../types';

const STATUS_LABEL: Record<string, string> = { active: 'Ativa', cancelled: 'Cancelada', expired: 'Vencida', pending: 'Aguardando pagamento' };

export default function Dashboard() {
  const { user, profile, signOut, refreshProfile } = useAuth();
  const [params] = useSearchParams();
  const [status, setStatus] = useState<MyStatus | null>(null);
  const [name, setName] = useState(profile?.full_name ?? '');
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const waiting = params.get('checkout') === 'retorno';

  const load = useCallback(async () => {
    const { data } = await supabase.rpc('my_status');
    if (data) setStatus(data as MyStatus);
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => setName(profile?.full_name ?? ''), [profile]);

  // Ao voltar do checkout NÃO assumimos aprovação: consultamos o status real (atualizado pelo webhook).
  useEffect(() => {
    if (!waiting) return;
    let tries = 0;
    const t = setInterval(() => {
      tries += 1;
      void load();
      if (tries >= 12) clearInterval(t);
    }, 5000);
    return () => clearInterval(t);
  }, [waiting, load]);

  async function choose(plan: PlanId) {
    if (plan === 'free') return;
    setBusyPlan(plan);
    setMsg(null);
    try { await startCheckout(plan); } catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); setBusyPlan(null); }
  }

  async function cancel() {
    if (!window.confirm('Cancelar sua assinatura? Você mantém o acesso até o fim do período já pago.')) return;
    try { await cancelSubscription(); setMsg({ kind: 'ok', text: 'Assinatura cancelada.' }); await load(); }
    catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); }
  }

  async function saveName(e: FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from('profiles').update({ full_name: name.trim().slice(0, 80) }).eq('id', user!.id);
    setMsg(error ? { kind: 'error', text: 'Não foi possível salvar o nome.' } : { kind: 'ok', text: 'Nome atualizado.' });
    await refreshProfile();
  }

  const pct = status ? Math.min(100, Math.round((status.used_today / Math.max(1, status.daily_limit)) * 100)) : 0;
  const paid = status && status.plan !== 'free';

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,.15),transparent_55%)]">
      <header className="border-b border-ink-700/60">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4">
          <Logo />
          <div className="flex gap-2">
            {profile?.role === 'admin' && <Link to="/admin" className="btn-ghost"><ShieldCheck size={16} /> Admin</Link>}
            <Link to="/chat" className="btn-primary"><MessageSquare size={16} /> Chat</Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10">
        <h1 className="text-3xl font-extrabold text-white">Meu painel</h1>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        {waiting && status?.subscription_status !== 'active' && (
          <Notice kind="ok">Estamos aguardando a confirmação do pagamento pelo Mercado Pago. Esta página atualiza automaticamente; pode levar alguns minutos.</Notice>
        )}

        <div className="grid gap-5 md:grid-cols-3">
          <div className="card p-6">
            <p className="text-sm text-slate-400">Plano atual</p>
            <p className="mt-1 text-2xl font-extrabold text-white">{status ? planName(status.plan) : '…'}</p>
            {status?.subscription_status && <p className="mt-1 text-sm text-slate-400">Assinatura: {STATUS_LABEL[status.subscription_status]}</p>}
            {paid && status?.current_period_end && (
              <p className="text-sm text-slate-400">
                {status.subscription_status === 'cancelled' ? 'Acesso até' : 'Renovação em'} {new Date(status.current_period_end).toLocaleDateString('pt-BR')}
              </p>
            )}
            {status?.subscription_status === 'active' && <button className="btn-danger mt-4 w-full" onClick={() => void cancel()}>Cancelar assinatura</button>}
          </div>
          <div className="card p-6 md:col-span-2">
            <p className="text-sm text-slate-400">Mensagens usadas hoje</p>
            <p className="mt-1 text-2xl font-extrabold text-white">{status ? `${status.used_today} / ${status.daily_limit}` : '…'}</p>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-ink-700">
              <div className="h-full rounded-full bg-gradient-to-r from-brand-600 to-sky2-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-500">O limite é renovado todo dia à meia-noite (horário de Brasília).</p>
          </div>
        </div>

        <section>
          <h2 className="mb-4 text-xl font-bold text-white">Atualizar plano</h2>
          <PlanCards
            currentPlan={status?.plan}
            busyPlan={busyPlan}
            onSelect={(p) => void choose(p)}
            labelFor={(p) => (p === 'free' ? 'Plano gratuito' : `Assinar ${PLANS.find((x) => x.id === p)?.name}`)}
          />
        </section>

        <section className="card p-6">
          <h2 className="text-xl font-bold text-white">Configurações da conta</h2>
          <form onSubmit={saveName} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <input className="input" value={name} maxLength={80} required onChange={(e) => setName(e.target.value)} aria-label="Nome" />
            <button className="btn-primary sm:w-40">Salvar nome</button>
          </form>
          <p className="mt-3 text-sm text-slate-400">E-mail: {profile?.email ?? user?.email}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/recuperar-senha" className="btn-ghost">Alterar senha</Link>
            <button className="btn-danger" onClick={() => void signOut()}>Sair</button>
          </div>
        </section>
      </main>
    </div>
  );
}
