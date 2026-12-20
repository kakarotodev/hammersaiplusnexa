-- =====================================================================
-- Nexa IA — schema completo (cole no Supabase > SQL Editor > Run)
-- =====================================================================

-- ---------- TABELAS ----------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  full_name   text,
  role        text not null default 'user' check (role in ('user','admin')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  title       text not null default 'Nova conversa' check (char_length(title) between 1 and 120),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table if not exists public.messages (
  id               uuid primary key default gen_random_uuid(),
  conversation_id  uuid not null references public.conversations(id) on delete cascade,
  user_id          uuid not null references public.profiles(id) on delete cascade,
  role             text not null check (role in ('user','assistant')),
  content          text not null,
  created_at       timestamptz not null default now()
);

create table if not exists public.subscriptions (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid not null references public.profiles(id) on delete cascade,
  plan               text not null check (plan in ('pro','premium')),
  status             text not null default 'pending' check (status in ('pending','active','cancelled')),
  mp_preapproval_id  text unique,
  current_period_end timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.usage_records (
  user_id        uuid not null references public.profiles(id) on delete cascade,
  day            date not null,
  message_count  integer not null default 0,
  updated_at     timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.system_settings (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- ---------- ÍNDICES ----------
create index if not exists idx_conv_user_updated on public.conversations (user_id, updated_at desc);
create index if not exists idx_msg_conv_created  on public.messages (conversation_id, created_at);
create index if not exists idx_msg_user_created  on public.messages (user_id, created_at desc);
create index if not exists idx_sub_user          on public.subscriptions (user_id, status);

-- ---------- CONFIGURAÇÕES INICIAIS ----------
insert into public.system_settings (key, value) values
  ('default_model', '"openrouter/free"'),
  ('plan_limits',   '{"free":10,"pro":100,"premium":300}'),
  ('system_prompt', '"Você é a Nexa IA, uma assistente prestativa, clara e direta. Responda sempre em português do Brasil, a menos que o usuário peça outro idioma. Use Markdown quando ajudar na leitura."')
on conflict (key) do nothing;

-- ---------- CRIAÇÃO AUTOMÁTICA DE PERFIL ----------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)));
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- FUNÇÕES DE NEGÓCIO ----------
-- Plano efetivo: assinatura ativa (3 dias de tolerância) ou cancelada com período pago vigente.
create or replace function public.effective_plan(p_user uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((
    select s.plan from public.subscriptions s
    where s.user_id = p_user
      and (
        (s.status = 'active' and (s.current_period_end is null or s.current_period_end > now() - interval '3 days'))
        or (s.status = 'cancelled' and s.current_period_end > now())
      )
    order by case s.plan when 'premium' then 2 else 1 end desc, s.updated_at desc
    limit 1
  ), 'free')
$$;

-- Consome 1 mensagem do dia de forma atômica (só incrementa se ainda houver saldo).
create or replace function public.consume_message(p_user uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_plan  text := public.effective_plan(p_user);
  v_limit int;
  v_day   date := (now() at time zone 'America/Sao_Paulo')::date;
  v_used  int;
begin
  select coalesce((value->>v_plan)::int, 10) into v_limit from public.system_settings where key = 'plan_limits';
  v_limit := coalesce(v_limit, 10);

  insert into public.usage_records (user_id, day, message_count) values (p_user, v_day, 0)
  on conflict (user_id, day) do nothing;

  update public.usage_records
     set message_count = message_count + 1, updated_at = now()
   where user_id = p_user and day = v_day and message_count < v_limit
  returning message_count into v_used;

  if v_used is null then
    select message_count into v_used from public.usage_records where user_id = p_user and day = v_day;
    return jsonb_build_object('allowed', false, 'plan', v_plan, 'used', v_used, 'daily_limit', v_limit);
  end if;
  return jsonb_build_object('allowed', true, 'plan', v_plan, 'used', v_used, 'daily_limit', v_limit);
end $$;

-- Devolve 1 mensagem quando a IA falha (o usuário não é cobrado por erro).
create or replace function public.refund_message(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update public.usage_records
     set message_count = greatest(message_count - 1, 0), updated_at = now()
   where user_id = p_user and day = (now() at time zone 'America/Sao_Paulo')::date;
$$;

-- Status do usuário logado (usado no painel).
create or replace function public.my_status()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_uid   uuid := auth.uid();
  v_plan  text;
  v_limits jsonb;
  v_used  int;
  v_sub   record;
begin
  if v_uid is null then raise exception 'não autenticado'; end if;
  v_plan := public.effective_plan(v_uid);
  select value into v_limits from public.system_settings where key = 'plan_limits';
  select coalesce(message_count,0) into v_used from public.usage_records
    where user_id = v_uid and day = (now() at time zone 'America/Sao_Paulo')::date;
  select * into v_sub from public.subscriptions where user_id = v_uid and status <> 'pending'
    order by updated_at desc limit 1;
  return jsonb_build_object(
    'plan', v_plan,
    'daily_limit', coalesce((v_limits->>v_plan)::int, 10),
    'used_today', coalesce(v_used, 0),
    'subscription_status', case
        when v_sub.id is null then null
        when v_sub.status = 'active' and v_sub.current_period_end is not null
             and v_sub.current_period_end < now() - interval '3 days' then 'expired'
        else v_sub.status end,
    'current_period_end', v_sub.current_period_end,
    'plan_limits', v_limits
  );
end $$;

-- ---------- RLS ----------
alter table public.profiles       enable row level security;
alter table public.conversations  enable row level security;
alter table public.messages       enable row level security;
alter table public.subscriptions  enable row level security;
alter table public.usage_records  enable row level security;
alter table public.system_settings enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles for select using (auth.uid() = id);
drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

drop policy if exists conv_select_own on public.conversations;
create policy conv_select_own on public.conversations for select using (auth.uid() = user_id);
drop policy if exists conv_insert_own on public.conversations;
create policy conv_insert_own on public.conversations for insert with check (auth.uid() = user_id);
drop policy if exists conv_update_own on public.conversations;
create policy conv_update_own on public.conversations for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists conv_delete_own on public.conversations;
create policy conv_delete_own on public.conversations for delete using (auth.uid() = user_id);

drop policy if exists msg_select_own on public.messages;
create policy msg_select_own on public.messages for select using (auth.uid() = user_id);

drop policy if exists sub_select_own on public.subscriptions;
create policy sub_select_own on public.subscriptions for select using (auth.uid() = user_id);

drop policy if exists usage_select_own on public.usage_records;
create policy usage_select_own on public.usage_records for select using (auth.uid() = user_id);
-- system_settings: sem políticas = ninguém acessa pelo navegador (só Edge Functions com service_role).

-- ---------- PRIVILÉGIOS (defesa em profundidade) ----------
revoke all on all tables in schema public from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (full_name) on public.profiles to authenticated;          -- usuário NUNCA altera role/is_active
grant select, insert, delete on public.conversations to authenticated;
grant update (title) on public.conversations to authenticated;
grant select on public.messages to authenticated;                      -- mensagens só são gravadas pela Edge Function
grant select on public.subscriptions, public.usage_records to authenticated;

revoke execute on function public.consume_message(uuid), public.refund_message(uuid), public.effective_plan(uuid) from public, anon, authenticated;
grant  execute on function public.consume_message(uuid), public.refund_message(uuid), public.effective_plan(uuid) to service_role;
revoke execute on function public.my_status() from public, anon;
grant  execute on function public.my_status() to authenticated;

-- =====================================================================
-- Depois de criar sua conta no site, torne-se administrador rodando (troque o e-mail):
--   update public.profiles set role = 'admin' where email = 'seu@email.com';
-- =====================================================================
