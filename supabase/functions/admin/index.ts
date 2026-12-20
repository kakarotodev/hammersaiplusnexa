import { corsHeaders, json } from '../_shared/cors.ts';
import { admin, getUser, UUID_RE } from '../_shared/clients.ts';

const today = () => new Date(Date.now() - 3 * 3600 * 1000).toISOString().slice(0, 10); // America/Sao_Paulo (UTC-3)

Deno.serve(async (req) => {
  const cors = corsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Método não permitido.' }, 405, cors);

  const user = await getUser(req);
  if (!user) return json({ error: 'Sessão inválida.' }, 401, cors);

  // Permissão verificada NO BANCO, nunca confiando em dados vindos do navegador.
  const { data: me } = await admin.from('profiles').select('role,is_active').eq('id', user.id).maybeSingle();
  if (me?.role !== 'admin' || !me.is_active) return json({ error: 'Acesso negado.' }, 403, cors);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: 'Requisição inválida.' }, 400, cors); }

  switch (body.action) {
    case 'stats': {
      const day = today();
      const [users, active, subs, msgsToday, msgsTotal] = await Promise.all([
        admin.from('profiles').select('id', { count: 'exact', head: true }),
        admin.from('profiles').select('id', { count: 'exact', head: true }).eq('is_active', true),
        admin.from('subscriptions').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        admin.from('usage_records').select('message_count').eq('day', day),
        admin.from('messages').select('id', { count: 'exact', head: true }).eq('role', 'user'),
      ]);
      return json({
        users: users.count ?? 0,
        active_users: active.count ?? 0,
        active_subscriptions: subs.count ?? 0,
        messages_today: (msgsToday.data ?? []).reduce((s, r) => s + r.message_count, 0),
        messages_total: msgsTotal.count ?? 0,
      }, 200, cors);
    }

    case 'list_users': {
      const search = String(body.search ?? '').trim().slice(0, 80).replace(/[%,()]/g, '');
      let q = admin.from('profiles').select('id,email,full_name,role,is_active,created_at').order('created_at', { ascending: false }).limit(200);
      if (search) q = q.or(`email.ilike.%${search}%,full_name.ilike.%${search}%`);
      const { data: users } = await q;
      const ids = (users ?? []).map((u) => u.id);
      const [{ data: usage }, plans] = await Promise.all([
        admin.from('usage_records').select('user_id,message_count').eq('day', today()).in('user_id', ids),
        Promise.all(ids.map(async (id) => [id, (await admin.rpc('effective_plan', { p_user: id })).data as string] as const)),
      ]);
      const planMap = new Map(plans);
      const usageMap = new Map((usage ?? []).map((u) => [u.user_id, u.message_count]));
      return json({ users: (users ?? []).map((u) => ({ ...u, plan: planMap.get(u.id) ?? 'free', used_today: usageMap.get(u.id) ?? 0 })) }, 200, cors);
    }

    case 'set_active': {
      const id = String(body.userId ?? '');
      if (!UUID_RE.test(id) || typeof body.active !== 'boolean') return json({ error: 'Dados inválidos.' }, 400, cors);
      if (id === user.id) return json({ error: 'Você não pode suspender a si mesmo.' }, 400, cors);
      await admin.from('profiles').update({ is_active: body.active }).eq('id', id);
      return json({ ok: true }, 200, cors);
    }

    case 'list_subscriptions': {
      const { data } = await admin.from('subscriptions')
        .select('id,plan,status,current_period_end,created_at,user_id,profiles(email,full_name)')
        .neq('status', 'pending').order('updated_at', { ascending: false }).limit(200);
      return json({ subscriptions: data ?? [] }, 200, cors);
    }

    case 'get_settings': {
      const { data } = await admin.from('system_settings').select('key,value');
      return json({ settings: Object.fromEntries((data ?? []).map((r) => [r.key, r.value])) }, 200, cors);
    }

    case 'set_settings': {
      const rows: { key: string; value: unknown }[] = [];
      if (body.default_model !== undefined) {
        const m = String(body.default_model).trim();
        if (!/^[\w.\-/:]{3,100}$/.test(m)) return json({ error: 'Nome de modelo inválido.' }, 400, cors);
        rows.push({ key: 'default_model', value: m });
      }
      if (body.system_prompt !== undefined) {
        const p = String(body.system_prompt).trim();
        if (p.length < 5 || p.length > 4000) return json({ error: 'O prompt do sistema deve ter de 5 a 4000 caracteres.' }, 400, cors);
        rows.push({ key: 'system_prompt', value: p });
      }
      if (body.plan_limits !== undefined) {
        const l = body.plan_limits as Record<string, unknown>;
        const out: Record<string, number> = {};
        for (const k of ['free', 'pro', 'premium']) {
          const n = Number(l?.[k]);
          if (!Number.isInteger(n) || n < 0 || n > 100000) return json({ error: `Limite inválido para o plano ${k}.` }, 400, cors);
          out[k] = n;
        }
        rows.push({ key: 'plan_limits', value: out });
      }
      for (const r of rows) await admin.from('system_settings').upsert({ ...r, updated_at: new Date().toISOString() });
      return json({ ok: true }, 200, cors);
    }

    default:
      return json({ error: 'Ação inválida.' }, 400, cors);
  }
});
