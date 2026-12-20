import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AuthShell, Notice, translateAuthError } from '../components/AuthShell';
import { appUrl, supabase } from '../lib/supabase';

export default function Register() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('A senha deve ter pelo menos 8 caracteres.');
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() }, emailRedirectTo: `${appUrl()}#/chat` },
    });
    setBusy(false);
    if (err) return setError(translateAuthError(err.message));
    setDone(true);
  }

  if (done) {
    return (
      <AuthShell title="Confirme seu e-mail">
        <Notice kind="ok">Enviamos um link de confirmação para <b>{email}</b>. Clique nele para ativar sua conta e depois faça login.</Notice>
        <Link to="/entrar" className="btn-primary mt-5 w-full">Ir para o login</Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Criar conta" subtitle="Comece grátis com 10 mensagens por dia.">
      <form onSubmit={submit} className="space-y-4">
        {error && <Notice kind="error">{error}</Notice>}
        <input className="input" placeholder="Nome completo" autoComplete="name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <input className="input" type="email" placeholder="E-mail" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" placeholder="Senha (mín. 8 caracteres)" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <label className="flex items-start gap-2 text-sm text-slate-400">
          <input type="checkbox" className="mt-1" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} required />
          <span>Li e aceito os <Link to="/termos" className="text-brand-400 underline">Termos de uso</Link> e a <Link to="/privacidade" className="text-brand-400 underline">Política de privacidade</Link>.</span>
        </label>
        <button className="btn-primary w-full" disabled={busy || !accepted}>{busy ? 'Criando…' : 'Criar conta'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-400">Já tem conta? <Link to="/entrar" className="text-brand-400 hover:underline">Entrar</Link></p>
    </AuthShell>
  );
}
