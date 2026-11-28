-- Cartera: esquema multi-negocio.
-- Cada negocio tiene sus miembros; nadie ve datos de un negocio al que no pertenece.

create table if not exists public.negocios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  ajustes jsonb not null default '{}'::jsonb,
  plan text not null default 'gratis',
  creado_en timestamptz not null default now()
);

create table if not exists public.miembros (
  negocio_id uuid not null references public.negocios on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  rol text not null default 'dueno',
  creado_en timestamptz not null default now(),
  primary key (negocio_id, user_id)
);
create index if not exists miembros_usuario on public.miembros (user_id);

create or replace function public.es_miembro(n uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.miembros where negocio_id = n and user_id = (select auth.uid()))
$$;

alter table public.negocios enable row level security;
alter table public.miembros enable row level security;

drop policy if exists negocios_ver on public.negocios;
create policy negocios_ver on public.negocios for select to authenticated using (public.es_miembro(id));
drop policy if exists negocios_editar on public.negocios;
create policy negocios_editar on public.negocios for update to authenticated
  using (public.es_miembro(id)) with check (public.es_miembro(id));
drop policy if exists miembros_ver on public.miembros;
create policy miembros_ver on public.miembros for select to authenticated using (user_id = (select auth.uid()));

-- El plan solo lo cambia el servidor (cobros), nunca el usuario.
revoke update on public.negocios from authenticated;
grant update (nombre, ajustes) on public.negocios to authenticated;

-- Crear un negocio y quedar como dueño, en un solo paso.
create or replace function public.crear_negocio(p_nombre text, p_ajustes jsonb default '{}'::jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare nuevo uuid;
begin
  if auth.uid() is null then
    raise exception 'Debes iniciar sesión';
  end if;
  insert into public.negocios (nombre, ajustes)
    values (coalesce(nullif(trim(p_nombre), ''), 'Mi negocio'), coalesce(p_ajustes, '{}'::jsonb))
    returning id into nuevo;
  insert into public.miembros (negocio_id, user_id, rol) values (nuevo, auth.uid(), 'dueno');
  return nuevo;
end;
$$;
revoke execute on function public.crear_negocio(text, jsonb) from public, anon;
grant execute on function public.crear_negocio(text, jsonb) to authenticated;

create or replace function public.tocar_actualizado()
returns trigger language plpgsql set search_path = ''
as $$ begin new.actualizado_en := now(); return new; end $$;

-- Una tabla por tipo de registro. "datos" guarda el registro completo.
do $$
declare t text;
begin
  foreach t in array array['clientes','proveedores','productos','existencias','ventas','pagos','notas','plantillas','avisos'] loop
    execute format($f$
      create table if not exists public.%1$I (
        negocio_id uuid not null references public.negocios on delete cascade,
        id text not null,
        datos jsonb not null,
        borrado boolean not null default false,
        actualizado_en timestamptz not null default now(),
        primary key (negocio_id, id)
      )$f$, t);
    execute format('create index if not exists %1$I on public.%2$I (negocio_id, actualizado_en)', t || '_cambios', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists miembros_todo on public.%I', t);
    execute format('create policy miembros_todo on public.%I for all to authenticated using (public.es_miembro(negocio_id)) with check (public.es_miembro(negocio_id))', t);
    execute format('drop trigger if exists tocar on public.%I', t);
    execute format('create trigger tocar before update on public.%I for each row execute function public.tocar_actualizado()', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
