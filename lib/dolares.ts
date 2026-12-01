// Precios en dólares (3.4). Freemius cobra en USD; los Lempiras se muestran como referencia aproximada.
// Sin nada del servidor: se usa también en la ventana "Contratar".

/** Precios de Freemius > Planes. Clave: ID del plan en Freemius. Si cambias un precio allá, cámbialo aquí. */
export const PRECIOS_USD: Record<number, { mensual: number; anual: number; unico?: number }> = {
  83101: { mensual: 9.9, anual: 106.9 }, // Básico
  83103: { mensual: 15.9, anual: 171.9 }, // Plus
  83104: { mensual: 29.9, anual: 322.9 }, // Pro
  83105: { mensual: 56.9, anual: 614.9 }, // Premium
  83106: { mensual: 105.9, anual: 1143.9 }, // Ultimate
  83107: { mensual: 0, anual: 0, unico: 94.9 }, // Te la terminamos (instalación)
};

/** ID en Freemius del pago único "Te la terminamos". */
export const PLAN_INSTALACION_USD = 83107;

/** Dominio propio .com, por mes (se cobra aparte, no por Freemius). */
export const USD_DOMINIO = 5.1;
/** Cada 50 productos adicionales cargados en la instalación (se cobra aparte). */
export const USD_CARGA_EXTRA = 5.7;

/** "$1,143.90" */
export const dolares = (n: number) => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const redondearUsd = (n: number) => Math.round(n * 100) / 100;
