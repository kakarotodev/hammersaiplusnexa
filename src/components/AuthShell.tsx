import type { ReactNode } from 'react';
import { Logo } from './Logo';
import { isConfigured } from '../lib/supabase';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,.22),transparent_60%)] p-4">
      <div className="fade-in w-full max-w-md">
        <div className="mb-6 flex justify-center"><Logo /></div>
        <div className="card p-7">
          <h1 className="text-2xl font-bold text-white">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-400">{subtitle}</p>}
          {!isConfigured && (
            <p className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
              O Supabase ainda não foi configurado (variáveis VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY).
            </p>
          )}
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

export function Notice({ kind, children }: { kind: 'error' | 'ok'; children: ReactNode }) {
  const cls = kind === 'error' ? 'border-red-500/40 bg-red-500/10 text-red-200' : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200';
  return <p className={`rounded-lg border p-3 text-sm ${cls}`} role="alert">{children}</p>;
}

export function translateAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('invalid login')) return 'E-mail ou senha incorretos.';
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.';
  if (m.includes('already registered')) return 'Este e-mail já está cadastrado.';
  if (m.includes('password should be')) return 'A senha deve ter pelo menos 8 caracteres.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
  return 'Não foi possível concluir a operação. Tente novamente.';
}
