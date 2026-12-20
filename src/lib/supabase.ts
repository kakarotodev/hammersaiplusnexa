import { createClient } from '@supabase/supabase-js';

// Prioridade: public/config.js (editável sem rebuild) e, se vazio, variáveis VITE_ do build.
const runtime = window.__NEXA_CONFIG__ ?? {};
export const SUPABASE_URL = (runtime.SUPABASE_URL || import.meta.env.VITE_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (runtime.SUPABASE_ANON_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim();
export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// PKCE: os links de e-mail (confirmação/recuperação) voltam com ?code=..., compatível com HashRouter.
export const supabase = createClient(SUPABASE_URL || 'http://localhost', SUPABASE_ANON_KEY || 'sem-configuracao', {
  auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

export const appUrl = () => window.location.origin + window.location.pathname;
