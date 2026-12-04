-- Tu Negocio en Línea HN — versión 3.5: plan Gratis sin vencimiento, orden por plan, ubicación completa,
-- logo en el registro y cuentas de compradores (App para todos).
-- Supabase (proyecto tu-negocio-en-linea) > SQL Editor > New query > pegar todo > Run.
-- Se puede ejecutar más de una vez sin dañar nada. Necesita los de la 3.4.

-- ===========================================================================
-- 1) Ubicación completa del negocio: país, departamento o provincia, municipio o ciudad y aldea
--    (en Honduras también se guarda el municipio de la lista, municipio_id, como antes)
-- ===========================================================================
alter table public.clientes add column if not exists pais text not null default 'Honduras';
alter table public.clientes add column if not exists region text not null default '';
alter table public.clientes add column if not exists ciudad text not null default '';
alter table public.clientes add column if not exists aldea text not null default '';
alter table public.tiendas add column if not exists pais text not null default 'Honduras';
alter table public.tiendas add column if not exists region text not null default '';
alter table public.tiendas add column if not exists ciudad text not null default '';
alter table public.tiendas add column if not exists aldea text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'clientes_ubicacion_check') then
    alter table public.clientes add constraint clientes_ubicacion_check
      check (char_length(pais) <= 60 and char_length(region) <= 60 and char_length(ciudad) <= 60 and char_length(aldea) <= 80);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tiendas_ubicacion_check') then
    alter table public.tiendas add constraint tiendas_ubicacion_check
      check (char_length(pais) <= 60 and char_length(region) <= 60 and char_length(ciudad) <= 60 and char_length(aldea) <= 80);
  end if;
end $$;

-- Las tiendas de Honduras que ya tienen municipio reciben el texto de su departamento y municipio
update public.clientes c set region = d.nombre, ciudad = m.nombre
  from public.municipios m join public.departamentos d on d.id = m.departamento_id
 where m.id = c.municipio_id and c.region = '' and c.ciudad = '';
update public.tiendas t set region = d.nombre, ciudad = m.nombre
  from public.municipios m join public.departamentos d on d.id = m.departamento_id
 where m.id = t.municipio_id and t.region = '' and t.ciudad = '';

-- ===========================================================================
-- 2) Prioridad por plan: primero el plan más caro, luego los demás pagados y al final los gratis (0).
--    Se calcula sola cuando cambia el plan o el estado del cliente, o el precio de un plan.
--    Es el precio mensual del plan (mínimo 1 si el plan está pagado); gratis o suspendido = 0.
-- ===========================================================================
alter table public.tiendas add column if not exists prioridad integer not null default 0;
create index if not exists tiendas_prioridad_idx on public.tiendas (prioridad desc, id) where activa;
-- El dueño no puede cambiar su prioridad (solo se calcula aquí)
revoke update (prioridad, pais, region, ciudad, aldea) on public.tiendas from anon, authenticated;

create or replace function public.prioridad_plan(p_plan_id bigint, p_estado text)
returns integer
language sql stable security definer set search_path = '' as $$
  select case
           when p_plan_id is null or p_estado not in ('activo', 'prueba') then 0
           else coalesce((select greatest(round(pl.precio_mensual)::integer, 1)
                            from public.planes pl where pl.id = p_plan_id), 0)
         end
$$;
revoke execute on function public.prioridad_plan(bigint, text) from public, anon, authenticated;

create or replace function public.cliente_prioridad()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v integer := public.prioridad_plan(new.plan_id, new.estado);
begin
  if tg_op = 'UPDATE' and old.tienda_id is distinct from new.tienda_id and old.tienda_id is not null then
    update public.tiendas set prioridad = 0 where id = old.tienda_id and prioridad <> 0;
  end if;
  if new.tienda_id is not null then
    update public.tiendas set prioridad = v where id = new.tienda_id and prioridad <> v;
  end if;
  return null;
end $$;
revoke execute on function public.cliente_prioridad() from public, anon, authenticated;
drop trigger if exists cliente_prioridad on public.clientes;
create trigger cliente_prioridad after insert or update of plan_id, estado, tienda_id on public.clientes
  for each row execute function public.cliente_prioridad();

create or replace function public.plan_prioridad()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.tiendas t set prioridad = public.prioridad_plan(c.plan_id, c.estado)
    from public.clientes c
   where c.tienda_id = t.id and c.plan_id = new.id
     and t.prioridad <> public.prioridad_plan(c.plan_id, c.estado);
  return null;
end $$;
revoke execute on function public.plan_prioridad() from public, anon, authenticated;
drop trigger if exists plan_prioridad on public.planes;
create trigger plan_prioridad after update of precio_mensual on public.planes
  for each row execute function public.plan_prioridad();

-- ===========================================================================
-- 3) Plan Gratis sin vencimiento: los que se registraron solos y estaban "en prueba"
--    (sin plan, sin licencia de Freemius y sin publicar) pasan a Gratis: tienda pública con 5 productos.
-- ===========================================================================
update public.clientes
   set estado = 'activo', limite_personalizado = 5, actualizado_en = now()
 where registro_propio and plan_id is null and fs_license_id is null and estado = 'suspendido';
update public.tiendas t
   set activa = true, nombre_plan = 'Gratis', limite_productos = 5
  from public.clientes c
 where c.tienda_id = t.id and c.registro_propio and c.plan_id is null and c.fs_license_id is null
   and c.estado = 'activo' and (not t.activa or t.nombre_plan <> 'Gratis');

-- Prioridad de todas las tiendas que ya existen
update public.tiendas t set prioridad = public.prioridad_plan(c.plan_id, c.estado)
  from public.clientes c
 where c.tienda_id = t.id and t.prioridad <> public.prioridad_plan(c.plan_id, c.estado);

-- ===========================================================================
-- 4) Compradores (App para todos): sus datos de entrega, para llenar solos el pedido en cualquier tienda.
--    Cada comprador ve y cambia solo los suyos. La tienda y el delivery los reciben dentro del pedido.
-- ===========================================================================
create table if not exists public.compradores (
  user_id uuid primary key references auth.users (id) on delete cascade,
  nombres text not null check (char_length(nombres) between 1 and 80),
  apellidos text not null default '' check (char_length(apellidos) <= 80),
  codigo_pais text not null default '504' check (codigo_pais ~ '^[0-9]{1,4}$'),
  celular text not null default '' check (celular ~ '^[0-9]{0,14}$'),
  pais text not null default 'Honduras' check (char_length(pais) <= 60),
  region text not null default '' check (char_length(region) <= 60),
  ciudad text not null default '' check (char_length(ciudad) <= 60),
  municipio_id bigint references public.municipios (id) on delete set null,
  aldea text not null default '' check (char_length(aldea) <= 80),
  direccion text not null default '' check (char_length(direccion) <= 200),
  referencia text not null default '' check (char_length(referencia) <= 200),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists compradores_municipio_idx on public.compradores (municipio_id);

alter table public.compradores enable row level security;
revoke all on public.compradores from anon;
grant select, insert, update, delete on public.compradores to authenticated;
drop policy if exists "comprador ve lo suyo" on public.compradores;
create policy "comprador ve lo suyo" on public.compradores
  for select to authenticated using (user_id = (select auth.uid()) or (select public.es_admin_panel()));
drop policy if exists "comprador guarda lo suyo" on public.compradores;
create policy "comprador guarda lo suyo" on public.compradores
  for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "comprador cambia lo suyo" on public.compradores;
create policy "comprador cambia lo suyo" on public.compradores
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "comprador borra lo suyo" on public.compradores;
create policy "comprador borra lo suyo" on public.compradores
  for delete to authenticated using (user_id = (select auth.uid()));

-- ===========================================================================
-- 5) Lista pública de tiendas (sitio.com/tiendas) en orden de plan
-- ===========================================================================
drop function if exists public.directorio_tiendas();
create or replace function public.directorio_tiendas()
returns table (
  id bigint, slug text, nombre text, logo_url text, color_principal text, color_encabezado text,
  tipo_negocio_id bigint, tipo_negocio_otro text, municipio_id bigint, productos bigint, prioridad integer
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.slug, t.nombre_tienda, t.logo_url, t.color_principal, t.color_encabezado,
         t.tipo_negocio_id, t.tipo_negocio_otro, t.municipio_id,
         (select count(*) from public.productos p where p.tienda_id = t.id), t.prioridad
    from public.tiendas t
   where t.activa
   order by t.prioridad desc, t.nombre_tienda, t.id;
$$;
revoke execute on function public.directorio_tiendas() from public;
grant execute on function public.directorio_tiendas() to anon, authenticated;

-- Buscador de productos de /tiendas: primero las tiendas de plan más alto, luego el precio más bajo.
create or replace function public.directorio_buscar(p_texto text, p_tiendas bigint[] default null, p_limite integer default 60)
returns table (id bigint, tienda_id bigint, nombre text, precio numeric, imagen_mini_url text, imagen_url text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.tienda_id, p.nombre, p.precio, p.imagen_mini_url, p.imagen_url
    from public.productos p
    join public.tiendas t on t.id = p.tienda_id and t.activa
   where char_length(btrim(translate(coalesce(p_texto, ''), '%_\', '   '))) >= 2
     and p.nombre_busqueda like '%' || btrim(translate(public.texto_busqueda(p_texto), '%_\', '   ')) || '%'
     and (p_tiendas is null or p.tienda_id = any (p_tiendas))
   order by t.prioridad desc, p.precio asc nulls last, p.id
   limit least(greatest(coalesce(p_limite, 60), 1), 60);
$$;
revoke execute on function public.directorio_buscar(text, bigint[], integer) from public;
grant execute on function public.directorio_buscar(text, bigint[], integer) to anon, authenticated;

-- ===========================================================================
-- 6) App para todos: las tiendas llegan con su prioridad y su ubicación escrita
-- ===========================================================================
create or replace function public.app_datos(p_desde timestamptz default null)
returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_completo boolean := p_desde is null or p_desde < now() - interval '85 days';
  -- 5 minutos de margen por si una fila se guardó justo durante la llamada anterior
  v_desde timestamptz := case when v_completo then '-infinity'::timestamptz else p_desde - interval '5 minutes' end;
  v_hoy date := (now() at time zone 'America/Tegucigalpa')::date;
begin
  return jsonb_build_object(
    'version', 1,
    'ahora', now(),
    'hoy', v_hoy,
    'completo', v_completo,

    'tipos_negocio', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'nombre', t.nombre, 'color_principal', t.color_principal,
               'color_encabezado', t.color_encabezado, 'titulo_portada', t.titulo_portada,
               'texto_portada', t.texto_portada, 'texto_buscador', t.texto_buscador,
               'categorias', t.categorias, 'medida_palabra', t.medida_palabra,
               'medida_grupos', t.medida_grupos, 'orden', t.orden) order by t.orden, t.id)
        from public.tipos_negocio t where t.activo), '[]'::jsonb),

    'departamentos', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'nombre', d.nombre) order by d.nombre)
        from public.departamentos d), '[]'::jsonb),

    'municipios', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'departamento_id', m.departamento_id, 'nombre', m.nombre)
                       order by m.departamento_id, m.nombre)
        from public.municipios m), '[]'::jsonb),

    -- Todas las tiendas activas (la App borra las que no estén aquí)
    'tiendas_ids', coalesce((
      select jsonb_agg(t.id order by t.id) from public.tiendas t where t.activa), '[]'::jsonb),

    -- 3.5: prioridad de TODAS las tiendas activas (es poco), así el orden por plan
    -- se corrige aunque la tienda no haya cambiado: {"12": 800, "15": 250}. Las gratis no salen (0).
    'prioridades', coalesce((
      select jsonb_object_agg(t.id::text, t.prioridad) from public.tiendas t
       where t.activa and t.prioridad > 0), '{}'::jsonb),

    -- Tiendas cuyo plan muestra publicidad (Básico y Pro, o lo que marques en Planes)
    'tiendas_con_publicidad', coalesce((
      select jsonb_agg(t.id order by t.id)
        from public.tiendas t
       where t.activa
         and exists (select 1 from public.clientes c join public.planes pl on pl.id = c.plan_id
                      where c.tienda_id = t.id and pl.con_publicidad)), '[]'::jsonb),

    -- Tiendas activas que cambiaron
    'tiendas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', t.id, 'slug', t.slug, 'dominio', t.dominio, 'nombre', t.nombre_tienda,
               'logo_url', t.logo_url, 'codigo_pais', t.codigo_pais, 'celular', t.celular,
               'tipo_negocio_id', t.tipo_negocio_id, 'tipo_negocio_otro', t.tipo_negocio_otro,
               'color_principal', t.color_principal, 'color_encabezado', t.color_encabezado,
               'color_portada', t.color_portada, 'titulo_portada', t.titulo_portada,
               'texto_portada', t.texto_portada, 'texto_buscador', t.texto_buscador,
               'banner_url', t.banner_url, 'banners_url', t.banners_url, 'banners_movil_url', t.banners_movil_url,
               'municipio_id', t.municipio_id, 'direccion', t.direccion,
               'ofrece_mototaxi', t.ofrece_mototaxi, 'actualizado_en', t.actualizado_en,
               -- 3.5: orden por plan y ubicación escrita (país, departamento o provincia, ciudad y aldea)
               'prioridad', t.prioridad, 'pais', t.pais, 'region', t.region,
               'ciudad', t.ciudad, 'aldea', t.aldea) order by t.prioridad desc, t.id)
        from public.tiendas t
       where t.activa and t.actualizado_en > v_desde), '[]'::jsonb),

    -- Categorías de las tiendas activas que cambiaron
    'categorias', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'tienda_id', c.tienda_id, 'nombre', c.nombre) order by c.id)
        from public.categorias c join public.tiendas t on t.id = c.tienda_id and t.activa
       where c.actualizado_en > v_desde), '[]'::jsonb),

    -- Cuántos productos cambiaron (para saber cuántas páginas pedir a app_productos)
    'productos_cambiados', (
      select count(*) from public.productos p join public.tiendas t on t.id = p.tienda_id and t.activa
       where p.actualizado_en > v_desde),

    -- Mototaxistas visibles: activos, aceptaron publicar y al día con su pago.
    -- ocupado_hasta: si es mayor que la hora actual, está Ocupado.
    'mototaxistas_ids', coalesce((
      select jsonb_agg(m.id order by m.id) from public.mototaxistas m
       where m.activo and m.acepto_publicar and m.municipio_id is not null
         and m.pagado_hasta >= v_hoy), '[]'::jsonb),
    'mototaxistas', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', m.id, 'codigo', m.codigo, 'nombre', m.nombre, 'codigo_pais', m.codigo_pais,
               'celular', m.celular, 'direccion', m.direccion, 'numero_mototaxi', m.numero_mototaxi,
               'foto_url', m.foto_url, 'foto_moto_url', m.foto_moto_url,
               'municipio_id', m.municipio_id, 'municipios_extra', m.municipios_extra,
               'ocupado_hasta', case when m.ocupado_hasta > now() then m.ocupado_hasta end) order by m.id)
        from public.mototaxistas m
       where m.activo and m.acepto_publicar and m.municipio_id is not null
         and m.pagado_hasta >= v_hoy
         and m.actualizado_en > v_desde), '[]'::jsonb),

    -- Anuncios vigentes hoy (sorteos y premios). tiendas vacío = salen en todas.
    'anuncios', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', a.id, 'titulo', a.titulo, 'texto', a.texto, 'imagenes', a.imagenes,
               'video_url', a.video_url, 'boton_texto', a.boton_texto, 'boton_url', a.boton_url,
               'tiendas', a.tiendas, 'orden', a.orden, 'termina', a.termina) order by a.orden, a.id)
        from public.anuncios a
       where a.activo
         and (a.inicia is null or a.inicia <= v_hoy)
         and (a.termina is null or a.termina >= v_hoy)), '[]'::jsonb),

    -- Publicidad vigente hoy. La App aplica las mismas reglas que publicidad_de_tienda:
    -- solo en tiendas_con_publicidad, nunca en la tienda que se anuncia, nunca en tiendas
    -- del mismo tipo de negocio y, si tiene municipio, solo en ese municipio.
    'publicidad', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'anunciante_tienda_id', p.anunciante_tienda_id,
               'anunciante_nombre', p.anunciante_nombre, 'tipo_negocio_id', p.tipo_negocio_id,
               'tipo_negocio_otro', p.tipo_negocio_otro, 'titulo', p.titulo, 'texto', p.texto,
               'imagen_url', p.imagen_url, 'enlace_url', p.enlace_url, 'boton_texto', p.boton_texto,
               'municipio_id', p.municipio_id, 'slug', an.slug, 'dominio', an.dominio) order by p.id desc)
        from public.publicidad p
        left join public.tiendas an on an.id = p.anunciante_tienda_id
       where p.activo
         and (p.inicia is null or p.inicia <= v_hoy)
         and (p.termina is null or p.termina >= v_hoy)
         and (p.anunciante_tienda_id is null or an.activa)), '[]'::jsonb),

    -- Lo borrado desde la última vez (vacío en una descarga completa)
    'borrados', case when v_completo then '{}'::jsonb else coalesce((
      select jsonb_object_agg(x.tabla, x.ids)
        from (select b.tabla, jsonb_agg(distinct b.registro_id) as ids
                from public.app_borrados b
               where b.borrado_en > v_desde
               group by b.tabla) x), '{}'::jsonb) end
  );
end $$;
revoke execute on function public.app_datos(timestamptz) from public;
grant execute on function public.app_datos(timestamptz) to anon, authenticated;
-- Que la API vea las columnas, la tabla y las funciones nuevas al momento
notify pgrst, 'reload schema';

-- Revisa el orden (las de plan más alto primero; las gratis con prioridad 0 al final):
select t.nombre_tienda, t.nombre_plan, t.prioridad, t.activa from public.tiendas t order by t.prioridad desc, t.nombre_tienda limit 50;
