"use server";

// Pagos en línea (3.4.2): traer los pagos de Freemius a tu base de datos.
import { revalidatePath } from "next/cache";
import { obtenerAdminPanel } from "@/lib/supabase/server";
import { freemiusConfigurado, servicioConfigurado } from "@/lib/config";
import { traerPagosFreemius } from "@/lib/pagos-freemius";
import type { Resultado } from "./acciones";

const fecha = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);

export async function traerPagos(desde: string, hasta: string): Promise<Resultado> {
  const { esAdmin } = await obtenerAdminPanel();
  if (!esAdmin) return { ok: false, mensaje: "No autorizado." };
  if (!freemiusConfigurado || !servicioConfigurado) return { ok: false, mensaje: "Freemius no está configurado en Vercel." };
  const d = fecha(desde);
  const h = fecha(hasta);
  if (!d || !h) return { ok: false, mensaje: "Fechas no válidas." };
  try {
    const r = await traerPagosFreemius(d, h);
    revalidatePath("/admin", "layout");
    return r.error ? { ok: false, mensaje: `${r.error}. Se guardaron ${r.guardados}.` } : { ok: true, mensaje: `Listo: ${r.guardados} pagos al día.` };
  } catch (e) {
    return { ok: false, mensaje: e instanceof Error ? e.message : "Error al consultar Freemius." };
  }
}
