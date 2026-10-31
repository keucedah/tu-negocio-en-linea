-- =====================================================================
-- Tu Negocio en Línea HN · Actualización 3.0
-- Base de datos lista para la App para todos (todas las tiendas en una App).
--
-- 1) Fecha del último cambio (actualizado_en) en tiendas, categorías,
--    productos, mototaxistas, anuncios y publicidad. Se pone sola.
-- 2) Registro de lo que se borra, para que la App lo quite del celular.
-- 3) Funciones públicas para bajar todo de una vez:
--      app_datos(desde)      tipos de negocio, departamentos, municipios,
--                            tiendas, categorías, mototaxistas, anuncios,
--                            publicidad y lo borrado
--      app_productos(desde)  los productos, en páginas de hasta 5,000
--
-- Ejecútalo en el SQL Editor del proyecto "tu-negocio-en-linea"
-- (no en "ferreteria"), DESPUÉS de actualizacion-2.7.sql.
-- Se puede ejecutar más de una vez sin dañar nada.
-- No cambia nada de lo que ya ven el sitio, las Apps de tiendas ni la App
-- del mototaxista.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Fecha del último cambio
-- ---------------------------------------------------------------------
-- tiendas ya tenía la columna; las demás la reciben ahora.
alter table public.categorias   add column if not exists actualizado_en timestamptz not null default now();
alter table public.productos    add column if not exists actualizado_en timestamptz not null default now();
alter table public.mototaxistas add column if not exists actualizado_en timestamptz not null default now();
alter table public.anuncios     add column if not exists actualizado_en timestamptz not null default now();
alter table public.publicidad   add column if not exists actualizado_en timestamptz not null default now();

create index if not exists tiendas_actualizado_idx      on public.tiendas (actualizado_en);
create index if not exists categorias_actualizado_idx   on public.categorias (actualizado_en);
create index if not exists productos_actualizado_idx    on public.productos (actualizado_en);
create index if not exists mototaxistas_actualizado_idx on public.mototaxistas (actualizado_en);

-- Pone la fecha sola al crear o cambiar una fila.
-- Los contadores (veces que eligen a un mototaxista, vistas y clics de la
-- publicidad) se pasan como argumentos del trigger: si solo cambió un
-- contador, la fecha no se mueve y la App no vuelve a bajar esa fila.
create or replace function public.app_marcar_cambio()
returns trigger language plpgsql set search_path = '' as $$
declare
  ignorar text[] := coalesce(tg_argv::text[], '{}') || array['actualizado_en'];
begin
  if tg_op = 'UPDATE'
     and coalesce(current_setting('app.forzar_cambio', true), '') <> '1'
     and (to_jsonb(new) - ignorar) = (to_jsonb(old) - ignorar) then
    new.actualizado_en := old.actualizado_en;
  else
    new.actualizado_en := now();
  end if;
  return new;
end $$;
revoke execute on function public.app_marcar_cambio() from public, anon, authenticated;

drop trigger if exists app_cambio on public.tiendas;
create trigger app_cambio before insert or update on public.tiendas
  for each row execute function public.app_marcar_cambio();
drop trigger if exists app_cambio on public.categorias;
create trigger app_cambio before insert or update on public.categorias
  for each row execute function public.app_marcar_cambio();
drop trigger if exists app_cambio on public.productos;
create trigger app_cambio before insert or update on public.productos
  for each row execute function public.app_marcar_cambio();
drop trigger if exists app_cambio on public.mototaxistas;
create trigger app_cambio before insert or update on public.mototaxistas
  for each row execute function public.app_marcar_cambio('veces_elegido', 'ultimo_recibo');
drop trigger if exists app_cambio on public.anuncios;
create trigger app_cambio before insert or update on public.anuncios
  for each row execute function public.app_marcar_cambio();
drop trigger if exists app_cambio on public.publicidad;
create trigger app_cambio before insert or update on public.publicidad
  for each row execute function public.app_marcar_cambio('vistas', 'clics');

-- Si una tienda suspendida vuelve a estar activa, sus categorías y productos
-- cuentan como cambiados, para que la App los vuelva a bajar.
create or replace function public.app_tienda_reactivada()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.activa and not old.activa then
    perform set_config('app.forzar_cambio', '1', true);
    update public.categorias set nombre = nombre where tienda_id = new.id;
    update public.productos  set nombre = nombre where tienda_id = new.id;
    perform set_config('app.forzar_cambio', '', true);
  end if;
  return null;
end $$;
revoke execute on function public.app_tienda_reactivada() from public, anon, authenticated;
drop trigger if exists app_reactivada on public.tiendas;
create trigger app_reactivada after update of activa on public.tiendas
  for each row execute function public.app_tienda_reactivada();

-- ---------------------------------------------------------------------
-- 2) Registro de lo borrado (se guarda 90 días)
-- ---------------------------------------------------------------------
-- Tiendas suspendidas, mototaxistas vencidos, anuncios y publicidad vencidos
-- no necesitan registro: app_datos manda siempre la lista completa de los
-- que siguen visibles, y la App quita los demás.
create table if not exists public.app_borrados (
  id bigint generated always as identity primary key,
  tabla text not null,
  registro_id bigint not null,
  borrado_en timestamptz not null default now()
);
create index if not exists app_borrados_fecha_idx on public.app_borrados (borrado_en);
alter table public.app_borrados enable row level security;   -- sin reglas: nadie lo lee directo
revoke all on public.app_borrados from anon, authenticated;

create or replace function public.app_anotar_borrado()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.app_borrados (tabla, registro_id) values (tg_table_name, old.id);
  -- De vez en cuando se limpia lo que tiene más de 90 días
  if random() < 0.01 then
    delete from public.app_borrados where borrado_en < now() - interval '90 days';
  end if;
  return null;
end $$;
revoke execute on function public.app_anotar_borrado() from public, anon, authenticated;

drop trigger if exists app_borrado on public.tiendas;
create trigger app_borrado after delete on public.tiendas
  for each row execute function public.app_anotar_borrado();
drop trigger if exists app_borrado on public.categorias;
create trigger app_borrado after delete on public.categorias
  for each row execute function public.app_anotar_borrado();
drop trigger if exists app_borrado on public.productos;
create trigger app_borrado after delete on public.productos
  for each row execute function public.app_anotar_borrado();
drop trigger if exists app_borrado on public.mototaxistas;
create trigger app_borrado after delete on public.mototaxistas
  for each row execute function public.app_anotar_borrado();
drop trigger if exists app_borrado on public.anuncios;
create trigger app_borrado after delete on public.anuncios
  for each row execute function public.app_anotar_borrado();
drop trigger if exists app_borrado on public.publicidad;
create trigger app_borrado after delete on public.publicidad
  for each row execute function public.app_anotar_borrado();

-- ---------------------------------------------------------------------
-- 3) Descarga para la App para todos
-- ---------------------------------------------------------------------
-- app_datos(desde): todo menos los productos, en una sola llamada.
--   desde = vacío          → descarga completa (primera vez)
--   desde = "ahora" que devolvió la llamada anterior → solo lo que cambió
--   Si "desde" tiene más de 85 días, devuelve completo = true y la App
--   reemplaza todo lo guardado.
-- Lo que manda siempre completo (es poco): tipos de negocio, departamentos,
-- municipios, ids de tiendas activas y de mototaxistas visibles, anuncios
-- vigentes y publicidad vigente.
-- De los mototaxistas manda lo mismo que ya ve la App de tiendas: nunca la
-- identidad, el enlace personal, los pagos ni las notas.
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
               'ofrece_mototaxi', t.ofrece_mototaxi, 'actualizado_en', t.actualizado_en) order by t.id)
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

-- app_productos(desde, despues_de, limite): productos de las tiendas activas,
-- en orden de id, por páginas. Se llama con despues_de = 0 y luego con el
-- último id recibido, hasta que llegue una página vacía.
--   desde = vacío o con más de 85 días → todos los productos
--   desde = "ahora" de la llamada anterior → solo los que cambiaron
create or replace function public.app_productos(
  p_desde timestamptz default null,
  p_despues_de bigint default 0,
  p_limite integer default 2000
)
returns table (
  id bigint, tienda_id bigint, categoria_id bigint, nombre text, descripcion text,
  precio numeric, tallas text[], imagen_url text, imagen_mini_url text,
  destacado boolean, orden_destacado smallint, creado_en timestamptz, actualizado_en timestamptz
)
language sql stable security definer set search_path = '' as $$
  select p.id, p.tienda_id, p.categoria_id, p.nombre, p.descripcion,
         p.precio, p.tallas, p.imagen_url, p.imagen_mini_url,
         p.destacado, p.orden_destacado, p.creado_en, p.actualizado_en
    from public.productos p
    join public.tiendas t on t.id = p.tienda_id and t.activa
   where p.id > coalesce(p_despues_de, 0)
     and (p_desde is null or p_desde < now() - interval '85 days'
          or p.actualizado_en > p_desde - interval '5 minutes')
   order by p.id
   limit least(greatest(coalesce(p_limite, 2000), 1), 5000);
$$;
revoke execute on function public.app_productos(timestamptz, bigint, integer) from public;
grant execute on function public.app_productos(timestamptz, bigint, integer) to anon, authenticated;

-- Que la API vea las columnas y funciones nuevas al momento
notify pgrst, 'reload schema';
