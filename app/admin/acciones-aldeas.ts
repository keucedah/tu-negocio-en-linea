"use server";

// Aldeas (3.6): revisar las que escribe la gente, corregir, unir repetidas y agregar.
import { revalidatePath } from "next/cache";
import { refrescarCache } from "@/lib/cache";
import { supabaseConfigurado } from "@/lib/config";
import { obtenerAdminPanel } from "@/lib/supabase/server";
import type { Resultado } from "./acciones";

const MODO_DEMO: Resultado = { ok: false, mensaje: "Modo demostración: conecta Supabase para guardar cambios." };
const FALTA_SQL = "Falta ejecutar actualizacion-3.6.sql en Supabase.";
const sinTabla = (m: string) => /does not exist|schema cache|42P01|PGRST20[25]|42883/i.test(m);

async function exigirAdmin() {
  const { supabase, esAdmin } = await obtenerAdminPanel();
  if (!esAdmin) throw new Error("No autorizado");
  return supabase;
}
const err = (e: unknown): Resultado => ({ ok: false, mensaje: e instanceof Error ? e.message : "Error inesperado." });
function listo() {
  revalidatePath("/admin/aldeas");
  refrescarCache();
}
const nombreLimpio = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 80);

export async function marcarAldeaRevisada(id: number): Promise<Resultado> {
  if (!supabaseConfigurado) return MODO_DEMO;
  try {
    const sb = await exigirAdmin();
    const { error } = await sb.from("aldeas").update({ revisada: true }).eq("id", id);
    if (error) return { ok: false, mensaje: sinTabla(error.message) ? FALTA_SQL : error.message };
    listo();
    return { ok: true, mensaje: "Marcada como correcta." };
  } catch (e) {
    return err(e);
  }
}

export async function renombrarAldea(_prev: Resultado, f: FormData): Promise<Resultado> {
  if (!supabaseConfigurado) return MODO_DEMO;
  try {
    const sb = await exigirAdmin();
    const nombre = nombreLimpio(f.get("nombre"));
    if (!nombre) return { ok: false, mensaje: "Escribe el nombre." };
    const { data, error } = await sb.rpc("renombrar_aldea", { p_id: Number(f.get("id")), p_nombre: nombre });
    if (error) return { ok: false, mensaje: sinTabla(error.message) ? FALTA_SQL : error.message };
    if (data) return { ok: false, mensaje: String(data) };
    listo();
    return { ok: true, mensaje: "Nombre corregido. También se corrigió donde ya estaba escrito." };
  } catch (e) {
    return err(e);
  }
}

/** Une "de" con "a": todo lo que decía "de" pasa a decir "a" y "de" se borra. */
export async function unirAldea(de: number, a: number): Promise<Resultado> {
  if (!supabaseConfigurado) return MODO_DEMO;
  try {
    const sb = await exigirAdmin();
    const { error } = await sb.rpc("unir_aldea", { p_de: de, p_a: a });
    if (error) return { ok: false, mensaje: sinTabla(error.message) ? FALTA_SQL : error.message };
    listo();
    return { ok: true, mensaje: "Aldeas unidas." };
  } catch (e) {
    return err(e);
  }
}

export async function unirAldeaForm(_prev: Resultado, f: FormData): Promise<Resultado> {
  const de = Number(f.get("de"));
  const a = Number(f.get("a"));
  if (!a) return { ok: false, mensaje: "Elige con cuál se une." };
  return unirAldea(de, a);
}

export async function eliminarAldea(id: number): Promise<Resultado> {
  if (!supabaseConfigurado) return MODO_DEMO;
  try {
    const sb = await exigirAdmin();
    const { error } = await sb.from("aldeas").delete().eq("id", id);
    if (error) return { ok: false, mensaje: sinTabla(error.message) ? FALTA_SQL : error.message };
    listo();
    return { ok: true, mensaje: "Aldea eliminada de la lista." };
  } catch (e) {
    return err(e);
  }
}

export async function agregarAldea(_prev: Resultado, f: FormData): Promise<Resultado> {
  if (!supabaseConfigurado) return MODO_DEMO;
  try {
    const sb = await exigirAdmin();
    const municipio = Number(f.get("municipio_id"));
    const nombre = nombreLimpio(f.get("nombre"));
    if (!municipio) return { ok: false, mensaje: "Elige el municipio." };
    if (!nombre) return { ok: false, mensaje: "Escribe el nombre de la aldea." };
    const { error } = await sb.from("aldeas").insert({ municipio_id: municipio, nombre, origen: "admin", revisada: true });
    if (error) return { ok: false, mensaje: error.code === "23505" ? "Esa aldea ya está en la lista de ese municipio." : sinTabla(error.message) ? FALTA_SQL : error.message };
    listo();
    return { ok: true, mensaje: `Aldea “${nombre}” agregada.` };
  } catch (e) {
    return err(e);
  }
}
