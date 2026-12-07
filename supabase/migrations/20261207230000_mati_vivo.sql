-- MATI v122 («MATI en vivo»): memoria de temas (episodios para retomar días después), memoria editable por la persona
-- y fuentes citadas en los mensajes. RLS: cada persona solo ve y cambia lo suyo.
create table if not exists public.mati_topics (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  t text not null check (char_length(t) between 2 and 300),
  follow_at timestamptz,
  status text not null default 'abierto' check (status in ('abierto', 'cerrado')),
  outcome text check (char_length(outcome) <= 300),
  asked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists mati_topics_user on public.mati_topics(user_id, status, id desc);
alter table public.mati_topics enable row level security;
drop policy if exists mati_topics_sel on public.mati_topics; drop policy if exists mati_topics_ins on public.mati_topics;
drop policy if exists mati_topics_upd on public.mati_topics; drop policy if exists mati_topics_del on public.mati_topics;
create policy mati_topics_sel on public.mati_topics for select to authenticated using (user_id = (select auth.uid()));
create policy mati_topics_ins on public.mati_topics for insert to authenticated with check (user_id = (select auth.uid()));
create policy mati_topics_upd on public.mati_topics for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy mati_topics_del on public.mati_topics for delete to authenticated using (user_id = (select auth.uid()));
revoke all on public.mati_topics from anon, authenticated;
grant select, insert, delete on public.mati_topics to authenticated;
grant update (t, follow_at, status, outcome, updated_at) on public.mati_topics to authenticated;

-- Memoria editable desde Ajustes (añadir y corregir recuerdos)
alter table public.mati_memory alter column user_id set default auth.uid();
drop policy if exists mati_memory_ins on public.mati_memory; drop policy if exists mati_memory_upd on public.mati_memory;
create policy mati_memory_ins on public.mati_memory for insert to authenticated with check (user_id = (select auth.uid()));
create policy mati_memory_upd on public.mati_memory for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
grant insert (user_id, k, t) on public.mati_memory to authenticated;
grant update (k, t) on public.mati_memory to authenticated;
-- el resumen también lo puede corregir la persona
grant update (summary) on public.mati_profile to authenticated;

-- Fuentes citadas (clima, noticias, Wikipedia…) y mensajes hablados en modo llamada
alter table public.mati_msgs add column if not exists src jsonb;
alter table public.mati_msgs add column if not exists voz boolean not null default false;
