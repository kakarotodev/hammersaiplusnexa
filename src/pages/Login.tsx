import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthShell, Notice, translateAuthError } from '../components/AuthShell';
import { supabase } from '../lib/supabase';

export default function Login() {
  const nav = useNavigate();
  const loc = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (err) return setError(translateAuthError(err.message));
    nav((loc.state as { from?: string } | null)?.from ?? '/chat', { replace: true });
  }

  return (
    <AuthShell title="Entrar" subtitle="Bem-vindo de volta! Acesse sua conta.">
      <form onSubmit={submit} className="space-y-4">
        {error && <Notice kind="error">{error}</Notice>}
        <input className="input" type="email" placeholder="E-mail" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="input" type="password" placeholder="Senha" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
      </form>
      <div className="mt-5 flex justify-between text-sm text-slate-400">
        <Link to="/recuperar-senha" className="hover:text-white">Esqueci minha senha</Link>
        <Link to="/cadastrar" className="hover:text-white">Criar conta</Link>
      </div>
    </AuthShell>
  );
}
