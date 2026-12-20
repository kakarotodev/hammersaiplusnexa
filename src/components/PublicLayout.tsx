import type { ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Logo } from './Logo';
import { useAuth } from '../contexts/AuthContext';
import { APP_NAME } from '../config/app';

export function PublicLayout({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const go = (section: string) => {
    setOpen(false);
    nav('/', { state: { section } });
    setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 50);
  };
  const links = [['recursos', 'Recursos'], ['planos', 'Planos'], ['faq', 'Perguntas frequentes']];
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,rgba(124,58,237,.18),transparent_60%)]">
      <header className="sticky top-0 z-30 border-b border-ink-700/60 bg-ink-950/80 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Logo />
          <nav className="hidden items-center gap-6 text-sm text-slate-300 md:flex">
            {links.map(([id, label]) => (
              <button key={id} onClick={() => go(id)} className="hover:text-white">{label}</button>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            {session ? (
              <Link to="/chat" className="btn-primary">Abrir chat</Link>
            ) : (
              <>
                <Link to="/entrar" className="btn-ghost">Entrar</Link>
                <Link to="/cadastrar" className="btn-primary">Criar conta</Link>
              </>
            )}
          </div>
          <button className="md:hidden" aria-label="Menu" onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
        </div>
        {open && (
          <div className="space-y-2 border-t border-ink-700 px-4 py-4 md:hidden">
            {links.map(([id, label]) => (
              <button key={id} onClick={() => go(id)} className="block w-full py-2 text-left text-slate-300">{label}</button>
            ))}
            {session ? (
              <Link to="/chat" className="btn-primary w-full">Abrir chat</Link>
            ) : (
              <div className="flex gap-2">
                <Link to="/entrar" className="btn-ghost flex-1">Entrar</Link>
                <Link to="/cadastrar" className="btn-primary flex-1">Criar conta</Link>
              </div>
            )}
          </div>
        )}
      </header>
      <main>{children}</main>
      <footer className="mt-24 border-t border-ink-700/60">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-400 md:flex-row">
          <Logo />
          <div className="flex gap-5">
            <Link to="/privacidade" className="hover:text-white">Política de privacidade</Link>
            <Link to="/termos" className="hover:text-white">Termos de uso</Link>
          </div>
          <p>© {new Date().getFullYear()} {APP_NAME}. Todos os direitos reservados.</p>
        </div>
      </footer>
    </div>
  );
}
