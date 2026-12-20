import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthShell, Notice, translateAuthError } from '../components/AuthShell';
import { useAuth } from '../contexts/AuthContext';
import { Spinner } from '../components/ProtectedRoute';
import { supabase } from '../lib/supabase';

export default function ResetPassword() {
  const { session, loading } = useAuth();
  const nav = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (loading) return <Spinner />;
  if (!session) {
    return (
      <AuthShell title="Link inválido ou expirado">
        <p className="text-sm text-slate-400">Solicite um novo link de recuperação de senha.</p>
        <Link to="/recuperar-senha" className="btn-primary mt-5 w-full">Solicitar novo link</Link>
      </AuthShell>
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setError('A senha deve ter pelo menos 8 caracteres.');
    setBusy(true);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) return setError(translateAuthError(err.message));
    nav('/painel', { replace: true });
  }

  return (
    <AuthShell title="Nova senha" subtitle="Escolha uma nova senha para sua conta.">
      <form onSubmit={submit} className="space-y-4">
        {error && <Notice kind="error">{error}</Notice>}
        <input className="input" type="password" placeholder="Nova senha (mín. 8 caracteres)" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Salvando…' : 'Salvar nova senha'}</button>
      </form>
    </AuthShell>
  );
}
