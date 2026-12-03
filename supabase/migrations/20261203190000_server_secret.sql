-- Lectura de secretos del Vault solo para el servidor (service_role). La clave de TMDB vive cifrada en vault.secrets
-- (tmdb_read_token / tmdb_api_key); la función descubrir la lee con esta función. Nadie más puede ejecutarla.
create or replace function public.server_secret(p_name text) returns text
language sql security definer set search_path = '' stable as $$
  select decrypted_secret from vault.decrypted_secrets where name = p_name and p_name like 'tmdb\_%' limit 1
$$;
revoke all on function public.server_secret(text) from public, anon, authenticated;
grant execute on function public.server_secret(text) to service_role;
