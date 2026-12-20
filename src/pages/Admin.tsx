import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from '../components/Logo';
import { Notice } from '../components/AuthShell';
import { invoke } from '../lib/functions';
import { planName } from '../config/app';

type Tab = 'stats' | 'users' | 'subs' | 'settings';
interface Stats { users: number; active_users: number; active_subscriptions: number; messages_today: number; messages_total: number }
interface AdminUser { id: string; email: string; full_name: string; role: string; is_active: boolean; created_at: string; plan: string; used_today: number }
interface AdminSub { id: string; plan: string; status: string; current_period_end: string | null; profiles: { email: string; full_name: string } | null }
interface Settings { default_model: string; system_prompt: string; plan_limits: { free: number; pro: number; premium: number } }

const call = <T,>(body: Record<string, unknown>) => invoke<T>('admin', body);

export default function Admin() {
  const [tab, setTab] = useState<Tab>('stats');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const tabs: [Tab, string][] = [['stats', 'Estatísticas'], ['users', 'Usuários'], ['subs', 'Assinaturas'], ['settings', 'Configurações']];
  return (
    <div className="min-h-screen">
      <header className="border-b border-ink-700/60">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />
          <Link to="/painel" className="btn-ghost">Voltar ao painel</Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8">
        <h1 className="text-3xl font-extrabold text-white">Administração</h1>
        <div className="flex flex-wrap gap-2">
          {tabs.map(([id, label]) => (
            <button key={id} onClick={() => { setTab(id); setMsg(null); }} className={tab === id ? 'btn-primary' : 'btn-ghost'}>{label}</button>
          ))}
        </div>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        {tab === 'stats' && <StatsTab onError={(t) => setMsg({ kind: 'error', text: t })} />}
        {tab === 'users' && <UsersTab setMsg={setMsg} />}
        {tab === 'subs' && <SubsTab onError={(t) => setMsg({ kind: 'error', text: t })} />}
        {tab === 'settings' && <SettingsTab setMsg={setMsg} />}
      </main>
    </div>
  );
}

function StatsTab({ onError }: { onError: (t: string) => void }) {
  const [s, setS] = useState<Stats | null>(null);
  useEffect(() => { call<Stats>({ action: 'stats' }).then(setS).catch((e: Error) => onError(e.message)); }, [onError]);
  if (!s) return <p className="text-slate-400">Carregando…</p>;
  const items: [string, number][] = [['Usuários cadastrados', s.users], ['Contas ativas', s.active_users], ['Assinaturas ativas', s.active_subscriptions], ['Mensagens hoje', s.messages_today], ['Mensagens (total)', s.messages_total]];
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {items.map(([l, v]) => (
        <div key={l} className="card p-5"><p className="text-sm text-slate-400">{l}</p><p className="mt-1 text-3xl font-extrabold text-white">{v}</p></div>
      ))}
    </div>
  );
}

function UsersTab({ setMsg }: { setMsg: (m: { kind: 'ok' | 'error'; text: string }) => void }) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState('');
  const load = useCallback(() => {
    call<{ users: AdminUser[] }>({ action: 'list_users', search }).then((r) => setUsers(r.users)).catch((e: Error) => setMsg({ kind: 'error', text: e.message }));
  }, [search, setMsg]);
  useEffect(() => { load(); }, [load]);

  async function toggle(u: AdminUser) {
    try { await call({ action: 'set_active', userId: u.id, active: !u.is_active }); load(); }
    catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); }
  }
  return (
    <div className="space-y-4">
      <input className="input max-w-sm" placeholder="Buscar por nome ou e-mail" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="card overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-ink-700 text-slate-400"><tr>
            {['Nome', 'E-mail', 'Plano', 'Uso hoje', 'Cadastro', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}
          </tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-ink-800">
                <td className="px-4 py-3 text-white">{u.full_name}{u.role === 'admin' && <span className="ml-2 rounded bg-brand-600/30 px-1.5 text-xs text-brand-400">admin</span>}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{planName(u.plan)}</td>
                <td className="px-4 py-3">{u.used_today}</td>
                <td className="px-4 py-3">{new Date(u.created_at).toLocaleDateString('pt-BR')}</td>
                <td className="px-4 py-3">{u.is_active ? 'Ativa' : 'Suspensa'}</td>
                <td className="px-4 py-3"><button className={u.is_active ? 'btn-danger !py-1' : 'btn-ghost !py-1'} onClick={() => void toggle(u)}>{u.is_active ? 'Suspender' : 'Ativar'}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function SubsTab({ onError }: { onError: (t: string) => void }) {
  const [subs, setSubs] = useState<AdminSub[]>([]);
  useEffect(() => { call<{ subscriptions: AdminSub[] }>({ action: 'list_subscriptions' }).then((r) => setSubs(r.subscriptions)).catch((e: Error) => onError(e.message)); }, [onError]);
  const label: Record<string, string> = { active: 'Ativa', cancelled: 'Cancelada' };
  return (
    <div className="card overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-ink-700 text-slate-400"><tr>{['Usuário', 'E-mail', 'Plano', 'Status', 'Período até'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
        <tbody>
          {subs.length === 0 && <tr><td className="px-4 py-6 text-slate-500" colSpan={5}>Nenhuma assinatura confirmada ainda.</td></tr>}
          {subs.map((s) => (
            <tr key={s.id} className="border-b border-ink-800">
              <td className="px-4 py-3 text-white">{s.profiles?.full_name}</td>
              <td className="px-4 py-3">{s.profiles?.email}</td>
              <td className="px-4 py-3">{planName(s.plan)}</td>
              <td className="px-4 py-3">{label[s.status] ?? s.status}</td>
              <td className="px-4 py-3">{s.current_period_end ? new Date(s.current_period_end).toLocaleDateString('pt-BR') : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SettingsTab({ setMsg }: { setMsg: (m: { kind: 'ok' | 'error'; text: string }) => void }) {
  const [s, setS] = useState<Settings | null>(null);
  useEffect(() => { call<{ settings: Settings }>({ action: 'get_settings' }).then((r) => setS(r.settings)).catch((e: Error) => setMsg({ kind: 'error', text: e.message })); }, [setMsg]);
  if (!s) return <p className="text-slate-400">Carregando…</p>;

  async function save() {
    if (!s) return;
    try { await call({ action: 'set_settings', ...s }); setMsg({ kind: 'ok', text: 'Configurações salvas. Valem imediatamente para novas mensagens.' }); }
    catch (e) { setMsg({ kind: 'error', text: (e as Error).message }); }
  }
  const lim = (k: 'free' | 'pro' | 'premium') => (
    <label key={k} className="block text-sm text-slate-300">Limite diário — {planName(k)}
      <input type="number" min={0} className="input mt-1" value={s.plan_limits[k]}
        onChange={(e) => setS({ ...s, plan_limits: { ...s.plan_limits, [k]: Number(e.target.value) } })} />
    </label>
  );
  return (
    <div className="card max-w-2xl space-y-4 p-6">
      <label className="block text-sm text-slate-300">Modelo padrão de IA (ID do OpenRouter)
        <input className="input mt-1" value={s.default_model} onChange={(e) => setS({ ...s, default_model: e.target.value })} placeholder="openrouter/free" />
      </label>
      <div className="grid gap-4 sm:grid-cols-3">{(['free', 'pro', 'premium'] as const).map(lim)}</div>
      <label className="block text-sm text-slate-300">Instruções do assistente (prompt do sistema)
        <textarea className="input mt-1 min-h-[120px]" value={s.system_prompt} onChange={(e) => setS({ ...s, system_prompt: e.target.value })} />
      </label>
      <button className="btn-primary" onClick={() => void save()}>Salvar configurações</button>
    </div>
  );
}
