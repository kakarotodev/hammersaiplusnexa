import { corsHeaders, json } from '../_shared/cors.ts';
import { admin, getUser, UUID_RE } from '../_shared/clients.ts';

const MAX_CHARS = 8000;

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405, cors);

  const user = await getUser(req);
  if (!user) return json({ error: 'Sessão inválida. Entre novamente.' }, 401, cors);

  let body: { conversationId?: unknown; content?: unknown };
  try { body = await req.json(); } catch { return json({ error: 'Requisição inválida.' }, 400, cors); }
  const conversationId = String(body.conversationId ?? '');
  const content = String(body.content ?? '').trim();
  if (!UUID_RE.test(conversationId)) return json({ error: 'Conversa inválida.' }, 400, cors);
  if (content.length < 1 || content.length > MAX_CHARS) {
    return json({ error: `A mensagem deve ter entre 1 e ${MAX_CHARS} caracteres.` }, 400, cors);
  }

  // Conta ativa?
  const { data: prof } = await admin.from('profiles').select('is_active').eq('id', user.id).maybeSingle();
  if (!prof?.is_active) return json({ error: 'Sua conta está suspensa.' }, 403, cors);

  // A conversa pertence ao usuário?
  const { data: conv } = await admin.from('conversations').select('id').eq('id', conversationId).eq('user_id', user.id).maybeSingle();
  if (!conv) return json({ error: 'Conversa não encontrada.' }, 404, cors);

  // Proteção contra flood: 1 mensagem a cada 3 segundos.
  const since = new Date(Date.now() - 3000).toISOString();
  const { count } = await admin.from('messages').select('id', { count: 'exact', head: true })
    .eq('user_id', user.id).eq('role', 'user').gte('created_at', since);
  if ((count ?? 0) > 0) return json({ error: 'Vá com calma: aguarde alguns segundos para enviar outra mensagem.' }, 429, cors);

  // Limite diário do plano (atômico, no banco).
  const { data: quota, error: quotaErr } = await admin.rpc('consume_message', { p_user: user.id });
  if (quotaErr || !quota) return json({ error: 'Erro ao verificar seu limite de uso.' }, 500, cors);
  if (!quota.allowed) {
    return json({
      error: `Você atingiu o limite diário de ${quota.daily_limit} mensagens do plano ${quota.plan}. Volte amanhã ou faça upgrade.`,
      code: 'limit',
    }, 429, cors);
  }
  const refund = () => admin.rpc('refund_message', { p_user: user.id });

  // Configurações do sistema e histórico recente.
  const { data: settingsRows } = await admin.from('system_settings').select('key,value').in('key', ['default_model', 'system_prompt']);
  const settings = Object.fromEntries((settingsRows ?? []).map((r) => [r.key, r.value]));
  const model = typeof settings.default_model === 'string' ? settings.default_model : 'openrouter/free';
  const systemPrompt = typeof settings.system_prompt === 'string' ? settings.system_prompt : 'Responda em português do Brasil.';

  const { data: hist } = await admin.from('messages').select('role,content')
    .eq('conversation_id', conversationId).order('created_at', { ascending: false }).limit(20);
  const history = (hist ?? []).reverse();

  const { error: insErr } = await admin.from('messages').insert({ conversation_id: conversationId, user_id: user.id, role: 'user', content });
  if (insErr) { await refund(); return json({ error: 'Não foi possível salvar a mensagem.' }, 500, cors); }

  const apiKey = Deno.env.get('OPENROUTER_API_KEY');
  if (!apiKey) { await refund(); return json({ error: 'O serviço de IA ainda não foi configurado.' }, 500, cors); }

  let upstream: Response;
  try {
    upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': Deno.env.get('SITE_URL') ?? 'https://localhost',
        'X-Title': 'Nexa IA',
      },
      body: JSON.stringify({
        model,
        stream: true,
        messages: [{ role: 'system', content: systemPrompt }, ...history, { role: 'user', content }],
      }),
      signal: req.signal,
    });
  } catch (e) {
    console.error('openrouter fetch error', e);
    await refund();
    return json({ error: 'Não foi possível contatar o serviço de IA. Tente novamente.' }, 502, cors);
  }

  if (!upstream.ok || !upstream.body) {
    console.error('openrouter status', upstream.status, await upstream.text().catch(() => ''));
    await refund();
    const msg = upstream.status === 429
      ? 'O modelo está com muita demanda agora. Tente novamente em instantes.'
      : 'O serviço de IA está indisponível no momento. Tente novamente.';
    return json({ error: msg }, 502, cors);
  }

  // Repassa o stream ao navegador e, ao final, grava a resposta completa no banco.
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  const tap = new TransformStream<Uint8Array, Uint8Array>({
    transform(chunk, controller) {
      controller.enqueue(chunk);
      buffer += decoder.decode(chunk, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try { full += JSON.parse(data).choices?.[0]?.delta?.content ?? ''; } catch { /* ignora */ }
      }
    },
    async flush() {
      if (full.trim()) {
        await admin.from('messages').insert({ conversation_id: conversationId, user_id: user.id, role: 'assistant', content: full });
      } else {
        await refund();
      }
      await admin.from('conversations').update({ updated_at: new Date().toISOString() }).eq('id', conversationId);
    },
  });

  return new Response(upstream.body.pipeThrough(tap), {
    headers: { ...cors, 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' },
  });
});
