// Pagos de Freemius guardados en tu base de datos (3.4.2): para "Pagos en línea", informes y la ficha del cliente.
// Solo servidor.
import { FREEMIUS_API_TOKEN, FREEMIUS_PRODUCT_ID } from "./config";
import { crearClienteServicio } from "./supabase/servicio";

/** Pago tal como lo manda Freemius (webhook o API). Solo los campos que usamos. */
export type PagoFreemius = {
  id: string | number;
  license_id?: string | number | null;
  user_id?: string | number | null;
  plan_id?: string | number | null;
  plan_name?: string | null;
  email?: string | null;
  type?: string | null;
  gross?: number | string | null;
  currency?: string | null;
  billing_cycle?: number | null;
  is_renewal?: boolean | null;
  bound_payment_id?: string | number | null;
  environment?: number | null;
  created?: string | null; // "AAAA-MM-DD HH:MM:SS" UTC
};

/** Fila de la tabla freemius_pagos. */
export type FilaPagoFs = {
  id: number;
  cliente_id: number | null;
  license_id: number | null;
  fs_plan_id: number | null;
  plan_nombre: string;
  correo: string;
  tipo: string;
  monto: number;
  moneda: string;
  ciclo: number | null;
  renovacion: boolean;
  sandbox: boolean;
  fecha: string;
};

/** Tipos que restan dinero (reembolso o contracargo perdido). */
export const TIPOS_DEVOLUCION = new Set(["refund", "chargeback", "lost_dispute"]);

export const NOMBRE_TIPO: Record<string, string> = {
  payment: "Cobro",
  refund: "Reembolso",
  disputed: "Disputa abierta",
  won_dispute: "Disputa ganada",
  lost_dispute: "Disputa perdida",
  chargeback: "Contracargo",
};

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** Guarda (o actualiza) un pago de Freemius y lo liga a su cliente por licencia o por usuario. */
export async function guardarPagoFreemius(p: PagoFreemius): Promise<string | null> {
  const id = num(p.id);
  if (!id) return "Pago sin id";
  const sb = crearClienteServicio();
  const license = num(p.license_id);
  const usuario = num(p.user_id);
  let clienteId: number | null = null;
  if (license) {
    const { data } = await sb.from("clientes").select("id").eq("fs_license_id", license).maybeSingle<{ id: number }>();
    clienteId = data?.id ?? null;
  }
  if (!clienteId && usuario) {
    const { data } = await sb.from("clientes").select("id").eq("fs_user_id", usuario).limit(1).maybeSingle<{ id: number }>();
    clienteId = data?.id ?? null;
  }
  const fecha = p.created ? new Date(p.created.replace(" ", "T") + "Z").toISOString() : new Date().toISOString();
  const { error } = await sb.from("freemius_pagos").upsert({
    id,
    cliente_id: clienteId,
    license_id: license,
    fs_user_id: usuario,
    fs_plan_id: num(p.plan_id),
    plan_nombre: String(p.plan_name ?? "").slice(0, 60),
    correo: String(p.email ?? "").toLowerCase().slice(0, 120),
    tipo: String(p.type ?? "payment").slice(0, 20),
    monto: Math.abs(Number(p.gross) || 0),
    moneda: String(p.currency ?? "usd").slice(0, 3),
    ciclo: p.billing_cycle == null ? null : Number(p.billing_cycle),
    renovacion: Boolean(p.is_renewal),
    pago_ligado: num(p.bound_payment_id),
    sandbox: Number(p.environment) === 1,
    fecha,
  });
  return error ? error.message : null;
}

async function listaPagos(ruta: string): Promise<PagoFreemius[]> {
  const todos: PagoFreemius[] = [];
  for (let offset = 0; offset < 2000; offset += 50) {
    const sep = ruta.includes("?") ? "&" : "?";
    const res = await fetch(`https://api.freemius.com/v1/products/${FREEMIUS_PRODUCT_ID}${ruta}${sep}count=50&offset=${offset}`, {
      headers: { Authorization: `Bearer ${FREEMIUS_API_TOKEN}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) throw new Error(`Freemius respondió ${res.status} en ${ruta.split("?")[0]}`);
    const { payments } = (await res.json()) as { payments?: PagoFreemius[] };
    todos.push(...(payments ?? []));
    if (!payments || payments.length < 50) break;
  }
  return todos;
}

/**
 * Trae de Freemius los pagos entre dos fechas de Honduras (AAAA-MM-DD) y los guarda.
 * Busca en la lista general del producto y, además, en los pagos de cada cliente que ya
 * tiene usuario de Freemius (así también salen los de prueba / sandbox).
 */
export async function traerPagosFreemius(desde: string, hasta: string): Promise<{ encontrados: number; guardados: number; pruebas: number; error?: string }> {
  // Honduras = UTC-6
  const ini = new Date(`${desde}T06:00:00Z`).getTime();
  const fin = new Date(`${hasta}T06:00:00Z`).getTime() + 24 * 3600 * 1000;
  const enRango = (p: PagoFreemius) => {
    if (!p.created) return false;
    const t = new Date(p.created.replace(" ", "T") + "Z").getTime();
    return t >= ini && t < fin;
  };

  const vistos = new Map<string, PagoFreemius>();
  const errores: string[] = [];
  try {
    for (const p of await listaPagos("/payments.json")) vistos.set(String(p.id), p);
  } catch (e) {
    errores.push(e instanceof Error ? e.message : String(e));
  }
  const sb = crearClienteServicio();
  const { data: usuarios } = await sb.from("clientes").select("fs_user_id").not("fs_user_id", "is", null).returns<{ fs_user_id: number }[]>();
  for (const uid of new Set((usuarios ?? []).map((u) => Number(u.fs_user_id)))) {
    try {
      for (const p of await listaPagos(`/users/${uid}/payments.json`)) vistos.set(String(p.id), p);
    } catch (e) {
      errores.push(e instanceof Error ? e.message : String(e));
    }
  }

  let encontrados = 0;
  let guardados = 0;
  let pruebas = 0;
  for (const p of vistos.values()) {
    if (!enRango(p)) continue;
    encontrados++;
    const e = await guardarPagoFreemius(p);
    if (e) errores.push(e);
    else {
      guardados++;
      if (Number(p.environment) === 1) pruebas++;
    }
  }
  return { encontrados, guardados, pruebas, ...(errores.length ? { error: [...new Set(errores)].slice(0, 3).join(" · ") } : {}) };
}

/** Totales de una lista de pagos (en USD). */
export function resumirPagos(pagos: FilaPagoFs[]) {
  let cobrado = 0;
  let devuelto = 0;
  let cobros = 0;
  let nuevos = 0;
  let renovaciones = 0;
  let devoluciones = 0;
  let disputas = 0;
  for (const p of pagos) {
    if (p.tipo === "payment") {
      cobrado += Number(p.monto);
      cobros++;
      if (p.renovacion) renovaciones++;
      else nuevos++;
    } else if (TIPOS_DEVOLUCION.has(p.tipo)) {
      devuelto += Number(p.monto);
      devoluciones++;
    } else if (p.tipo === "disputed") disputas++;
  }
  const r = (n: number) => Math.round(n * 100) / 100;
  return { cobrado: r(cobrado), devuelto: r(devuelto), neto: r(cobrado - devuelto), cobros, nuevos, renovaciones, devoluciones, disputas };
}
