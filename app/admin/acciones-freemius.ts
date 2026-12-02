"use server";

// Pagos en línea (3.4.2): traer los pagos de Freemius a tu base de datos.
import { revalidatePath } from "next/cache";
import { obtenerAdminPanel } from "@/lib/supabase/server";
import {
  FREEMIUS_API_TOKEN, FREEMIUS_PRODUCT_ID, FREEMIUS_PUBLIC_KEY, FREEMIUS_SANDBOX, FREEMIUS_SECRET_KEY, URL_SITIO, freemiusConfigurado, servicioConfigurado,
} from "@/lib/config";
import { crearClienteServicio } from "@/lib/supabase/servicio";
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
    const nota = r.pruebas ? ` (${r.pruebas} de prueba: marca “Incluir pagos de prueba” para verlos)` : "";
    if (r.error) return { ok: false, mensaje: `Encontré ${r.encontrados} y guardé ${r.guardados}${nota}. Problema: ${r.error}` };
    return { ok: true, mensaje: r.encontrados ? `Listo: encontré ${r.encontrados} pagos en esas fechas y los guardé${nota}.` : "Freemius no tiene pagos en esas fechas." };
  } catch (e) {
    return { ok: false, mensaje: e instanceof Error ? e.message : "Error al consultar Freemius." };
  }
}

export type Revision = { ok: boolean | null; titulo: string; detalle: string };

/** "Verificar conexión": revisa variables, API de Freemius, tablas y el último aviso del webhook. */
export async function verificarFreemius(): Promise<Revision[]> {
  const { esAdmin } = await obtenerAdminPanel();
  if (!esAdmin) return [{ ok: false, titulo: "Permiso", detalle: "No autorizado." }];
  const r: Revision[] = [];

  const vars: [string, string][] = [
    ["FREEMIUS_PRODUCT_ID", FREEMIUS_PRODUCT_ID],
    ["FREEMIUS_PUBLIC_KEY", FREEMIUS_PUBLIC_KEY],
    ["FREEMIUS_SECRET_KEY", FREEMIUS_SECRET_KEY],
    ["FREEMIUS_API_TOKEN", FREEMIUS_API_TOKEN],
  ];
  const faltan = vars.filter(([, v]) => !v).map(([n]) => n);
  r.push({ ok: faltan.length === 0, titulo: "Variables en Vercel", detalle: faltan.length ? `Faltan: ${faltan.join(", ")}` : "Las 4 están puestas." });
  r.push({
    ok: null,
    titulo: "Modo",
    detalle: FREEMIUS_SANDBOX ? "PRUEBA (FREEMIUS_SANDBOX=1): se aceptan tarjetas de prueba." : "REAL: se cobra con tarjetas de verdad.",
  });

  // API de Freemius (token y número de producto)
  if (FREEMIUS_PRODUCT_ID && FREEMIUS_API_TOKEN) {
    try {
      const res = await fetch(`https://api.freemius.com/v1/products/${FREEMIUS_PRODUCT_ID}/plans.json`, {
        headers: { Authorization: `Bearer ${FREEMIUS_API_TOKEN}`, Accept: "application/json" },
        cache: "no-store",
      });
      if (res.ok) {
        const { plans } = (await res.json()) as { plans?: { id: number; title: string }[] };
        r.push({ ok: true, titulo: "API de Freemius", detalle: `Conectada. Producto ${FREEMIUS_PRODUCT_ID} con ${plans?.length ?? 0} planes: ${(plans ?? []).map((p) => `${p.title} (${p.id})`).join(", ")}` });
      } else {
        r.push({ ok: false, titulo: "API de Freemius", detalle: `Respondió ${res.status}. ${res.status === 401 || res.status === 403 ? "Revisa FREEMIUS_API_TOKEN." : res.status === 404 ? "Revisa FREEMIUS_PRODUCT_ID." : ""}` });
      }
    } catch (e) {
      r.push({ ok: false, titulo: "API de Freemius", detalle: e instanceof Error ? e.message : "No se pudo conectar." });
    }
  }

  if (!servicioConfigurado) {
    r.push({ ok: false, titulo: "Base de datos", detalle: "Falta SUPABASE_SERVICE_ROLE_KEY en Vercel." });
    return r;
  }
  const sb = crearClienteServicio();

  const pagos = await sb.from("freemius_pagos").select("id", { count: "exact", head: true });
  r.push(
    pagos.error
      ? { ok: false, titulo: "Tabla de pagos", detalle: "No existe: ejecuta supabase/actualizacion-3.4.2-pagos-freemius.sql en Supabase." }
      : { ok: true, titulo: "Tabla de pagos", detalle: `Lista. ${pagos.count ?? 0} pagos guardados.` },
  );

  // Webhook: último aviso recibido
  const { data: ev, error: evError } = await sb
    .from("freemius_eventos")
    .select("tipo, firma_valida, resultado, recibido_en")
    .order("recibido_en", { ascending: false })
    .limit(20)
    .returns<{ tipo: string; firma_valida: boolean; resultado: string; recibido_en: string }[]>();
  const url = `${URL_SITIO || "https://www.tunegocioenlineahn.com"}/api/freemius/webhook`;
  if (evError) {
    r.push({ ok: false, titulo: "Webhook", detalle: "Falta la tabla freemius_eventos (SQL de la 3.4)." });
  } else if (!ev || ev.length === 0) {
    r.push({ ok: false, titulo: "Webhook", detalle: `Todavía no ha llegado ningún aviso. En Freemius, el webhook debe apuntar a ${url}` });
  } else {
    const u = ev[0];
    const malas = ev.filter((e) => !e.firma_valida).length;
    const hn = new Date(new Date(u.recibido_en).getTime() - 6 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
    r.push({
      ok: u.firma_valida,
      titulo: "Webhook",
      detalle: `Último aviso: ${hn} (hora de Honduras) · ${u.tipo || "sin tipo"} · ${u.firma_valida ? "firma correcta" : "FIRMA INVÁLIDA: revisa FREEMIUS_SECRET_KEY"} · ${u.resultado}`
        + (malas && u.firma_valida ? ` · ${malas} de los últimos 20 con firma inválida` : "")
        + ` · Dirección: ${url}`,
    });
  }
  return r;
}
