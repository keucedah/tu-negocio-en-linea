// Ayudas para la lista de países, departamentos y municipios (3.6). Sin nada del servidor:
// se pueden usar en componentes del navegador.
import type { Departamento, Pais, Ubicaciones } from "../panel/types";

/** Honduras: para las bases que todavía no tienen la tabla de países (antes de la 3.6). */
export const PAIS_HONDURAS: Pais = { codigo: "HN", nombre: "Honduras", codigo_tel: "504", etiqueta_region: "Departamento", etiqueta_ciudad: "Municipio" };

/** "Langue, Valle" (y el país si no es Honduras: "Antigua Guatemala, Sacatepéquez, Guatemala") */
export function nombreMunicipio(id: number | null | undefined, u: Ubicaciones): string {
  const m = u.municipios.find((x) => x.id === id);
  if (!m) return "";
  const d = u.departamentos.find((x) => x.id === m.departamento_id);
  if (!d) return m.nombre;
  const pais = d.pais && d.pais !== "HN" ? u.paises?.find((p) => p.codigo === d.pais)?.nombre : undefined;
  return [m.nombre, d.nombre, pais].filter(Boolean).join(", ");
}

/** Departamentos de un país (los que no dicen país son de Honduras). */
export function departamentosDe(u: Ubicaciones, pais: string): Departamento[] {
  return u.departamentos.filter((d) => (d.pais ?? "HN") === pais);
}

/** País con lista según el código de teléfono (504 -> Honduras), o undefined si no tiene lista. */
export function paisPorTelefono(u: Ubicaciones, codigoTel: string): Pais | undefined {
  const p = u.paises?.find((x) => x.codigo_tel === codigoTel);
  return p && u.departamentos.some((d) => (d.pais ?? "HN") === p.codigo) ? p : undefined;
}

/** Para comparar nombres sin tildes ni mayúsculas ("Langue" = "langue" = "LANGÜE"). */
export function claveNombre(t: string): string {
  return t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
}
