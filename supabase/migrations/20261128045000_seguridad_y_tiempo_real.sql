-- La función que revisa membresía pasa a un esquema que la API no expone,
-- para que nadie pueda llamarla por /rest/v1/rpc. Las políticas siguen igual.
create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;

alter function public.es_miembro(uuid) set schema privado;
revoke execute on function privado.es_miembro(uuid) from public, anon;
grant execute on function privado.es_miembro(uuid) to authenticated;

-- Los cambios de ajustes del negocio también llegan en tiempo real a otros dispositivos.
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'negocios') then
    alter publication supabase_realtime add table public.negocios;
  end if;
end $$;
