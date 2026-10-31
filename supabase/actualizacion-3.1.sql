-- Versión 3.1: "Ver tiendas" en el sitio oficial.
-- Supabase > SQL Editor > New query > pegar todo > Run. Se puede ejecutar más de una vez.

-- 1) Interruptor en Ajustes del panel: mostrar u ocultar "Ver tiendas" en el sitio oficial
alter table public.ajustes_negocio add column if not exists mostrar_tiendas boolean not null default true;

-- 2) Lista pública de tiendas para sitio.com/tiendas.
--    Todas las tiendas activas (las suspendidas no salen), con cuántos productos tiene cada una.
--    Solo datos públicos: nunca el celular, el plan, los pagos ni el dueño.
create or replace function public.directorio_tiendas()
returns table (
  id bigint, slug text, nombre text, logo_url text, color_principal text, color_encabezado text,
  tipo_negocio_id bigint, tipo_negocio_otro text, municipio_id bigint, productos bigint
)
language sql stable security definer set search_path = '' as $$
  select t.id, t.slug, t.nombre_tienda, t.logo_url, t.color_principal, t.color_encabezado,
         t.tipo_negocio_id, t.tipo_negocio_otro, t.municipio_id,
         (select count(*) from public.productos p where p.tienda_id = t.id)
    from public.tiendas t
   where t.activa
   order by t.nombre_tienda, t.id;
$$;
revoke execute on function public.directorio_tiendas() from public;
grant execute on function public.directorio_tiendas() to anon, authenticated;

-- Que la API vea las columnas y funciones nuevas al momento
notify pgrst, 'reload schema';
