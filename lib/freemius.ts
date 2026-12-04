// Freemius (3.4): consulta de licencias y pagos, firma del webhook y activación del plan del cliente.
// Solo se usa en el servidor (acciones y rutas /api). Nunca lo importes desde un componente "use client".
import { createHash, createHmac, timingSafeEqual } from "crypto";
import {
  FREEMIUS_API_TOKEN,
  FREEMIUS_PLAN_INSTALACION,
  FREEMIUS_PRODUCT_ID,
  FREEMIUS_PUBLIC_KEY,
  FREEMIUS_SANDBOX,
  FREEMIUS_SECRET_KEY,
} from "./config";
import { crearClienteServicio } from "./supabase/servicio";
import { sincronizarTienda } from "./panel/tiendas";
import type { Cliente, Plan } from "./panel/types";
import { PRODUCTOS_GRATIS } from "./prueba";

const API = "https://api.freemius.com/v1";

// ---------------------------------------------------------------------------
// Datos que devuelve Freemius (solo los campos que usamos)
// ---------------------------------------------------------------------------
export type LicenciaFs = {
  id: string;
  plugin_id: string;
  user_id: string | null;
  plan_id: string;
  pricing_id: string | null;
  expiration: string | null; // "AAAA-MM-DD HH:MM:SS" en UTC; null = de por vida
  is_cancelled: boolean;
  environment: number; // 0 real, 1 sandbox
};
type UsuarioFs = { id: string; email: string; first?: string; last?: string };
type SuscripcionFs = { id: string; billing_cycle: number; canceled_at: string | null; next_payment: string | null };
type PagoFs = { id: string; license_id: string; type: string; bound_payment_id: string | null; created: string };

async function api<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}/products/${FREEMIUS_PRODUCT_ID}${ruta}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${FREEMIUS_API_TOKEN}`,
      Accept: "application/json",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Freemius respondió ${res.status} en ${ruta}`);
  return (await res.json()) as T;
}

export const obtenerLicencia = (licenseId: string | number) => api<LicenciaFs>(`/licenses/${Number(licenseId)}.json`);
const obtenerUsuario = (userId: string | number) => api<UsuarioFs>(`/users/${Number(userId)}.json`);

async function obtenerSuscripcion(licenseId: string | number): Promise<SuscripcionFs | null> {
  try {
    return await api<SuscripcionFs>(`/licenses/${Number(licenseId)}/subscription.json`);
  } catch {
    return null; // pago único o sin suscripción
  }
}

/** Pagos de la licencia (Freemius los lista por usuario; aquí se filtran por licencia). */
async function pagosDeLicencia(lic: LicenciaFs): Promise<PagoFs[]> {
  if (!lic.user_id) return [];
  const todos: PagoFs[] = [];
  for (let offset = 0; offset < 500; offset += 50) {
    const { payments } = await api<{ payments: PagoFs[] }>(`/users/${Number(lic.user_id)}/payments.json?count=50&offset=${offset}`);
    todos.push(...payments);
    if (payments.length < 50) break;
  }
  return todos.filter((p) => String(p.license_id) === String(lic.id));
}

const TIPOS_QUITAN = new Set(["refund", "chargeback", "lost_dispute", "disputed"]);

/**
 * ¿El último pago de la licencia fue reembolsado o tuvo contracargo?
 * Freemius deja la licencia vigente hasta el fin del periodo, por eso se revisa aquí.
 * Una disputa ganada ("won_dispute") devuelve el acceso.
 */
export async function ultimoPagoReembolsado(lic: LicenciaFs): Promise<boolean> {
  const pagos = await pagosDeLicencia(lic);
  const cobros = pagos.filter((p) => p.type === "payment").sort((a, b) => b.created.localeCompare(a.created));
  const ultimo = cobros[0];
  if (!ultimo) return false;
  const ligados = pagos
    .filter((p) => String(p.bound_payment_id) === String(ultimo.id))
    .sort((a, b) => b.created.localeCompare(a.created));
  const masReciente = ligados[0];
  return Boolean(masReciente && TIPOS_QUITAN.has(masReciente.type));
}

// ---------------------------------------------------------------------------
// Firma del webhook y modo de prueba
// ---------------------------------------------------------------------------
/** Freemius firma el cuerpo exacto con HMAC-SHA256 y la Secret Key del producto (cabecera x-signature). */
export function firmaValida(cuerpo: string, firma: string | null): boolean {
  if (!firma || !FREEMIUS_SECRET_KEY) return false;
  const esperada = createHmac("sha256", FREEMIUS_SECRET_KEY).update(cuerpo, "utf8").digest("hex");
  const a = Buffer.from(esperada, "utf8");
  const b = Buffer.from(firma.trim(), "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Datos para abrir el checkout en modo de prueba (sandbox). null en modo real. */
export function paramsSandbox(): { token: string; ctx: string } | null {
  if (!FREEMIUS_SANDBOX) return null;
  const ctx = String(Math.floor(Date.now() / 1000));
  const token = createHash("md5")
    .update(ctx + FREEMIUS_PRODUCT_ID + FREEMIUS_SECRET_KEY + FREEMIUS_PUBLIC_KEY + "checkout")
    .digest("hex");
  return { token, ctx };
}

/** Enlace de Freemius para cambiar de plan una licencia que ya existe (vale 24 horas). */
export async function enlaceCambioPlan(licenseId: number, fsPlanId: number, anual: boolean): Promise<string> {
  const r = await api<{ url: string }>(`/licenses/${licenseId}/checkout/link.json`, {
    method: "POST",
    body: JSON.stringify({ plan_id: String(fsPlanId), billing_cycle: anual ? "annual" : "monthly", quota: 1 }),
  });
  // En modo prueba, el enlace también debe abrir en sandbox (si no, Freemius cobra en real).
  const sb = paramsSandbox();
  if (!sb) return r.url;
  const u = new URL(r.url);
  u.searchParams.set("sandbox", sb.token);
  u.searchParams.set("s_ctx_ts", sb.ctx);
  return u.toString();
}

// ---------------------------------------------------------------------------
// Activar / actualizar el plan del cliente según la licencia
// ---------------------------------------------------------------------------
const fechaFs = (s: string | null) => (s ? new Date(s.replace(" ", "T") + "Z") : null);

export type ResultadoSync = { ok: boolean; mensaje: string; clienteId?: number };

/** Cliente de la sesión al terminar de pagar, con los correos que puede tener su compra. */
export type CompraDeSesion = { clienteId: number; correos: string[] };

/**
 * Vuelve a consultar la licencia en Freemius y deja al cliente (y su tienda) como corresponde:
 * plan, vencimiento, cancelación y reembolso. Se usa al terminar de pagar y en cada webhook.
 * @param sesion solo al terminar de pagar: la licencia debe ser del correo de esa cuenta.
 */
export async function sincronizarLicencia(licenseId: string | number, sesion?: CompraDeSesion): Promise<ResultadoSync> {
  const sb = crearClienteServicio();
  const lic = await obtenerLicencia(licenseId);
  if (String(lic.plugin_id) !== FREEMIUS_PRODUCT_ID) return { ok: false, mensaje: "La licencia es de otro producto." };
  if (Number(lic.environment) === 1 && !FREEMIUS_SANDBOX) return { ok: false, mensaje: "Licencia de prueba (sandbox) ignorada en modo real." };
  const usuario = lic.user_id ? await obtenerUsuario(lic.user_id) : null;
  const correo = usuario?.email?.trim().toLowerCase() ?? "";
  const esInstalacion = String(lic.plan_id) === FREEMIUS_PLAN_INSTALACION;

  // ¿De qué cliente es?
  let cliente: Cliente | null = null;
  const { data: ligado } = esInstalacion
    ? { data: null }
    : await sb.from("clientes").select("*").eq("fs_license_id", Number(lic.id)).maybeSingle<Cliente>();
  if (sesion) {
    // Al terminar de pagar: la compra tiene que ser del correo de la cuenta y no de otro cliente.
    const correos = sesion.correos.map((c) => c.trim().toLowerCase()).filter(Boolean);
    if (!correo || !correos.includes(correo)) return { ok: false, mensaje: "La compra no corresponde al correo de esta cuenta." };
    if (ligado && ligado.id !== sesion.clienteId) return { ok: false, mensaje: "Esa compra ya pertenece a otra tienda." };
    ({ data: cliente } = await sb.from("clientes").select("*").eq("id", sesion.clienteId).maybeSingle<Cliente>());
  } else {
    // Webhook: 1) ya ligada  2) mismo usuario de Freemius  3) mismo correo
    cliente = ligado;
    if (!cliente && lic.user_id) {
      ({ data: cliente } = await sb.from("clientes").select("*").eq("fs_user_id", Number(lic.user_id)).limit(1).maybeSingle<Cliente>());
    }
    if (!cliente && correo) {
      ({ data: cliente } = await sb.from("clientes").select("*").ilike("correo", correo.replace(/[%_\\]/g, "\\$&")).limit(1).maybeSingle<Cliente>());
    }
  }
  if (!cliente) return { ok: false, mensaje: `No hay cliente para la licencia ${lic.id} (${correo || "sin correo"}).` };

  const reembolsada = await ultimoPagoReembolsado(lic);
  const ahora = new Date().toISOString();

  // Pago único "Te la terminamos": solo marca la instalación.
  if (esInstalacion) {
    const { error } = await sb
      .from("clientes")
      .update({ instalacion_pagada: !reembolsada && !lic.is_cancelled, fs_user_id: Number(lic.user_id) || null, actualizado_en: ahora })
      .eq("id", cliente.id);
    if (error) return { ok: false, mensaje: error.message };
    return { ok: true, mensaje: reembolsada ? "Instalación reembolsada." : "Instalación pagada.", clienteId: cliente.id };
  }

  const { data: plan } = await sb.from("planes").select("*").eq("fs_plan_id", Number(lic.plan_id)).maybeSingle<Plan>();
  if (!plan) return { ok: false, mensaje: `El plan ${lic.plan_id} de Freemius no está asignado a ningún plan (falta fs_plan_id).` };

  const sus = await obtenerSuscripcion(lic.id);
  const vence = fechaFs(lic.expiration);
  const vigente = !reembolsada && !lic.is_cancelled && (!vence || vence.getTime() > Date.now());
  const cambios: Partial<Cliente> & Record<string, unknown> = {
    plan_id: plan.id,
    estado: vigente ? "activo" : "suspendido",
    proximo_pago: vence ? vence.toISOString().slice(0, 10) : null,
    pago_anual: Number(sus?.billing_cycle) === 12,
    fs_user_id: Number(lic.user_id) || null,
    fs_license_id: Number(lic.id),
    fs_plan_id: Number(lic.plan_id),
    fs_vence: vence ? vence.toISOString() : null,
    fs_cancelada: Boolean(lic.is_cancelled || sus?.canceled_at),
    fs_reembolsada: reembolsada,
    fs_sandbox: Number(lic.environment) === 1,
    fs_actualizado: ahora,
    actualizado_en: ahora,
  };
  // 3.4.1: al pagar, la tienda registrada sola deja el límite de Gratis y usa el de su plan
  if (vigente && cliente.limite_personalizado === PRODUCTOS_GRATIS) cambios.limite_personalizado = null;
  // 3.5: si deja de pagar (vence, cancela o le reembolsan) NO se suspende: pasa a Gratis y la tienda sigue activa.
  // Los productos que pasan de 5 se ocultan solos (los más nuevos quedan a la vista). Solo el administrador suspende.
  if (!vigente) {
    cambios.plan_id = null;
    cambios.estado = cliente.estado === "suspendido" || cliente.estado === "cancelado" ? cliente.estado : "activo";
    cambios.limite_personalizado = PRODUCTOS_GRATIS;
  }
  const { data: actualizado, error } = await sb.from("clientes").update(cambios).eq("id", cliente.id).select("*").single<Cliente>();
  if (error) return { ok: false, mensaje: error.message };

  const errTienda = await sincronizarTienda(actualizado, vigente ? plan : undefined);
  if (errTienda) return { ok: false, mensaje: errTienda, clienteId: cliente.id };
  return {
    ok: true,
    mensaje: `${plan.nombre}: ${vigente ? "activo" : reembolsada ? "reembolsado, pasa a Gratis" : "vencido, pasa a Gratis"}${cambios.fs_cancelada ? " (cancelada)" : ""}.`,
    clienteId: cliente.id,
  };
}
