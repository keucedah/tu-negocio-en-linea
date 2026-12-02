// Lectura de pagos en línea para la página del panel y el CSV (3.4.2). Solo servidor.
import { obtenerAdminPanel } from "../supabase/server";
import { hoy } from "../negocio";
import { FREEMIUS_SANDBOX } from "../config";
import type { FilaPagoFs } from "../pagos-freemius";

export type FiltrosInforme = { desde: string; hasta: string; plan: string; pruebas: boolean };

const fecha = (v: string | undefined, porDefecto: string) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : porDefecto);

/** Filtros de la dirección (?desde=&hasta=&plan=&pruebas=1). Por defecto: este mes, sin pagos de prueba. */
export function leerFiltrosInforme(sp: Record<string, string | undefined>): FiltrosInforme {
  const h = hoy();
  return {
    desde: fecha(sp.desde, h.slice(0, 8) + "01"),
    hasta: fecha(sp.hasta, h),
    plan: /^\d+$/.test(sp.plan ?? "") ? String(sp.plan) : "",
    // En modo prueba (FREEMIUS_SANDBOX=1) la casilla viene marcada; "f=1" indica que el formulario ya se envió.
    pruebas: sp.f === "1" ? sp.pruebas === "1" : sp.pruebas === "1" || FREEMIUS_SANDBOX,
  };
}

/** Pagos del rango (fechas de Honduras, UTC-6). null si no es administrador. */
export async function pagosDelInforme(f: FiltrosInforme): Promise<{ pagos: FilaPagoFs[]; falta: boolean; ocultos: number } | null> {
  const { supabase, esAdmin } = await obtenerAdminPanel();
  if (!esAdmin) return null;
  let q = supabase
    .from("freemius_pagos")
    .select("id, cliente_id, license_id, fs_plan_id, plan_nombre, correo, tipo, monto, moneda, ciclo, renovacion, sandbox, fecha")
    .gte("fecha", `${f.desde}T06:00:00Z`)
    .lt("fecha", new Date(new Date(`${f.hasta}T06:00:00Z`).getTime() + 24 * 3600 * 1000).toISOString())
    .order("fecha", { ascending: false })
    .limit(5000);
  if (f.plan) q = q.eq("fs_plan_id", Number(f.plan));
  const { data, error } = await q.returns<FilaPagoFs[]>();
  // 42P01 = la tabla no existe todavía (falta el SQL de la 3.4.2)
  if (error) return { pagos: [], falta: error.code === "42P01" || /freemius_pagos/.test(error.message), ocultos: 0 };
  const todos = (data ?? []).map((p) => ({ ...p, monto: Number(p.monto) }));
  const pagos = f.pruebas ? todos : todos.filter((p) => !p.sandbox);
  return { pagos, falta: false, ocultos: todos.length - pagos.length };
}

/** Fecha y hora de Honduras para mostrar: "2026-12-01 17:45". */
export const fechaHn = (iso: string) => new Date(new Date(iso).getTime() - 6 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");

export const CICLO: Record<string, string> = { "1": "Mensual", "12": "Anual", "0": "Pago único" };

/** Pagos en línea de un cliente (incluye los de prueba). Lista vacía si falta la tabla. */
export async function pagosFsDelCliente(clienteId: number): Promise<FilaPagoFs[]> {
  const { supabase, esAdmin } = await obtenerAdminPanel();
  if (!esAdmin) return [];
  const { data } = await supabase
    .from("freemius_pagos")
    .select("id, cliente_id, license_id, fs_plan_id, plan_nombre, correo, tipo, monto, moneda, ciclo, renovacion, sandbox, fecha")
    .eq("cliente_id", clienteId)
    .order("fecha", { ascending: false })
    .limit(200)
    .returns<FilaPagoFs[]>();
  return (data ?? []).map((p) => ({ ...p, monto: Number(p.monto) }));
}
