-- MATI · acompañante de DUNA (v121). Memoria a largo plazo por persona: perfil (rol, resumen rodante), mensajes,
-- recuerdos, historial de ánimo y tareas/recordatorios. RLS: cada persona solo ve y borra lo suyo.
-- Lo escribe la función `mati` (service_role); la persona puede leer, borrar, cambiar su rol/ajustes y marcar/añadir tareas.
create table if not exists public.mati_profile (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  role text not null default 'compania' check (role in ('compania', 'amigo')),
  call_me text check (char_length(call_me) <= 40),
  summary text not null default '' check (char_length(summary) <= 4000),
  summarized_upto bigint not null default 0,
  mood text check (char_length(mood) <= 30),
  checkins boolean not null default true,
  last_checkin text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.mati_msgs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  r text not null check (r in ('u', 'm')),
  t text not null check (char_length(t) <= 6000),
  role text, mood text, kind text not null default 'chat',
  at timestamptz not null default now()
);
create index if not exists mati_msgs_user on public.mati_msgs(user_id, id desc);
create table if not exists public.mati_memory (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  k text not null default 'dato' check (k in ('dato', 'gusto', 'persona', 'meta', 'fecha', 'estilo')),
  t text not null check (char_length(t) <= 400),
  at timestamptz not null default now()
);
create index if not exists mati_memory_user on public.mati_memory(user_id, id desc);
create table if not exists public.mati_mood (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  mood text not null check (char_length(mood) <= 30),
  note text check (char_length(note) <= 200),
  at timestamptz not null default now()
);
create index if not exists mati_mood_user on public.mati_mood(user_id, id desc);
create table if not exists public.mati_tasks (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 1 and 300),
  due_at timestamptz,
  remind boolean not null default true,
  done_at timestamptz,
  notified_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists mati_tasks_user on public.mati_tasks(user_id, done_at, due_at);
create index if not exists mati_tasks_due on public.mati_tasks(due_at) where done_at is null and notified_at is null and remind;

alter table public.mati_profile enable row level security;
alter table public.mati_msgs enable row level security;
alter table public.mati_memory enable row level security;
alter table public.mati_mood enable row level security;
alter table public.mati_tasks enable row level security;

drop policy if exists mati_profile_own on public.mati_profile;
create policy mati_profile_own on public.mati_profile for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists mati_msgs_sel on public.mati_msgs; drop policy if exists mati_msgs_del on public.mati_msgs;
create policy mati_msgs_sel on public.mati_msgs for select to authenticated using (user_id = (select auth.uid()));
create policy mati_msgs_del on public.mati_msgs for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists mati_memory_sel on public.mati_memory; drop policy if exists mati_memory_del on public.mati_memory;
create policy mati_memory_sel on public.mati_memory for select to authenticated using (user_id = (select auth.uid()));
create policy mati_memory_del on public.mati_memory for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists mati_mood_sel on public.mati_mood; drop policy if exists mati_mood_del on public.mati_mood;
create policy mati_mood_sel on public.mati_mood for select to authenticated using (user_id = (select auth.uid()));
create policy mati_mood_del on public.mati_mood for delete to authenticated using (user_id = (select auth.uid()));
drop policy if exists mati_tasks_own on public.mati_tasks;
drop policy if exists mati_tasks_sel on public.mati_tasks; drop policy if exists mati_tasks_ins on public.mati_tasks; drop policy if exists mati_tasks_upd on public.mati_tasks; drop policy if exists mati_tasks_del on public.mati_tasks;
create policy mati_tasks_sel on public.mati_tasks for select to authenticated using (user_id = (select auth.uid()));
create policy mati_tasks_ins on public.mati_tasks for insert to authenticated with check (user_id = (select auth.uid()));
create policy mati_tasks_upd on public.mati_tasks for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy mati_tasks_del on public.mati_tasks for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.mati_profile, public.mati_msgs, public.mati_memory, public.mati_mood, public.mati_tasks from anon, authenticated;
grant select, insert, delete on public.mati_profile to authenticated;
grant update (role, call_me, checkins, updated_at) on public.mati_profile to authenticated;
grant select, delete on public.mati_msgs, public.mati_memory, public.mati_mood to authenticated;
grant select, insert, delete on public.mati_tasks to authenticated;
grant update (title, due_at, remind, done_at, notified_at) on public.mati_tasks to authenticated;

-- Recordatorios: cada minuto, si hay alguno vencido sin avisar, se despierta la función `mati` (modo tick) con el secreto del servidor.
-- Casi siempre no hace nada (un índice parcial lo resuelve sin leer la tabla).
create or replace function private.mati_tick() returns void
language plpgsql security definer set search_path = '' as $$
declare sec text;
begin
  if not exists (select 1 from public.mati_tasks where done_at is null and notified_at is null and remind and due_at <= now() and due_at > now() - interval '1 day') then return; end if;
  select v into sec from private.app_config where k = 'push_secret';
  if sec is null then return; end if;
  perform net.http_post(
    url := 'https://jvaepilcxwnfssbxneiu.supabase.co/functions/v1/mati',
    body := jsonb_build_object('mode', 'tick'),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-duna-secret', sec),
    timeout_milliseconds := 20000);
exception when others then return;
end $$;
revoke execute on function private.mati_tick() from public, anon, authenticated;
select cron.unschedule(jobid) from cron.job where jobname = 'duna-mati';
select cron.schedule('duna-mati', '* * * * *', $$select private.mati_tick()$$);
