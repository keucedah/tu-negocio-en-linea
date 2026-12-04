// Ubicación de quien se registra: país, departamento o provincia, municipio (o distrito, o cantón) y
// aldea (opcional). Desde la 3.6 los países con lista eligen departamento y municipio de la lista
// guardada en Supabase (la misma que usa la App), así todos quedan escritos igual.
import { crearClienteServicio } from "../supabase/servicio";
import { claveNombre } from "../panel/ubicaciones";
import { PAISES } from "../telefono";
import { igual, sugerencias } from "../ubicaciones/parecido";

export type Ubicacion = { pais: string; region: string; ciudad: string; aldea: string; municipio_id: number | null };

export const CODIGO_HONDURAS = "504";

/** Nombre del país a partir de su código de teléfono (la lista de países es la misma). */
export function nombrePais(codigo: string): string {
  return PAISES.find((p) => p.codigo === codigo)?.nombre ?? "";
}

const limpio = (t: unknown, max: number) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, max);

type FilaMuni = { id: number; nombre: string; departamento_id: number };

/**
 * Revisa la ubicación (3.6). En los países con lista (Honduras, Guatemala, El Salvador, Nicaragua y
 * Costa Rica) el departamento y el municipio se eligen de la lista. Si llega el municipio escrito
 * (la App 1.2), se busca en la lista sin importar tildes ni errores pequeños; ya no se crean municipios.
 * La aldea la deja escrita igual que en la lista la base de datos (y si es nueva, la agrega).
 */
export async function resolverUbicacion(entrada: {
  codigoPais: string;
  departamentoId?: number | null;
  municipioId?: number | null;
  region?: string;
  ciudad?: string;
  aldea?: string;
}): Promise<{ ok: true; ubicacion: Ubicacion } | { ok: false; mensaje: string }> {
  const nombre = nombrePais(entrada.codigoPais);
  if (!nombre) return { ok: false, mensaje: "Elige tu país." };
  const ciudad = limpio(entrada.ciudad, 60);
  const aldea = limpio(entrada.aldea, 80);
  const region = limpio(entrada.region, 60);
  const sb = crearClienteServicio();

  // ¿El país tiene lista? (antes de la 3.6 solo Honduras)
  const { data: paisLista, error: sinPaises } = await sb
    .from("paises")
    .select("codigo, nombre, etiqueta_region, etiqueta_ciudad")
    .eq("codigo_tel", entrada.codigoPais)
    .maybeSingle<{ codigo: string; nombre: string; etiqueta_region: string; etiqueta_ciudad: string }>();
  const pais = paisLista ?? (sinPaises && entrada.codigoPais === CODIGO_HONDURAS
    ? { codigo: "HN", nombre: "Honduras", etiqueta_region: "Departamento", etiqueta_ciudad: "Municipio" }
    : null);

  if (!pais) {
    if (!region) return { ok: false, mensaje: "Escribe tu departamento o provincia." };
    if (!ciudad) return { ok: false, mensaje: "Escribe tu municipio o ciudad." };
    return { ok: true, ubicacion: { pais: nombre, region, ciudad, aldea, municipio_id: null } };
  }
  const deptoTxt = pais.etiqueta_region.toLowerCase();
  const muniTxt = pais.etiqueta_ciudad.toLowerCase();

  // Departamento: el elegido, o el escrito si coincide
  let depQ = sb.from("departamentos").select("id, nombre");
  if (!sinPaises) depQ = depQ.eq("pais", pais.codigo);
  const { data: deps } = await depQ.returns<{ id: number; nombre: string }[]>();
  const depId = Number(entrada.departamentoId);
  let dep = (deps ?? []).find((d) => d.id === depId);
  // Si eligió el municipio, el departamento sale de ahí
  const muniId = Number(entrada.municipioId);
  let muni: FilaMuni | undefined;
  if (Number.isInteger(muniId) && muniId > 0) {
    const { data } = await sb.from("municipios").select("id, nombre, departamento_id").eq("id", muniId).maybeSingle<FilaMuni>();
    if (data && (deps ?? []).some((d) => d.id === data.departamento_id)) {
      muni = data;
      dep = (deps ?? []).find((d) => d.id === data.departamento_id);
    }
  }
  if (!dep && region) dep = (deps ?? []).find((d) => claveNombre(d.nombre) === claveNombre(region));
  if (!dep) return { ok: false, mensaje: `Elige tu ${deptoTxt}.` };

  if (!muni) {
    const { data: lista } = await sb.from("municipios").select("id, nombre, departamento_id").eq("departamento_id", dep.id).returns<FilaMuni[]>();
    // Sin lista de ciudades (Estados Unidos): la ciudad queda como la escribió
    if (!(lista ?? []).length) {
      if (!ciudad) return { ok: false, mensaje: `Escribe tu ${muniTxt}.` };
      return { ok: true, ubicacion: { pais: pais.nombre, region: dep.nombre, ciudad, aldea, municipio_id: null } };
    }
    if (!ciudad) return { ok: false, mensaje: `Elige tu ${muniTxt}.` };
    muni = igual(lista ?? [], ciudad, (m) => m.nombre) ?? sugerencias(lista ?? [], ciudad, (m) => m.nombre, 1, 0.75)[0];
    if (!muni) return { ok: false, mensaje: `No encontramos "${ciudad}" en ${dep.nombre}. Elige tu ${muniTxt} de la lista.` };
  }
  return { ok: true, ubicacion: { pais: pais.nombre, region: dep.nombre, ciudad: muni.nombre, aldea, municipio_id: muni.id } };
}
