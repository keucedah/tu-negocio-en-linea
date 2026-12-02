-- 3.4.3: uso de espacio para la alerta del panel (base de datos e imágenes).
-- Ejecuta este archivo una vez en Supabase → SQL Editor.

create or replace function public.uso_plataforma()
returns table (base_bytes bigint, archivos_bytes bigint, archivos bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.es_admin_panel() then
    raise exception 'No autorizado' using errcode = '42501';
  end if;
  return query
    select
      pg_database_size(current_database())::bigint,
      coalesce((select sum((o.metadata->>'size')::bigint) from storage.objects o), 0)::bigint,
      (select count(*) from storage.objects)::bigint;
end;
$$;

revoke all on function public.uso_plataforma() from public, anon;
grant execute on function public.uso_plataforma() to authenticated;

notify pgrst, 'reload schema';

-- Prueba (debe mostrar los bytes usados; solo funciona con sesión de administrador desde el panel):
-- select * from public.uso_plataforma();
