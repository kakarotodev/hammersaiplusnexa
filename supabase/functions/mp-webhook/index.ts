import { admin } from '../_shared/clients.ts';

const MP = 'https://api.mercadopago.com';

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const mp = (path: string, token: string, init?: RequestInit) =>
  fetch(`${MP}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('ok', { status: 200 });

  const secret = Deno.env.get('MP_WEBHOOK_SECRET');
  const token = Deno.env.get('MP_ACCESS_TOKEN');
  if (!secret || !token) return new Response('não configurado', { status: 500 });

  const url = new URL(req.url);
  const raw = await req.text();
  let body: { type?: string; data?: { id?: string | number } } = {};
  try { body = JSON.parse(raw); } catch { /* alguns avisos vêm só com query */ }

  const dataId = String(url.searchParams.get('data.id') ?? body.data?.id ?? '');
  const type = String(url.searchParams.get('type') ?? body.type ?? '');

  // 1) Valida a assinatura HMAC enviada pelo Mercado Pago.
  const xSig = req.headers.get('x-signature') ?? '';
  const xReq = req.headers.get('x-request-id') ?? '';
  const parts = Object.fromEntries(xSig.split(',').map((p) => p.trim().split('=').map((s) => s.trim()) as [string, string]));
  if (!parts.ts || !parts.v1 || !dataId) return new Response('assinatura ausente', { status: 401 });
  const manifest = `id:${dataId.toLowerCase()};request-id:${xReq};ts:${parts.ts};`;
  const expected = await hmacHex(secret, manifest);
  if (!safeEqual(expected, parts.v1)) return new Response('assinatura inválida', { status: 401 });

  // 2) Descobre o ID da assinatura (preapproval).
  let preapprovalId: string | null = null;
  if (type === 'subscription_preapproval') {
    preapprovalId = dataId;
  } else if (type === 'subscription_authorized_payment') {
    const r = await mp(`/authorized_payments/${dataId}`, token);
    if (r.ok) preapprovalId = String((await r.json()).preapproval_id ?? '') || null;
  }
  if (!preapprovalId) return new Response('ignorado', { status: 200 });

  // 3) NUNCA confia no corpo do aviso: consulta o estado real na API do Mercado Pago.
  const res = await mp(`/preapproval/${preapprovalId}`, token);
  if (!res.ok) return new Response('falha ao consultar', { status: 500 }); // MP tentará de novo
  const pre = await res.json();

  const { data: row } = await admin.from('subscriptions').select('id,user_id,plan').eq('mp_preapproval_id', preapprovalId).maybeSingle();
  if (!row) return new Response('assinatura desconhecida', { status: 200 });

  const status = pre.status === 'authorized' ? 'active' : pre.status === 'pending' ? 'pending' : 'cancelled';
  const periodEnd = pre.next_payment_date ?? pre.auto_recurring?.end_date ?? null;

  await admin.from('subscriptions').update({
    status,
    current_period_end: periodEnd,
    updated_at: new Date().toISOString(),
  }).eq('id', row.id);

  // 4) Se ativou um novo plano, cancela as outras assinaturas ativas do mesmo usuário (upgrade/downgrade).
  if (status === 'active') {
    const { data: others } = await admin.from('subscriptions').select('id,mp_preapproval_id')
      .eq('user_id', row.user_id).eq('status', 'active').neq('id', row.id);
    for (const o of others ?? []) {
      await mp(`/preapproval/${o.mp_preapproval_id}`, token, { method: 'PUT', body: JSON.stringify({ status: 'cancelled' }) });
      await admin.from('subscriptions').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', o.id);
    }
  }
  return new Response('ok', { status: 200 });
});
