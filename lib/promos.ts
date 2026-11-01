// Precios con promoción y pago anual (3.3). Sin nada del servidor: se usa también en la ventana "Contratar".

export type DatosPromo = {
  promo_activa?: boolean;
  promo_descuento?: number;
  promo_hasta?: string | null;
  promo_texto?: string;
};

export type PromoInstalacion = {
  /** Precio normal de la instalación. */
  antes: number;
  /** Precio con el descuento (0 = gratis). */
  ahora: number;
  porcentaje: number;
  ahorro: number;
  texto: string;
  /** Último día de la promoción (AAAA-MM-DD) o null si no tiene fecha. */
  hasta: string | null;
};

const redondear = (n: number) => Math.round(n * 100) / 100;

/** Promoción vigente en la instalación de un plan, o null. Se apaga sola al pasar su fecha. */
export function promoInstalacion(plan: DatosPromo | undefined, precioInstalacion: number, hoyIso: string): PromoInstalacion | null {
  if (!plan?.promo_activa) return null;
  const porcentaje = Math.min(100, Math.max(0, Math.round(Number(plan.promo_descuento) || 0)));
  if (porcentaje <= 0 || precioInstalacion <= 0) return null;
  if (plan.promo_hasta && plan.promo_hasta < hoyIso) return null;
  const ahora = redondear(precioInstalacion * (1 - porcentaje / 100));
  return {
    antes: precioInstalacion,
    ahora,
    porcentaje,
    ahorro: redondear(precioInstalacion - ahora),
    texto: (plan.promo_texto ?? "").trim(),
    hasta: plan.promo_hasta ?? null,
  };
}

/** Precio de la instalación para ese plan (con la promoción si está vigente). */
export const instalacionDelPlan = (plan: DatosPromo | undefined, precioInstalacion: number, hoyIso: string) =>
  promoInstalacion(plan, precioInstalacion, hoyIso)?.ahora ?? precioInstalacion;

/** Lo que cuesta un año de plan pagando de una vez. Se redondea al lempira. */
export function precioAnual(mensual: number, descuentoAnual: number): number {
  const d = Math.min(100, Math.max(0, Number(descuentoAnual) || 0));
  return Math.round(mensual * 12 * (1 - d / 100));
}
