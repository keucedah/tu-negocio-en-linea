-- Tu Negocio en Línea HN — versión 3.3: promoción en la instalación por plan y pago anual con descuento.
-- Supabase (proyecto tu-negocio-en-linea) > SQL Editor > New query > pegar todo > Run.
-- Se puede ejecutar más de una vez sin dañar nada.

-- 1) Promoción en la instalación, en cada plan
alter table public.planes add column if not exists promo_activa boolean not null default false;
alter table public.planes add column if not exists promo_descuento smallint not null default 0;
alter table public.planes add column if not exists promo_hasta date;
alter table public.planes add column if not exists promo_texto text not null default '';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'planes_promo_check') then
    alter table public.planes add constraint planes_promo_check
      check (promo_descuento between 0 and 100 and char_length(promo_texto) <= 60);
  end if;
end $$;

-- 2) Descuento por pagar el año completo (se aplica al plan, no al dominio propio)
alter table public.ajustes_negocio add column if not exists descuento_anual numeric(5, 2) not null default 10;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ajustes_descuento_anual_check') then
    alter table public.ajustes_negocio add constraint ajustes_descuento_anual_check check (descuento_anual between 0 and 100);
  end if;
end $$;

-- 3) Cada cliente paga mensual o anual. Mientras siga anual, conserva el descuento.
alter table public.clientes add column if not exists pago_anual boolean not null default false;

-- Que la API vea las columnas nuevas al momento
notify pgrst, 'reload schema';
