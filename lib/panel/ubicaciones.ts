// Países, departamentos y municipios (2.5; países y lista completa en 3.6). Son públicos: se leen sin
// sesión y se guardan en caché. Las aldeas se piden aparte, por municipio (/api/ubicaciones/aldeas).
import { unstable_cache } from "next/cache";
import { supabaseConfigurado } from "../config";
import { crearClientePublico } from "../supabase/publico";
import { SEGUNDOS_CACHE, TAG_PLATAFORMA } from "../cache";
import type { Departamento, Municipio, Pais, Ubicaciones } from "./types";

import { PAIS_HONDURAS } from "../ubicaciones/lista";
export { PAIS_HONDURAS };

const ubicacionesPublicas = unstable_cache(
  async (): Promise<Ubicaciones> => {
    const sb = crearClientePublico();
    const [p, d, m] = await Promise.all([
      sb.from("paises").select("codigo, nombre, codigo_tel, etiqueta_region, etiqueta_ciudad").order("orden"),
      sb.from("departamentos").select("id, nombre, pais").order("nombre"),
      sb.from("municipios").select("id, departamento_id, nombre, grupo, oficial").order("nombre").range(0, 9999),
    ]);
    // Antes de la 3.6 (sin países ni columnas nuevas): solo Honduras, como antes
    if (p.error || d.error || m.error) {
      const [d2, m2] = await Promise.all([
        sb.from("departamentos").select("id, nombre").order("nombre"),
        sb.from("municipios").select("id, departamento_id, nombre").order("nombre").range(0, 9999),
      ]);
      // Sin las tablas (falta el SQL de la 2.5) el panel sigue funcionando sin municipios
      if (d2.error || m2.error) return { paises: [], departamentos: [], municipios: [] };
      return {
        paises: [PAIS_HONDURAS],
        departamentos: d2.data.map((x) => ({ id: Number(x.id), nombre: x.nombre, pais: "HN" })),
        municipios: m2.data.map((x) => ({ id: Number(x.id), departamento_id: Number(x.departamento_id), nombre: x.nombre })),
      };
    }
    return {
      paises: p.data as Pais[],
      departamentos: d.data.map((x): Departamento => ({ id: Number(x.id), nombre: x.nombre, pais: x.pais })),
      municipios: m.data.map((x): Municipio => ({
        id: Number(x.id),
        departamento_id: Number(x.departamento_id),
        nombre: x.nombre,
        grupo: x.grupo,
        oficial: x.oficial,
      })),
    };
  },
  ["ubicaciones-3.6"],
  { tags: [TAG_PLATAFORMA], revalidate: SEGUNDOS_CACHE },
);

export async function obtenerUbicaciones(): Promise<Ubicaciones> {
  if (!supabaseConfigurado) return { paises: [], departamentos: [], municipios: [] };
  return ubicacionesPublicas();
}

export { nombreMunicipio, departamentosDe, paisPorTelefono, claveNombre } from "../ubicaciones/lista";
