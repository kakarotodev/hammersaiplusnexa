import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AuthShell, Notice, translateAuthError } from '../components/AuthShell';
import { appUrl, supabase } from '../lib/supabase';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${appUrl()}#/redefinir-senha` });
    setBusy(false);
    setMsg(error
      ? { kind: 'error', text: translateAuthError(error.message) }
      : { kind: 'ok', text: 'Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.' });
  }

  return (
    <AuthShell title="Recuperar senha" subtitle="Informe seu e-mail para receber o link de redefinição.">
      <form onSubmit={submit} className="space-y-4">
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        <input className="input" type="email" placeholder="E-mail" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Enviando…' : 'Enviar link'}</button>
      </form>
      <p className="mt-5 text-center text-sm text-slate-400"><Link to="/entrar" className="hover:text-white">Voltar ao login</Link></p>
    </AuthShell>
  );
}
