import { corsHeaders, json } from '../_shared/cors.ts';
import { admin, getUser } from '../_shared/clients.ts';

const PLANS: Record<string, { name: string; price: number }> = {
  pro: { name: 'Pro', price: 19.9 },
  premium: { name: 'Premium', price: 39.9 },
};
const MP = 'https://api.mercadopago.com';

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405, cors);

  const user = await getUser(req);
  if (!user || !user.email) return json({ error: 'Sessão inválida.' }, 401, cors);

  const token = Deno.env.get('MP_ACCESS_TOKEN');
  const siteUrl = (Deno.env.get('SITE_URL') ?? '').replace(/\/$/, '');
  if (!token || !siteUrl) return json({ error: 'Pagamentos ainda não foram configurados.' }, 500, cors);

  let body: { action?: string; plan?: string };
  try { body = await req.json(); } catch { return json({ error: 'Requisição inválida.' }, 400, cors); }

  if (body.action === 'checkout') {
    const plan = PLANS[String(body.plan)];
    if (!plan) return json({ error: 'Plano inválido.' }, 400, cors);

    const res = await fetch(`${MP}/preapproval`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reason: `Nexa IA — Plano ${plan.name}`,
        external_reference: `${user.id}|${body.plan}`,
        payer_email: user.email,
        auto_recurring: { frequency: 1, frequency_type: 'months', transaction_amount: plan.price, currency_id: 'BRL' },
        back_url: `${siteUrl}/#/painel?checkout=retorno`,
        status: 'pending',
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.init_point || !data.id) {
      console.error('MP checkout erro', res.status, JSON.stringify(data));
      return json({ error: 'Não foi possível iniciar o pagamento. Tente novamente.' }, 502, cors);
    }
    // Registra como PENDENTE. Só o webhook (após consultar o Mercado Pago) pode ativar.
    await admin.from('subscriptions').upsert(
      { user_id: user.id, plan: body.plan, status: 'pending', mp_preapproval_id: String(data.id), updated_at: new Date().toISOString() },
      { onConflict: 'mp_preapproval_id' },
    );
    return json({ init_point: data.init_point }, 200, cors);
  }

  if (body.action === 'cancel') {
    const { data: subs } = await admin.from('subscriptions').select('id,mp_preapproval_id')
      .eq('user_id', user.id).eq('status', 'active');
    if (!subs?.length) return json({ error: 'Você não possui assinatura ativa.' }, 404, cors);
    for (const s of subs) {
      const res = await fetch(`${MP}/preapproval/${s.mp_preapproval_id}`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      if (!res.ok) {
        console.error('MP cancel erro', res.status, await res.text().catch(() => ''));
        return json({ error: 'Não foi possível cancelar agora. Tente novamente.' }, 502, cors);
      }
      await admin.from('subscriptions').update({ status: 'cancelled', updated_at: new Date().toISOString() }).eq('id', s.id);
    }
    return json({ ok: true }, 200, cors);
  }

  return json({ error: 'Ação inválida.' }, 400, cors);
});
