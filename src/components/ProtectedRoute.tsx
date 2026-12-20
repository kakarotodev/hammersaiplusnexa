import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export function Spinner() {
  return (
    <div className="grid h-full min-h-screen place-items-center">
      <Loader2 className="animate-spin text-brand-400" size={32} />
    </div>
  );
}

// A checagem aqui é só de interface. A segurança real está no RLS e nas Edge Functions.
export function ProtectedRoute({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const { session, profile, loading, signOut } = useAuth();
  const loc = useLocation();
  if (loading) return <Spinner />;
  if (!session) return <Navigate to="/entrar" replace state={{ from: loc.pathname }} />;
  if (profile && !profile.is_active) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div className="card max-w-md p-8">
          <h1 className="text-xl font-bold text-white">Conta suspensa</h1>
          <p className="mt-2 text-slate-400">Sua conta foi suspensa. Entre em contato com o suporte para mais informações.</p>
          <button className="btn-ghost mt-6" onClick={() => void signOut()}>Sair</button>
        </div>
      </div>
    );
  }
  if (adminOnly && profile?.role !== 'admin') return <Navigate to="/painel" replace />;
  return <>{children}</>;
}
