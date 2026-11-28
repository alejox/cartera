-- Llave privada para firmar los tokens de licencia. Vive en un esquema que la
-- API no expone y solo la service role (Edge Functions) puede leerla.
-- El valor se carga aparte (no va en el repositorio):
--   insert into privado.config (clave, valor) values ('llave_licencias', '<JWK privada ES256>');
create table if not exists privado.config (
  clave text primary key,
  valor jsonb not null
);
revoke all on privado.config from public, anon, authenticated;

create or replace function public.llave_licencias()
returns jsonb language sql stable security definer set search_path = ''
as $$ select valor from privado.config where clave = 'llave_licencias' $$;
revoke execute on function public.llave_licencias() from public, anon, authenticated;
grant execute on function public.llave_licencias() to service_role;
