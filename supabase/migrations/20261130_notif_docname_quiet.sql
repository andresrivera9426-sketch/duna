-- 1.1.1 · Notificaciones: nombre del documento en el aviso + "Modo descanso" (horas sin avisos de mensajes; las llamadas sí suenan)
create table if not exists public.quiet_hours (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  start_min int not null default 1350 check (start_min between 0 and 1439),  -- 22:30
  end_min int not null default 390 check (end_min between 0 and 1439),       -- 06:30
  tz text not null default 'America/Bogota',
  updated_at timestamptz not null default now()
);
alter table public.quiet_hours enable row level security;
drop policy if exists quiet_own on public.quiet_hours;
create policy quiet_own on public.quiet_hours for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function private.in_quiet(p_user uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce((select case when q.start_min <= q.end_min then m between q.start_min and q.end_min - 1 else m >= q.start_min or m < q.end_min end
    from public.quiet_hours q,
    lateral (select (extract(hour from now() at time zone q.tz) * 60 + extract(minute from now() at time zone q.tz))::int m) x
    where q.user_id = p_user and q.enabled), false)
$$;

create or replace function private.push_text(msg public.messages) returns text language sql immutable set search_path to '' as $$
  select case when msg.enc is not null or msg.view_once then null
    when msg.kind = 'document' and coalesce(msg.media->>'name','') <> '' then left(msg.media->>'name', 120) || coalesce(nullif(' · ' || nullif(msg.body, ''), ' · '), '')
    else left(msg.body, 180) end
$$;

create or replace function public.push_targets(p_kind text, p_id uuid)
 returns table(sub_id bigint, endpoint text, p256dh text, auth text, payload jsonb)
 language plpgsql stable security definer set search_path to ''
as $function$
declare msg public.messages; ch public.chats; cl public.calls; sender public.profiles;
begin
  if p_kind = 'msg' then
    select * into msg from public.messages where id = p_id;
    if msg.id is null or msg.sender_id is null or msg.kind = 'system' then return; end if;
    select * into ch from public.chats where id = msg.chat_id;
    if ch.type in ('channel','community') then return; end if;
    select * into sender from public.profiles where id = msg.sender_id;
    return query
      select s.id, s.endpoint, s.p256dh, s.auth, jsonb_build_object(
        't', 'msg', 'chat', ch.id, 'ct', ch.type, 'uid', m.user_id,
        'title', case when ch.type = 'direct' then sender.display_name else coalesce(ch.title, 'Grupo') end,
        'from', sender.display_name, 'kind', msg.kind, 'vo', msg.view_once,
        'body', private.push_text(msg),
        'fname', case when msg.enc is null and msg.kind = 'document' then left(msg.media->>'name', 120) end,
        'fwd', coalesce(msg.forwarded, false),
        'enc', case when msg.enc is not null and pg_column_size(msg.enc) < 2500 then msg.enc end,
        'pub', case when msg.enc is not null then sender.pub_key end,
        'mid', msg.id)
      from public.chat_members m join public.push_subscriptions s on s.user_id = m.user_id
      left join public.chat_prefs p on p.chat_id = m.chat_id and p.user_id = m.user_id
      where m.chat_id = ch.id and m.user_id <> msg.sender_id
        and (p.muted_until is null or p.muted_until < now())
        and not private.in_quiet(m.user_id)
        and not private.is_blocked_between(m.user_id, msg.sender_id);
  elsif p_kind = 'call' then
    select * into cl from public.calls where id = p_id;
    if cl.id is null or cl.status <> 'ringing' then return; end if;
    select * into ch from public.chats where id = cl.chat_id;
    select * into sender from public.profiles where id = cl.caller_id;
    return query
      select s.id, s.endpoint, s.p256dh, s.auth, jsonb_build_object('t', 'call', 'chat', ch.id, 'ct', ch.type, 'uid', m.user_id, 'call', cl.id, 'kind', cl.kind,
        'title', case when ch.type = 'direct' then sender.display_name else coalesce(ch.title, 'Grupo') end, 'from', sender.display_name)
      from public.chat_members m join public.push_subscriptions s on s.user_id = m.user_id
      where m.chat_id = ch.id and m.user_id <> cl.caller_id and not private.is_blocked_between(m.user_id, cl.caller_id);
  end if;
end $function$;

create or replace function public.native_targets(p_kind text, p_id uuid)
 returns table(device_id uuid, topic text, key text, fcm_token text, payload jsonb)
 language plpgsql stable security definer set search_path to ''
as $function$
declare msg public.messages; ch public.chats; cl public.calls; sender public.profiles;
begin
  if p_kind = 'msg' then
    select * into msg from public.messages where id = p_id;
    if msg.id is null or msg.sender_id is null or msg.kind = 'system' then return; end if;
    select * into ch from public.chats where id = msg.chat_id;
    if ch.type in ('channel','community') then return; end if;
    select * into sender from public.profiles where id = msg.sender_id;
    return query
      select d.id, d.topic, d.key, d.fcm_token, jsonb_build_object(
        't', 'msg', 'chat', ch.id, 'ct', ch.type, 'uid', m.user_id,
        'title', case when ch.type = 'direct' then sender.display_name else coalesce(ch.title, 'Grupo') end,
        'from', sender.display_name, 'kind', msg.kind, 'vo', msg.view_once,
        'body', private.push_text(msg),
        'enc', case when msg.enc is not null and pg_column_size(msg.enc) < 2500 then msg.enc end,
        'mid', msg.id, 'at', extract(epoch from msg.created_at)::bigint)
      from public.chat_members m join public.native_devices d on d.user_id = m.user_id
      left join public.chat_prefs p on p.chat_id = m.chat_id and p.user_id = m.user_id
      where m.chat_id = ch.id and m.user_id <> msg.sender_id
        and (p.muted_until is null or p.muted_until < now())
        and not private.in_quiet(m.user_id)
        and not private.is_blocked_between(m.user_id, msg.sender_id);
  elsif p_kind = 'call' then
    select * into cl from public.calls where id = p_id;
    if cl.id is null or cl.status <> 'ringing' then return; end if;
    select * into ch from public.chats where id = cl.chat_id;
    select * into sender from public.profiles where id = cl.caller_id;
    return query
      select d.id, d.topic, d.key, d.fcm_token, jsonb_build_object('t', 'call', 'chat', ch.id, 'ct', ch.type, 'uid', m.user_id,
        'call', cl.id, 'kind', cl.kind, 'at', extract(epoch from cl.created_at)::bigint,
        'title', case when ch.type = 'direct' then sender.display_name else coalesce(ch.title, 'Grupo') end, 'from', sender.display_name)
      from public.chat_members m join public.native_devices d on d.user_id = m.user_id
      where m.chat_id = ch.id and m.user_id <> cl.caller_id and not private.is_blocked_between(m.user_id, cl.caller_id);
  end if;
end $function$;
