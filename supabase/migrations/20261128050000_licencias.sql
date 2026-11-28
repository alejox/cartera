-- Licencias, planes, prueba y novedades.
-- Los clientes no pueden crear ni modificar licencias: eso lo hacen solo las
-- Edge Functions con la service role. RLS en todas las tablas.

-- Perfil de cada cuenta (dueño de licencias).
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nombre text,
  email text,
  idioma text not null default 'es',
  creado_en timestamptz not null default now()
);

-- Planes: precios y funciones se cambian aquí, nunca en el código.
create table public.plans (
  id text primary key,                         -- 'prueba', 'mensual', 'anual'
  nombre text not null,
  precio_usd numeric(10,2) not null default 0,
  intervalo text not null check (intervalo in ('prueba','mes','año','unico')),
  dias int not null,                           -- 7, 30, 365
  max_dispositivos int not null default 4,
  funciones text[] not null default '{}',      -- p. ej. {difusion,programados,kanban,bot}
  activo boolean not null default true,
  orden int not null default 0
);

create table public.licenses (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique,                  -- formato CART-XXXX-XXXX-XXXX
  plan_id text not null references public.plans,
  owner_id uuid references auth.users on delete set null,
  negocio_id uuid references public.negocios on delete set null,
  wa_number text,                              -- se fija en la primera activación
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  status text not null default 'activa' check (status in ('activa','vencida','suspendida','revocada')),
  max_devices int not null default 4,
  origen_pago text,                            -- referencia del pago (pasarela, fase posterior)
  creado_en timestamptz not null default now()
);
create index licenses_owner on public.licenses (owner_id);
create index licenses_numero on public.licenses (wa_number);

create table public.license_devices (
  id uuid primary key default gen_random_uuid(),
  license_id uuid not null references public.licenses on delete cascade,
  wa_number text not null,
  device_fingerprint text not null,
  nombre text,                                 -- "Chrome en Mac", para reconocerlo al desvincular
  creado_en timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (license_id, device_fingerprint)
);

-- Prueba de 7 días por número de WhatsApp: reinstalar no la reinicia.
create table public.trials (
  wa_number text primary key,
  device_fingerprint text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null
);

create table public.release_notes (
  version text primary key,                    -- '0.4.0'
  publicado_en date not null default current_date,
  titulo text not null,
  cambios jsonb not null default '[]',         -- [{ "es": "...", "en": "..." }]
  importante boolean not null default false
);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.plans enable row level security;
alter table public.licenses enable row level security;
alter table public.license_devices enable row level security;
alter table public.trials enable row level security;
alter table public.release_notes enable row level security;

create policy perfil_propio on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy planes_publicos on public.plans for select to anon, authenticated using (activo);
create policy novedades_publicas on public.release_notes for select to anon, authenticated using (true);

-- El dueño ve sus licencias y sus dispositivos, y puede desvincular dispositivos.
create policy licencias_propias on public.licenses for select to authenticated using (owner_id = (select auth.uid()));
create policy dispositivos_ver on public.license_devices for select to authenticated
  using (exists (select 1 from public.licenses l where l.id = license_id and l.owner_id = (select auth.uid())));
create policy dispositivos_desvincular on public.license_devices for delete to authenticated
  using (exists (select 1 from public.licenses l where l.id = license_id and l.owner_id = (select auth.uid())));
-- trials: sin políticas; solo la Edge Function (service role) los lee y escribe.

-- Adjuntar una licencia comprada a la cuenta pegando la clave.
create or replace function public.adjuntar_licencia(p_clave text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare lic uuid;
begin
  if auth.uid() is null then raise exception 'Debes iniciar sesión'; end if;
  update public.licenses set owner_id = auth.uid()
    where clave = upper(trim(p_clave)) and (owner_id is null or owner_id = auth.uid())
    returning id into lic;
  if lic is null then raise exception 'Clave no válida o ya pertenece a otra cuenta'; end if;
  return lic;
end $$;
revoke execute on function public.adjuntar_licencia(text) from public, anon;
grant execute on function public.adjuntar_licencia(text) to authenticated;

-- Perfil automático al registrarse.
create or replace function privado.crear_perfil() returns trigger
language plpgsql security definer set search_path = ''
as $$ begin
  insert into public.profiles (id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end $$;
revoke execute on function privado.crear_perfil() from public, anon, authenticated;
create trigger crear_perfil after insert on auth.users for each row execute function privado.crear_perfil();

-- Planes iniciales (editables después).
insert into public.plans (id, nombre, precio_usd, intervalo, dias, funciones, orden) values
  ('prueba', 'Prueba', 0, 'prueba', 7, '{todo}', 0),
  ('mensual', 'Mensual', 15, 'mes', 30, '{todo}', 1),
  ('anual', 'Anual', 139, 'año', 365, '{todo}', 2);
