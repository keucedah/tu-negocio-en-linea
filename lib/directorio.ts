// Lista pública de tiendas (sitio.com/tiendas), del lado del servidor.
// Lee TODAS las tiendas activas (por bloques de 1000, así no se corta aunque haya muchas).
// Las suspendidas no salen. Solo datos públicos: nunca el celular, el plan, los pagos ni el dueño.
import { unstable_cache } from "next/cache";
import { supabaseConfigurado } from "./config";
import { crearClientePublico } from "./supabase/publico";
import { SEGUNDOS_CACHE, TAG_CATALOGO, TAG_PLATAFORMA } from "./cache";
import { COLOR_ENCABEZADO, COLOR_PRINCIPAL } from "./tema";
import { obtenerAjustes } from "./panel/datos";
import { textoBusqueda, type Directorio, type ProductoEncontrado, type TiendaLista, type TipoLista } from "./directorioComun";

// Por si quedaron archivos de la primera 3.1 que leen estos tipos de aquí
export type { Directorio, Lugar, MunicipioLista, TiendaLista, TipoLista, ProductoEncontrado, FiltrosLista } from "./directorioComun";

/** Máximo de productos que devuelve una búsqueda (para que no se pueda copiar todo de una vez). */
export const MAXIMO_RESULTADOS = 60;
const BLOQUE = 1000;

/** "Ver tiendas" encendido en Ajustes del panel (si falta el SQL de la 3.1, queda encendido). */
export async function tiendasVisibles(): Promise<boolean> {
  return (await obtenerAjustes()).mostrar_tiendas !== false;
}

type FilaTienda = {
  id: number;
  slug: string;
  nombre: string;
  logo_url: string | null;
  color_principal: string | null;
  color_encabezado: string | null;
  tipo_negocio_id: number | null;
  tipo_negocio_otro: string | null;
  municipio_id: number | null;
  productos: number | null;
  /** 3.5: orden por plan (mayor = sale primero; 0 = Gratis). */
  prioridad?: number | null;
};

/** Todas las tiendas activas, de 1000 en 1000. Con el SQL de la 3.1 trae también cuántos productos tiene cada una. */
async function leerTiendas(): Promise<FilaTienda[]> {
  const sb = crearClientePublico();
  const filas: FilaTienda[] = [];
  let conFuncion = true;
  for (let desde = 0; ; desde += BLOQUE) {
    let data: FilaTienda[] | null = null;
    if (conFuncion) {
      const r = await sb.rpc("directorio_tiendas").range(desde, desde + BLOQUE - 1);
      if (r.error) {
        // Falta ejecutar supabase/actualizacion-3.1.sql: se leen las tiendas directo, sin contar productos
        conFuncion = false;
        desde = -BLOQUE;
        continue;
      }
      data = r.data as FilaTienda[];
    } else {
      const r = await sb
        .from("tiendas")
        .select("id, slug, nombre:nombre_tienda, logo_url, color_principal, color_encabezado, tipo_negocio_id, tipo_negocio_otro, municipio_id")
        .eq("activa", true)
        .order("nombre_tienda")
        .order("id")
        .range(desde, desde + BLOQUE - 1);
      if (r.error) throw r.error;
      data = (r.data ?? []).map((x) => ({ ...(x as Omit<FilaTienda, "productos">), productos: null }));
    }
    if (!data?.length) break;
    filas.push(...data);
    if (data.length < BLOQUE) break;
  }
  return filas;
}

const VACIO: Directorio = { tiendas: [], tipos: [], departamentos: [], municipios: [] };

const directorioPublico = unstable_cache(
  async (): Promise<Directorio> => {
    const sb = crearClientePublico();
    const [filas, tipos, d, m] = await Promise.all([
      leerTiendas(),
      sb.from("tipos_negocio").select("id, nombre, color_principal, orden").order("orden").order("nombre"),
      sb.from("departamentos").select("id, nombre").order("nombre"),
      sb.from("municipios").select("id, departamento_id, nombre").order("nombre").range(0, 4999),
    ]);

    const deptos = new Map((d.data ?? []).map((x) => [Number(x.id), String(x.nombre)]));
    const munis = new Map((m.data ?? []).map((x) => [Number(x.id), { nombre: String(x.nombre), depto: Number(x.departamento_id) }]));
    // Todos los tipos (también los desactivados), para que ninguna tienda quede sin su tipo
    const tiposPorId = new Map((tipos.data ?? []).map((x) => [Number(x.id), x]));
    const esOtro = (n: string) => n.trim().toLowerCase() === "otro";

    // 3.5: primero las tiendas de plan más alto, al final las gratis (sort es estable: dentro de cada plan queda el orden por nombre)
    filas.sort((a, b) => Number(b.prioridad ?? 0) - Number(a.prioridad ?? 0));
    const tiendas: TiendaLista[] = filas.map((f) => {
      const tipo = f.tipo_negocio_id != null ? tiposPorId.get(Number(f.tipo_negocio_id)) : undefined;
      const conTipo = tipo && !esOtro(tipo.nombre);
      const muni = f.municipio_id != null ? munis.get(Number(f.municipio_id)) : undefined;
      const depto = muni ? deptos.get(muni.depto) : undefined;
      return {
        id: Number(f.id),
        slug: f.slug,
        nombre: f.nombre,
        logoUrl: f.logo_url,
        colorPrincipal: f.color_principal || COLOR_PRINCIPAL,
        colorEncabezado: f.color_encabezado || COLOR_ENCABEZADO,
        tipoId: conTipo ? Number(tipo.id) : null,
        tipo: conTipo ? tipo.nombre : f.tipo_negocio_otro?.trim() || "Otros negocios",
        municipioId: muni ? Number(f.municipio_id) : null,
        departamentoId: muni ? muni.depto : null,
        lugar: muni ? (depto ? `${muni.nombre}, ${depto}` : muni.nombre) : "",
        productos: f.productos == null ? null : Number(f.productos),
      };
    });

    // Categorías: los tipos de negocio que tienen tiendas, en el orden del panel; "Otros negocios" al final
    const usados = new Set(tiendas.map((t) => t.tipoId));
    const listaTipos: TipoLista[] = [...tiposPorId.values()]
      .filter((x) => usados.has(Number(x.id)))
      .map((x) => ({ id: Number(x.id), nombre: x.nombre, color: x.color_principal || COLOR_PRINCIPAL }));
    if (usados.has(null)) listaTipos.push({ id: 0, nombre: "Otros negocios", color: "#6b7280" });

    const conMunicipio = new Set(tiendas.map((t) => t.municipioId).filter((x): x is number => x != null));
    const municipios = [...conMunicipio]
      .map((id) => ({ id, nombre: munis.get(id)!.nombre, departamentoId: munis.get(id)!.depto }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    const departamentos = [...new Set(municipios.map((x) => x.departamentoId))]
      .filter((id) => deptos.has(id))
      .map((id) => ({ id, nombre: deptos.get(id)! }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

    return { tiendas, tipos: listaTipos, departamentos, municipios };
  },
  ["directorio-tiendas-35"],
  { tags: [TAG_CATALOGO, TAG_PLATAFORMA], revalidate: SEGUNDOS_CACHE },
);

// Sin Supabase (prueba en la computadora): unas tiendas de ejemplo para ver cómo queda
const DEMO: Directorio = (() => {
  const t = (id: number, slug: string, nombre: string, tipoId: number | null, tipo: string, municipioId: number, lugar: string, depto: number, color: string, productos: number): TiendaLista => ({
    id, slug, nombre, logoUrl: null, colorPrincipal: color, colorEncabezado: "#111827", tipoId, tipo, municipioId, departamentoId: depto, lugar, productos,
  });
  return {
    tiendas: [
      t(1, "inversiones-avelar", "Inversiones Avelar", 1, "Ferretería", 1, "Langue, Valle", 1, "#ea580c", 245),
      t(2, "pulperia-la-bendicion", "Pulpería La Bendición", 2, "Abarrotería / pulpería", 1, "Langue, Valle", 1, "#16a34a", 86),
      t(3, "boutique-mariela", "Boutique Mariela", 3, "Ropa y calzado", 2, "Nacaome, Valle", 1, "#7c3aed", 132),
      t(4, "farmacia-san-jose", "Farmacia San José", 4, "Farmacia", 3, "Choluteca, Choluteca", 2, "#2563eb", 410),
      t(5, "repuestos-el-rayo", "Repuestos El Rayo", null, "Repuestos de moto", 3, "Choluteca, Choluteca", 2, "#dc2626", 3),
    ],
    tipos: [
      { id: 1, nombre: "Ferretería", color: "#ea580c" },
      { id: 2, nombre: "Abarrotería / pulpería", color: "#16a34a" },
      { id: 3, nombre: "Ropa y calzado", color: "#7c3aed" },
      { id: 4, nombre: "Farmacia", color: "#2563eb" },
      { id: 0, nombre: "Otros negocios", color: "#6b7280" },
    ],
    departamentos: [{ id: 2, nombre: "Choluteca" }, { id: 1, nombre: "Valle" }],
    municipios: [
      { id: 3, nombre: "Choluteca", departamentoId: 2 },
      { id: 1, nombre: "Langue", departamentoId: 1 },
      { id: 2, nombre: "Nacaome", departamentoId: 1 },
    ],
  };
})();

export async function obtenerDirectorio(): Promise<Directorio> {
  if (!supabaseConfigurado) return DEMO;
  try {
    return await directorioPublico();
  } catch {
    return VACIO;
  }
}

type FilaEncontrada = { id: number; tienda_id: number; nombre: string; precio: number | null; imagen_mini_url: string | null; imagen_url: string | null };

const aEncontrado = (p: FilaEncontrada): ProductoEncontrado => ({
  id: Number(p.id),
  nombre: p.nombre,
  precio: p.precio == null ? null : Number(p.precio),
  imagen: p.imagen_mini_url || p.imagen_url,
  tiendaId: Number(p.tienda_id),
});

const buscarPublico = unstable_cache(
  async (texto: string, ids: number[] | null): Promise<ProductoEncontrado[]> => {
    // 3.5: primero los productos de las tiendas de plan más alto, luego el más barato
    const r = await crearClientePublico().rpc("directorio_buscar", { p_texto: texto, p_tiendas: ids, p_limite: MAXIMO_RESULTADOS });
    if (!r.error) return ((r.data ?? []) as FilaEncontrada[]).map(aEncontrado);
    // Falta el SQL de la 3.5: como antes, los más baratos primero
    let consulta = crearClientePublico()
      .from("productos")
      .select("id, tienda_id, nombre, precio, imagen_mini_url, imagen_url")
      .ilike("nombre_busqueda", `%${texto}%`);
    // Sin filtro de lugar ni tipo no hace falta la lista: Supabase solo deja ver productos de tiendas activas
    if (ids) consulta = consulta.in("tienda_id", ids);
    const { data, error } = await consulta
      .order("precio", { ascending: true, nullsFirst: false })
      .order("id")
      .limit(MAXIMO_RESULTADOS);
    if (error) return [];
    return ((data ?? []) as FilaEncontrada[]).map(aEncontrado);
  },
  ["directorio-buscar-35"],
  { tags: [TAG_CATALOGO], revalidate: SEGUNDOS_CACHE },
);

/** Productos con ese nombre en esas tiendas: primero las de plan más alto y luego los más baratos (máximo 60). */
export async function buscarProductos(q: string, tiendas: TiendaLista[], todas: boolean): Promise<ProductoEncontrado[]> {
  const texto = textoBusqueda(q);
  if (texto.length < 2 || tiendas.length === 0) return [];
  if (!supabaseConfigurado) return [];
  const ids = new Set(tiendas.map((t) => t.id));
  try {
    const filas = await buscarPublico(texto, todas ? null : [...ids].sort((a, b) => a - b));
    return filas.filter((p) => ids.has(p.tiendaId));
  } catch {
    return [];
  }
}
