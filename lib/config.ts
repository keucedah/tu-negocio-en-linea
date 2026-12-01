// Acepta la dirección aunque la peguen con "/rest/v1/" o "/" al final.
export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")
  .trim()
  .replace(/\/+$/, "")
  .replace(/\/rest\/v1$/, "");
// La integración de Supabase en Vercel puede crear la clave con cualquiera de estos dos nombres.
export const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/**
 * Sin Supabase configurado el sitio funciona en modo demostración:
 * la página pública usa los planes de ejemplo y el panel muestra clientes de ejemplo (solo lectura).
 */
export const supabaseConfigurado = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

// Solo en el servidor (Vercel > Environment Variables). Nunca con NEXT_PUBLIC_.
// Permite crear tiendas y usuarios de tus clientes desde el panel.
export const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
export const servicioConfigurado = Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);

/**
 * Dirección principal de la plataforma, sin "/" al final. Ej: https://vitrinasaas.com
 * Opcional: si falta, se usa la dirección con la que se abrió el panel.
 */
export const URL_SITIO = (process.env.URL_SITIO ?? "").trim().replace(/\/+$/, "");

// Freemius (3.4): cobro automático de las suscripciones. Todas solo en el servidor (Vercel), nunca con NEXT_PUBLIC_.
// FREEMIUS_PUBLIC_KEY no es secreta, pero igual se entrega al navegador desde el servidor.
export const FREEMIUS_PRODUCT_ID = (process.env.FREEMIUS_PRODUCT_ID ?? "").trim();
export const FREEMIUS_PUBLIC_KEY = (process.env.FREEMIUS_PUBLIC_KEY ?? "").trim();
export const FREEMIUS_SECRET_KEY = (process.env.FREEMIUS_SECRET_KEY ?? "").trim();
export const FREEMIUS_API_TOKEN = (process.env.FREEMIUS_API_TOKEN ?? "").trim();
/** Plan de pago único "Te la terminamos" (instalación). */
export const FREEMIUS_PLAN_INSTALACION = (process.env.FREEMIUS_PLAN_INSTALACION ?? "83107").trim();
/** "1" = modo de prueba (sandbox): el checkout usa tarjetas de prueba y se aceptan licencias de prueba. */
export const FREEMIUS_SANDBOX = (process.env.FREEMIUS_SANDBOX ?? "").trim() === "1";
export const freemiusConfigurado = Boolean(FREEMIUS_PRODUCT_ID && FREEMIUS_PUBLIC_KEY && FREEMIUS_SECRET_KEY && FREEMIUS_API_TOKEN);

/** Precios en dólares que se muestran en "Mi plan" (los mismos de Freemius > Planes). Clave: ID del plan en Freemius. */
export const PRECIOS_USD: Record<number, { mensual: number; anual: number; unico?: number }> = {
  83101: { mensual: 9.9, anual: 106.9 }, // Básico
  83103: { mensual: 15.9, anual: 171.9 }, // Plus
  83104: { mensual: 29.9, anual: 322.9 }, // Pro
  83105: { mensual: 56.9, anual: 614.9 }, // Premium
  83106: { mensual: 105.9, anual: 1143.9 }, // Ultimate
  83107: { mensual: 0, anual: 0, unico: 94.9 }, // Te la terminamos (instalación)
};
