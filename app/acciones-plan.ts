"use server";

// "Mi plan" en el panel de la tienda (3.4): activar la compra al terminar de pagar y cambiar de plan.
import { revalidatePath } from "next/cache";
import { obtenerAdminTienda } from "@/lib/supabase/server";
import { crearClienteServicio } from "@/lib/supabase/servicio";
import { freemiusConfigurado, servicioConfigurado } from "@/lib/config";
import { enlaceCambioPlan, sincronizarLicencia } from "@/lib/freemius";
import { refrescarCache } from "@/lib/cache";
import type { Cliente } from "@/lib/panel/types";

export type ResultadoPlan = { ok: boolean; mensaje: string; url?: string };

/** Dueño con sesión de esta tienda y su cliente. */
async function duenoYCliente(tiendaId: number) {
  if (!freemiusConfigurado || !servicioConfigurado) throw new Error("El cobro en línea todavía no está configurado.");
  const { user, esAdmin } = await obtenerAdminTienda(tiendaId);
  if (!user || !esAdmin) throw new Error("No autorizado.");
  const { data: cliente } = await crearClienteServicio().from("clientes").select("*").eq("tienda_id", tiendaId).maybeSingle<Cliente>();
  if (!cliente) throw new Error("Esta tienda no tiene un cliente asignado. Escríbenos por WhatsApp.");
  return { user, cliente };
}

const fallo = (e: unknown): ResultadoPlan => ({ ok: false, mensaje: e instanceof Error ? e.message : "Error inesperado." });

/** Al terminar de pagar: se consulta la licencia en Freemius (no se confía en el navegador) y se activa el plan. */
export async function confirmarCompra(tiendaId: number, licenseId: string): Promise<ResultadoPlan> {
  try {
    const { user, cliente } = await duenoYCliente(tiendaId);
    if (!/^\d{1,15}$/.test(licenseId)) return { ok: false, mensaje: "Compra no válida." };
    const r = await sincronizarLicencia(licenseId, { clienteId: cliente.id, correos: [user.email ?? "", cliente.correo] });
    if (r.ok) refrescarCache();
    revalidatePath("/", "layout");
    return { ok: r.ok, mensaje: r.ok ? "¡Pago recibido! Tu plan ya está activo." : r.mensaje };
  } catch (e) {
    return fallo(e);
  }
}

/** Cambio de plan (mejorar o bajar) de una suscripción que ya existe: Freemius cobra solo la diferencia. */
export async function enlaceMejorarPlan(tiendaId: number, planId: number, anual: boolean): Promise<ResultadoPlan> {
  try {
    const { cliente } = await duenoYCliente(tiendaId);
    if (!cliente.fs_license_id) return { ok: false, mensaje: "Todavía no tienes una suscripción activa." };
    const { data: plan } = await crearClienteServicio().from("planes").select("fs_plan_id").eq("id", planId).maybeSingle<{ fs_plan_id: number | null }>();
    if (!plan?.fs_plan_id) return { ok: false, mensaje: "Ese plan no se puede contratar en línea." };
    const url = await enlaceCambioPlan(cliente.fs_license_id, plan.fs_plan_id, anual);
    return { ok: true, mensaje: "", url };
  } catch (e) {
    return fallo(e);
  }
}
