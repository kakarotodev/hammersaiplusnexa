import { supabase, SUPABASE_ANON_KEY, SUPABASE_URL } from '../lib/supabase';

export class ChatError extends Error {
  code?: string;
  constructor(message: string, code?: string) {
    super(message);
    this.code = code;
  }
}

/** Envia a mensagem para a Edge Function e entrega os pedaços de texto conforme chegam. */
export async function streamChat(conversationId: string, content: string, onDelta: (t: string) => void, signal: AbortSignal) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new ChatError('Sessão expirada. Entre novamente.');

  const res = await fetch(`${SUPABASE_URL}/functions/v1/chat`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, apikey: SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ conversationId, content }),
    signal,
  });

  if (!res.ok || !res.body) {
    let msg = 'Não foi possível obter a resposta da IA.';
    let code: string | undefined;
    try {
      const j = await res.json();
      if (j?.error) msg = String(j.error);
      code = j?.code;
    } catch { /* mantém padrão */ }
    throw new ChatError(msg, code);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const d = line.slice(5).trim();
      if (!d || d === '[DONE]') continue;
      try {
        const delta = JSON.parse(d).choices?.[0]?.delta?.content;
        if (delta) onDelta(delta);
      } catch { /* linha incompleta */ }
    }
  }
}
