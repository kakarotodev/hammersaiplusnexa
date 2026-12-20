import { supabase } from './supabase';

export async function invoke<T>(name: string, body: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body: body as Record<string, unknown> });
  if (error) {
    let msg = 'Não foi possível concluir a operação.';
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === 'function') {
      try {
        const j = await ctx.json();
        if (j?.error) msg = String(j.error);
      } catch { /* mantém mensagem padrão */ }
    }
    throw new Error(msg);
  }
  return data as T;
}
