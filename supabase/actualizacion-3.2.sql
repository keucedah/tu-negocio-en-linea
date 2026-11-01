-- Tu Negocio en Línea HN — versión 3.2: comisionistas con carnet y precio de la App propia.
-- Supabase (proyecto tu-negocio-en-linea) > SQL Editor > New query > pegar todo > Run.
-- Se puede ejecutar más de una vez sin dañar nada.

-- ===========================================================================
-- 1) Precio de la App Android propia (con el nombre y logo de la tienda), pago único
-- ===========================================================================
alter table public.ajustes_negocio add column if not exists precio_app_propia numeric(10, 2) not null default 3000;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ajustes_precio_app_check') then
    alter table public.ajustes_negocio add constraint ajustes_precio_app_check check (precio_app_propia >= 0);
  end if;
end $$;

-- ===========================================================================
-- 2) Comisionistas (solo tú los registras y los ves completos)
-- ===========================================================================
create table if not exists public.comisionistas (
  id bigint generated always as identity primary key,
  codigo text unique,                                   -- V01, V02… (se pone solo)
  nombre text not null check (char_length(nombre) between 1 and 80),
  identidad text not null default '' check (char_length(identidad) <= 30),
  direccion text not null default '' check (char_length(direccion) <= 200),
  codigo_pais text not null default '504' check (codigo_pais ~ '^[0-9]{1,4}$'),
  celular text not null check (celular ~ '^[0-9]{6,14}$'),
  zona text not null default '' check (char_length(zona) <= 80),
  foto_url text, foto_path text,
  activo boolean not null default true,                 -- false = dado de baja: su carnet ya no es válido
  notas text not null default '' check (char_length(notas) <= 1000),
  token uuid not null default gen_random_uuid() unique, -- va dentro del QR del carnet
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);

create or replace function public.codigo_comisionista()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.codigo is null then
    new.codigo := 'V' || case when new.id < 10 then '0' || new.id::text else new.id::text end;
  end if;
  return new;
end $$;
drop trigger if exists comisionistas_codigo on public.comisionistas;
create trigger comisionistas_codigo before insert on public.comisionistas
  for each row execute function public.codigo_comisionista();

alter table public.comisionistas enable row level security;
drop policy if exists "admin panel comisionistas" on public.comisionistas;
create policy "admin panel comisionistas" on public.comisionistas
  for all to authenticated using ((select public.es_admin_panel())) with check ((select public.es_admin_panel()));
grant select, insert, update, delete on public.comisionistas to authenticated;

-- Verificación del carnet (lo que abre el QR). Solo datos del carnet: nunca identidad, dirección, celular ni notas.
create or replace function public.comisionista_por_token(p_token uuid)
returns table (codigo text, nombre text, foto_url text, zona text, activo boolean, desde date)
language sql stable security definer set search_path = '' as $$
  select c.codigo, c.nombre, c.foto_url, c.zona, c.activo, (c.creado_en at time zone 'America/Tegucigalpa')::date
    from public.comisionistas c
   where c.token = p_token;
$$;
revoke execute on function public.comisionista_por_token(uuid) from public;
grant execute on function public.comisionista_por_token(uuid) to anon, authenticated;

-- Fotos de los comisionistas en la carpeta "comisionistas/" (solo tú las subes)
drop policy if exists "admin sube comisionistas" on storage.objects;
create policy "admin sube comisionistas" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'imagenes' and split_part(name, '/', 1) = 'comisionistas' and (select public.es_admin_panel()));
drop policy if exists "admin actualiza comisionistas" on storage.objects;
create policy "admin actualiza comisionistas" on storage.objects
  for update to authenticated
  using (bucket_id = 'imagenes' and split_part(name, '/', 1) = 'comisionistas' and (select public.es_admin_panel()));
drop policy if exists "admin borra comisionistas" on storage.objects;
create policy "admin borra comisionistas" on storage.objects
  for delete to authenticated
  using (bucket_id = 'imagenes' and split_part(name, '/', 1) = 'comisionistas' and (select public.es_admin_panel()));
drop policy if exists "admin ve comisionistas" on storage.objects;
create policy "admin ve comisionistas" on storage.objects
  for select to authenticated
  using (bucket_id = 'imagenes' and split_part(name, '/', 1) = 'comisionistas' and (select public.es_admin_panel()));

-- Que la API vea la tabla y las columnas nuevas al momento
notify pgrst, 'reload schema';
