-- Tu Negocio en Línea HN — versión 3.4.2: pagos de Freemius en tu panel (Pagos en línea e informes).
-- Supabase (proyecto tu-negocio-en-linea) > SQL Editor > New query > pegar todo > Run.
-- Se puede ejecutar más de una vez sin dañar nada. Necesita el de la 3.4.

create table if not exists public.freemius_pagos (
  id bigint primary key,                       -- id del pago en Freemius
  cliente_id bigint references public.clientes (id) on delete set null,
  license_id bigint,
  fs_user_id bigint,
  fs_plan_id bigint,
  plan_nombre text not null default '',
  correo text not null default '',
  tipo text not null default 'payment',        -- payment, refund, disputed, won_dispute, lost_dispute, chargeback
  monto numeric(12, 2) not null default 0,     -- en USD, sin impuestos, siempre positivo (el tipo dice si es cobro o reembolso)
  moneda text not null default 'usd',
  ciclo smallint,                              -- 1 mensual, 12 anual, 0 pago único
  renovacion boolean not null default false,
  pago_ligado bigint,                          -- pago original de un reembolso o contracargo
  sandbox boolean not null default false,      -- pago de prueba
  fecha timestamptz not null,                  -- cuándo se hizo en Freemius
  guardado_en timestamptz not null default now()
);
create index if not exists freemius_pagos_fecha_idx on public.freemius_pagos (fecha desc);
create index if not exists freemius_pagos_cliente_idx on public.freemius_pagos (cliente_id);
create index if not exists freemius_pagos_license_idx on public.freemius_pagos (license_id);

-- Solo el servidor escribe. Tú (administrador) los lees.
alter table public.freemius_pagos enable row level security;
revoke all on public.freemius_pagos from anon, authenticated;
grant select on public.freemius_pagos to authenticated;
drop policy if exists "admin lee pagos freemius" on public.freemius_pagos;
create policy "admin lee pagos freemius" on public.freemius_pagos
  for select to authenticated using ((select public.es_admin_panel()));

notify pgrst, 'reload schema';
