"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseConfigurado } from "@/lib/config";
import { obtenerAdminPanel } from "@/lib/supabase/server";
import { normalizarCelular } from "@/lib/telefono";
import { aWebp, archivoDe, revisarImagen } from "@/lib/imagenServidor";
import type { Resultado } from "./acciones";

const BUCKET = "imagenes";
const MODO_DEMO: Resultado = { ok: false, mensaje: "Modo demostración: conecta Supabase para guardar cambios." };
const FALTA_SQL = "Falta ejecutar actualizacion-3.2.sql en Supabase (proyecto tu-negocio-en-linea).";

async function exigirAdmin() {
  const { supabase, esAdmin } = await obtenerAdminPanel();
  if (!esAdmin) throw new Error("No autorizado");
  return supabase;
}

const texto = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const err = (e: unknown): Resultado => ({ ok: false, mensaje: e instanceof Error ? e.message : "Error inesperado." });
const sinTabla = (m: string) => /does not exist|schema cache|42P01|PGRST205/i.test(m);

function listo() {
  revalidatePath("/admin/comisionistas", "layout");
}

export async function guardarComisionista(_prev: Resultado, f: FormData): Promise<Resultado> {
  if (!supabaseConfigurado) return MODO_DEMO;
  const subidas: string[] = [];
  let nuevoId: number | null = null;
  let supabase: Awaited<ReturnType<typeof exigirAdmin>> | null = null;
  try {
    supabase = await exigirAdmin();
    const id = Number(f.get("id")) || null;
    const nombre = texto(f, "nombre", 80).replace(/\s+/g, " ");
    if (!nombre) return { ok: false, mensaje: "Escribe el nombre completo del comisionista." };
    const cel = normalizarCelular(texto(f, "codigo_pais", 4) || "504", texto(f, "celular", 30));
    if (!cel.ok) return { ok: false, mensaje: cel.error };
    if (!cel.nacional) return { ok: false, mensaje: "Escribe el celular del comisionista." };

    const foto = archivoDe(f, "foto");
    const errImg = revisarImagen(foto, "La foto del comisionista");
    if (errImg) return { ok: false, mensaje: errImg };

    const anterior = id ? (await supabase.from("comisionistas").select("foto_path").eq("id", id).maybeSingle()).data : null;
    if (id && !anterior) return { ok: false, mensaje: "No se encontró el comisionista." };

    const datos: Record<string, unknown> = {
      nombre,
      identidad: texto(f, "identidad", 30),
      direccion: texto(f, "direccion", 200),
      codigo_pais: cel.codigo,
      celular: cel.nacional,
      zona: texto(f, "zona", 80),
      activo: id ? f.get("activo") === "on" : true,
      notas: texto(f, "notas", 1000),
      actualizado_en: new Date().toISOString(),
    };

    let quitar: string | null = null;
    if (foto) {
      const webp = await aWebp(foto, 900);
      const ruta = `comisionistas/${crypto.randomUUID()}.webp`;
      const { error } = await supabase.storage.from(BUCKET).upload(ruta, webp, { contentType: "image/webp", cacheControl: "31536000" });
      if (error) throw new Error("No se pudo subir la foto: " + error.message);
      subidas.push(ruta);
      Object.assign(datos, { foto_url: supabase.storage.from(BUCKET).getPublicUrl(ruta).data.publicUrl, foto_path: ruta });
      quitar = anterior?.foto_path ?? null;
    } else if (f.get("quitar_foto") === "on") {
      Object.assign(datos, { foto_url: null, foto_path: null });
      quitar = anterior?.foto_path ?? null;
    }

    if (id) {
      const { error } = await supabase.from("comisionistas").update(datos).eq("id", id);
      if (error) throw new Error(sinTabla(error.message) ? FALTA_SQL : "No se pudo guardar: " + error.message);
    } else {
      const { data, error } = await supabase.from("comisionistas").insert(datos).select("id").single();
      if (error) throw new Error(sinTabla(error.message) ? FALTA_SQL : "No se pudo guardar: " + error.message);
      nuevoId = Number(data.id);
    }
    if (quitar) await supabase.storage.from(BUCKET).remove([quitar]);
    listo();
    if (id) return { ok: true, mensaje: "Datos guardados." };
  } catch (e) {
    if (subidas.length && supabase) await supabase.storage.from(BUCKET).remove(subidas).catch(() => {});
    return err(e);
  }
  redirect(`/admin/comisionistas/${nuevoId}?nuevo=1`);
}

export async function eliminarComisionista(id: number): Promise<Resultado> {
  if (!supabaseConfigurado) return MODO_DEMO;
  try {
    const supabase = await exigirAdmin();
    const { data } = await supabase.from("comisionistas").select("foto_path").eq("id", id).maybeSingle();
    const { error } = await supabase.from("comisionistas").delete().eq("id", id);
    if (error) return { ok: false, mensaje: error.message };
    if (data?.foto_path) await supabase.storage.from(BUCKET).remove([data.foto_path]);
  } catch (e) {
    return err(e);
  }
  listo();
  redirect("/admin/comisionistas");
}

/** QR nuevo (por ejemplo, si perdió el carnet): el carnet anterior deja de ser válido. */
export async function nuevoQrComisionista(id: number): Promise<Resultado> {
  if (!supabaseConfigurado) return MODO_DEMO;
  try {
    const supabase = await exigirAdmin();
    const { error } = await supabase
      .from("comisionistas")
      .update({ token: crypto.randomUUID(), actualizado_en: new Date().toISOString() })
      .eq("id", id);
    if (error) return { ok: false, mensaje: error.message };
    listo();
    return { ok: true, mensaje: "QR nuevo creado. Imprime el carnet otra vez: el anterior ya no es válido." };
  } catch (e) {
    return err(e);
  }
}
