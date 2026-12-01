-- Caché de la cartelera (TMDB): la escribe y lee solo la función descubrir (service role). Sin datos personales.
create table if not exists public.cartelera_cache (key text primary key, data jsonb not null, at timestamptz not null default now());
alter table public.cartelera_cache enable row level security;
