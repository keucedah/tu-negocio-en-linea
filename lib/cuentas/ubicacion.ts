// Ubicación que escribe quien se registra (3.5): país (de la lista), departamento o provincia,
// municipio o ciudad y aldea (opcional). En Honduras el departamento sale de la lista y el municipio
// se busca en la lista de municipios; si no está, se agrega (así la lista crece sola y los delivery
// y el buscador por lugar funcionan igual que con los municipios que agrega el administrador).
import { crearClienteServicio } from "../supabase/servicio";
import { claveNombre } from "../panel/ubicaciones";
import { PAISES } from "../telefono";

export type Ubicacion = { pais: string; region: string; ciudad: string; aldea: string; municipio_id: number | null };

export const CODIGO_HONDURAS = "504";

/** Nombre del país a partir de su código de teléfono (la lista de países es la misma). */
export function nombrePais(codigo: string): string {
  return PAISES.find((p) => p.codigo === codigo)?.nombre ?? "";
}

const limpio = (t: unknown, max: number) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Revisa la ubicación y, en Honduras, deja el municipio de la lista (lo crea si falta).
 * @param departamentoId solo en Honduras: el departamento elegido en la lista.
 */
export async function resolverUbicacion(entrada: {
  codigoPais: string;
  departamentoId?: number | null;
  region?: string;
  ciudad: string;
  aldea?: string;
}): Promise<{ ok: true; ubicacion: Ubicacion } | { ok: false; mensaje: string }> {
  const pais = nombrePais(entrada.codigoPais);
  if (!pais) return { ok: false, mensaje: "Elige tu país." };
  const ciudad = limpio(entrada.ciudad, 60);
  const aldea = limpio(entrada.aldea, 80);
  let region = limpio(entrada.region, 60);

  if (entrada.codigoPais !== CODIGO_HONDURAS) {
    if (!region) return { ok: false, mensaje: "Escribe tu departamento o provincia." };
    if (!ciudad) return { ok: false, mensaje: "Escribe tu municipio o ciudad." };
    return { ok: true, ubicacion: { pais, region, ciudad, aldea, municipio_id: null } };
  }

  const sb = crearClienteServicio();
  const depId = Number(entrada.departamentoId);
  const { data: dep } = Number.isInteger(depId) && depId > 0
    ? await sb.from("departamentos").select("id, nombre").eq("id", depId).maybeSingle<{ id: number; nombre: string }>()
    : { data: null };
  if (!dep) return { ok: false, mensaje: "Elige tu departamento." };
  region = dep.nombre;
  if (!ciudad) return { ok: false, mensaje: "Escribe tu municipio o ciudad." };

  const { data: lista } = await sb.from("municipios").select("id, nombre").eq("departamento_id", dep.id).returns<{ id: number; nombre: string }[]>();
  let muni = (lista ?? []).find((m) => claveNombre(m.nombre) === claveNombre(ciudad));
  if (!muni) {
    const { data: nuevo, error } = await sb
      .from("municipios")
      .insert({ departamento_id: dep.id, nombre: ciudad })
      .select("id, nombre")
      .single<{ id: number; nombre: string }>();
    // Si otro lo creó al mismo tiempo (nombre repetido), se busca otra vez
    if (error || !nuevo) {
      const { data: otra } = await sb.from("municipios").select("id, nombre").eq("departamento_id", dep.id).returns<{ id: number; nombre: string }[]>();
      muni = (otra ?? []).find((m) => claveNombre(m.nombre) === claveNombre(ciudad));
    } else {
      muni = nuevo;
    }
  }
  return { ok: true, ubicacion: { pais, region, ciudad: muni?.nombre ?? ciudad, aldea, municipio_id: muni?.id ?? null } };
}
