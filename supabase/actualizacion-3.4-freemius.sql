-- Tu Negocio en Línea HN — versión 3.4: cobro automático con Freemius (registro + suscripción).
-- Supabase (proyecto tu-negocio-en-linea) > SQL Editor > New query > pegar todo > Run.
-- Se puede ejecutar más de una vez sin dañar nada. Necesita los de la 3.3.

-- 1) Cada plan sabe cuál es su plan en Freemius (los números salen en Freemius > Planes > "ID del plan")
alter table public.planes add column if not exists fs_plan_id bigint;
create unique index if not exists planes_fs_plan_id_idx on public.planes (fs_plan_id) where fs_plan_id is not null;

-- Planes del producto 47191 (Tu Negocio en Línea HN). Se buscan por nombre, sin importar tildes ni mayúsculas.
update public.planes set fs_plan_id = 83101 where lower(translate(nombre, 'ÁÉÍÓÚáéíóú', 'AEIOUaeiou')) = 'basico';
update public.planes set fs_plan_id = 83103 where lower(nombre) = 'plus';
update public.planes set fs_plan_id = 83104 where lower(nombre) = 'pro';
update public.planes set fs_plan_id = 83105 where lower(nombre) = 'premium';
update public.planes set fs_plan_id = 83106 where lower(nombre) = 'ultimate';
-- (El 83107 "Te la terminamos" no es una mensualidad: marca la instalación como pagada.)

-- 2) La suscripción de Freemius de cada cliente
alter table public.clientes add column if not exists fs_user_id bigint;
alter table public.clientes add column if not exists fs_license_id bigint;
alter table public.clientes add column if not exists fs_plan_id bigint;
alter table public.clientes add column if not exists fs_vence timestamptz;          -- fin del periodo pagado
alter table public.clientes add column if not exists fs_cancelada boolean not null default false;  -- no se renovará
alter table public.clientes add column if not exists fs_reembolsada boolean not null default false; -- último pago reembolsado o en contracargo
alter table public.clientes add column if not exists fs_sandbox boolean not null default false;     -- compra de prueba
alter table public.clientes add column if not exists fs_actualizado timestamptz;
alter table public.clientes add column if not exists registro_propio boolean not null default false; -- se registró solo en /registro
create unique index if not exists clientes_fs_license_id_idx on public.clientes (fs_license_id) where fs_license_id is not null;
create index if not exists clientes_fs_user_id_idx on public.clientes (fs_user_id);
create index if not exists clientes_correo_idx on public.clientes (lower(correo));

-- 3) Cada aviso (webhook) que manda Freemius, para revisarlo después
create table if not exists public.freemius_eventos (
  id bigint generated always as identity primary key,
  evento_id text,                         -- id del evento en Freemius
  tipo text not null default '',          -- ej. license.created, payment.refund
  license_id bigint,
  firma_valida boolean not null default false,
  resultado text not null default '',     -- lo que hizo la plataforma con el aviso
  datos jsonb not null default '{}'::jsonb,
  recibido_en timestamptz not null default now()
);
create index if not exists freemius_eventos_recibido_idx on public.freemius_eventos (recibido_en desc);
create index if not exists freemius_eventos_license_idx on public.freemius_eventos (license_id);

-- Solo el servidor (clave de servicio) escribe. Tú (administrador) puedes leerlos.
alter table public.freemius_eventos enable row level security;
revoke all on public.freemius_eventos from anon, authenticated;
grant select on public.freemius_eventos to authenticated;
drop policy if exists "admin lee eventos freemius" on public.freemius_eventos;
create policy "admin lee eventos freemius" on public.freemius_eventos
  for select to authenticated using ((select public.es_admin_panel()));

-- Que la API vea las columnas nuevas al momento
notify pgrst, 'reload schema';

-- Revisa que cada plan quedó con su número de Freemius (debe salir el número en los 5):
select nombre, precio_mensual, limite_productos, fs_plan_id from public.planes order by orden;
