// Tiendas que se registran solas y todavía no pagan (3.4.1).
// No se ven en público, pueden cargar pocos productos de prueba y se borran si no pagan a tiempo.

/** Productos que puede cargar antes de pagar. Al pagar, el límite sube al de su plan. */
export const PRODUCTOS_PRUEBA = 5;
/** Días para pagar. Después, la tienda sin pagar (con sus productos e imágenes) se borra sola. */
export const DIAS_PRUEBA = 7;

/** Fecha (AAAA-MM-DD) en que se borra una tienda registrada en `creado` si no paga. */
export function finPrueba(creado: string): string {
  const d = new Date(creado);
  d.setUTCDate(d.getUTCDate() + DIAS_PRUEBA);
  return d.toISOString().slice(0, 10);
}
