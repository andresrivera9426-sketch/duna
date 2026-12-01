-- Límite de la prueba de notificaciones desde Ajustes (1 cada 20 s por persona), persistente entre instancias de la función push
create table if not exists public.push_selftest (user_id uuid primary key references auth.users(id) on delete cascade, at timestamptz not null default now());
alter table public.push_selftest enable row level security; -- sin políticas: solo la función (service role) lee y escribe
