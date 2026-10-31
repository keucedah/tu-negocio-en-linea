// Lista pública de tiendas (sitio.com/tiendas), con el mismo orden de ideas que la App para todos:
// buscador de productos, categorías (tipos de negocio), departamento, municipio y tipo.
// Solo sale lo público: nombre, logo, colores, tipo, municipio y cuántos productos tiene.
// Nunca el celular, el plan, los pagos, el dueño ni los mototaxistas.
import { unstable_cache } from "next/cache";
import { supabaseConfigurado } from "./config";
import { crearClientePublico } from "./supabase/publico";
import { SEGUNDOS_CACHE, TAG_CATALOGO, TAG_PLATAFORMA } from "./cache";
import { COLOR_ENCABEZADO, COLOR_PRINCIPAL } from "./tema";
import { normalizar } from "./tienda/filtros";
import type { FiltrosLista } from "./enlaceLista";

export type { FiltrosLista };

/** Una tienda sale en la lista solo si está activa y tiene al menos estos productos. */
export const MINIMO_PRODUCTOS = 10;
/** Máximo de productos que devuelve una búsqueda (para que no se pueda copiar todo de una vez). */
export const MAXIMO_RESULTADOS = 60;

export type TiendaLista = {
  id: number;
  slug: string;
  nombre: string;
  logoUrl: string | null;
  colorPrincipal: string;
  colorEncabezado: string;
  /** Id del tipo de negocio; null = "Otro" (escribieron su propio tipo). */
  tipoId: number | null;
  tipo: string;
  municipioId: number | null;
  departamentoId: number | null;
  /** "Langue, Valle" */
  lugar: string;
  productos: number;
};

export type TipoLista = { id: number; nombre: string; color: string; tiendas: number };
export type Lugar = { id: number; nombre: string };
export type MunicipioLista = Lugar & { departamentoId: number };

export type Directorio = {
  tiendas: TiendaLista[];
  tipos: TipoLista[];
  /** Solo los departamentos y municipios que tienen tiendas en la lista. */
  departamentos: Lugar[];
  municipios: MunicipioLista[];
};

export type ProductoEncontrado = {
  id: number;
  nombre: string;
  precio: number | null;
  imagen: string | null;
  tienda: TiendaLista;
};

type FilaTienda = {
  id: number;
  slug: string;
  nombre_tienda: string;
  logo_url: string | null;
  color_principal: string | null;
  color_encabezado: string | null;
  tipo_negocio_id: number | null;
  tipo_negocio_otro: string | null;
  municipio_id: number | null;
  productos: { count: number }[];
};

const VACIO: Directorio = { tiendas: [], tipos: [], departamentos: [], municipios: [] };

const directorioPublico = unstable_cache(
  async (): Promise<Directorio> => {
    const sb = crearClientePublico();
    const [t, tipos, d, m] = await Promise.all([
      sb
        .from("tiendas")
        .select(
          "id, slug, nombre_tienda, logo_url, color_principal, color_encabezado, tipo_negocio_id, tipo_negocio_otro, municipio_id, productos(count)",
        )
        .eq("activa", true)
        .order("nombre_tienda")
        .returns<FilaTienda[]>(),
      sb.from("tipos_negocio").select("id, nombre, color_principal, orden, activo").order("orden").order("nombre"),
      sb.from("departamentos").select("id, nombre").order("nombre"),
      sb.from("municipios").select("id, departamento_id, nombre").order("nombre"),
    ]);
    if (t.error || !t.data) return VACIO;

    const deptos = new Map((d.data ?? []).map((x) => [Number(x.id), String(x.nombre)]));
    const munis = new Map((m.data ?? []).map((x) => [Number(x.id), { nombre: String(x.nombre), depto: Number(x.departamento_id) }]));
    const tiposPorId = new Map((tipos.data ?? []).filter((x) => x.activo).map((x) => [Number(x.id), x]));

    const tiendas: TiendaLista[] = [];
    for (const f of t.data) {
      const productos = f.productos?.[0]?.count ?? 0;
      if (productos < MINIMO_PRODUCTOS) continue;
      const tipo = f.tipo_negocio_id != null ? tiposPorId.get(Number(f.tipo_negocio_id)) : undefined;
      const muni = f.municipio_id != null ? munis.get(Number(f.municipio_id)) : undefined;
      const depto = muni ? deptos.get(muni.depto) : undefined;
      tiendas.push({
        id: Number(f.id),
        slug: f.slug,
        nombre: f.nombre_tienda,
        logoUrl: f.logo_url,
        colorPrincipal: f.color_principal || COLOR_PRINCIPAL,
        colorEncabezado: f.color_encabezado || COLOR_ENCABEZADO,
        tipoId: tipo && tipo.nombre.toLowerCase() !== "otro" ? Number(tipo.id) : null,
        tipo: tipo && tipo.nombre.toLowerCase() !== "otro" ? tipo.nombre : f.tipo_negocio_otro || "Otros negocios",
        municipioId: muni ? Number(f.municipio_id) : null,
        departamentoId: muni ? muni.depto : null,
        lugar: muni ? (depto ? `${muni.nombre}, ${depto}` : muni.nombre) : "",
        productos,
      });
    }

    // Categorías: los tipos de negocio que tienen tiendas, en el orden del panel; "Otros" al final
    const conteo = new Map<number | null, number>();
    for (const x of tiendas) conteo.set(x.tipoId, (conteo.get(x.tipoId) ?? 0) + 1);
    const listaTipos: TipoLista[] = [...tiposPorId.values()]
      .filter((x) => conteo.has(Number(x.id)))
      .map((x) => ({ id: Number(x.id), nombre: x.nombre, color: x.color_principal || COLOR_PRINCIPAL, tiendas: conteo.get(Number(x.id)) ?? 0 }));
    if (conteo.has(null)) listaTipos.push({ id: 0, nombre: "Otros negocios", color: "#6b7280", tiendas: conteo.get(null) ?? 0 });

    const conMunicipio = new Set(tiendas.map((x) => x.municipioId).filter((x): x is number => x != null));
    const municipios: MunicipioLista[] = [...conMunicipio]
      .map((id) => ({ id, nombre: munis.get(id)!.nombre, departamentoId: munis.get(id)!.depto }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    const conDepto = new Set(municipios.map((x) => x.departamentoId));
    const departamentos: Lugar[] = [...conDepto]
      .filter((id) => deptos.has(id))
      .map((id) => ({ id, nombre: deptos.get(id)! }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

    return { tiendas, tipos: listaTipos, departamentos, municipios };
  },
  ["directorio-tiendas"],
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
      t(5, "repuestos-el-rayo", "Repuestos El Rayo", null, "Repuestos de moto", 3, "Choluteca, Choluteca", 2, "#dc2626", 58),
    ],
    tipos: [
      { id: 1, nombre: "Ferretería", color: "#ea580c", tiendas: 1 },
      { id: 2, nombre: "Abarrotería / pulpería", color: "#16a34a", tiendas: 1 },
      { id: 3, nombre: "Ropa y calzado", color: "#7c3aed", tiendas: 1 },
      { id: 4, nombre: "Farmacia", color: "#2563eb", tiendas: 1 },
      { id: 0, nombre: "Otros negocios", color: "#6b7280", tiendas: 1 },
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


/** Lee ?q=…&departamento=…&municipio=…&tipo=… (tipo=0 es "Otros negocios"). */
export function leerFiltrosLista(p: Record<string, string | string[] | undefined>): FiltrosLista {
  const uno = (k: string) => (Array.isArray(p[k]) ? p[k][0] : p[k]) ?? "";
  const id = (k: string) => {
    const n = Number(uno(k));
    return uno(k) !== "" && Number.isInteger(n) && n >= 0 ? n : null;
  };
  return { q: uno("q").slice(0, 60).trim(), departamento: id("departamento"), municipio: id("municipio"), tipo: id("tipo") };
}

/** Tiendas del lugar elegido (sin mirar el tipo ni el texto). */
export function tiendasDelLugar(d: Directorio, f: FiltrosLista): TiendaLista[] {
  return d.tiendas.filter(
    (t) => (f.municipio == null || t.municipioId === f.municipio) && (f.departamento == null || t.departamentoId === f.departamento),
  );
}

/** Tiendas con todos los filtros. El texto busca en el nombre y el tipo de la tienda. */
export function filtrarTiendas(d: Directorio, f: FiltrosLista): TiendaLista[] {
  const texto = normalizar(f.q);
  return tiendasDelLugar(d, f).filter(
    (t) =>
      (f.tipo == null || (f.tipo === 0 ? t.tipoId == null : t.tipoId === f.tipo)) &&
      (!texto || normalizar(t.nombre).includes(texto) || normalizar(t.tipo).includes(texto)),
  );
}

const buscarPublico = unstable_cache(
  async (texto: string, ids: number[]) => {
    const { data, error } = await crearClientePublico()
      .from("productos")
      .select("id, tienda_id, nombre, precio, imagen_mini_url, imagen_url")
      .in("tienda_id", ids)
      .ilike("nombre_busqueda", `%${texto}%`)
      .order("precio", { ascending: true, nullsFirst: false })
      .order("id")
      .limit(MAXIMO_RESULTADOS);
    if (error) return [];
    return data;
  },
  ["directorio-buscar"],
  { tags: [TAG_CATALOGO], revalidate: SEGUNDOS_CACHE },
);

/** Productos con ese nombre en las tiendas de la lista (los más baratos primero). */
export async function buscarProductos(q: string, tiendas: TiendaLista[]): Promise<ProductoEncontrado[]> {
  // Sin comodines ni signos que PostgREST interpreta (igual que el buscador de cada tienda)
  const texto = normalizar(q).replace(/[%_*,()\\."]/g, " ").replace(/\s+/g, " ").trim();
  if (texto.length < 2 || tiendas.length === 0 || !supabaseConfigurado) return [];
  const porId = new Map(tiendas.map((t) => [t.id, t]));
  try {
    const filas = await buscarPublico(texto, [...porId.keys()].sort((a, b) => a - b));
    return filas.flatMap((p) => {
      const tienda = porId.get(Number(p.tienda_id));
      return tienda
        ? [{ id: Number(p.id), nombre: p.nombre, precio: p.precio == null ? null : Number(p.precio), imagen: p.imagen_mini_url || p.imagen_url, tienda }]
        : [];
    });
  } catch {
    return [];
  }
}

/** Dibujito de cada tipo de tienda, igual que en la App. */
export function emojiTipo(nombre: string): string {
  const n = normalizar(nombre);
  return ICONOS.find(([palabras]) => palabras.some((p) => n.includes(p)))?.[1] ?? "🏪";
}

const ICONOS: [string[], string][] = [
  [["ferreter", "construcc", "materiales"], "🔨"],
  [["farmac", "botica", "medic"], "💊"],
  [["abarrot", "pulper", "super", "despensa", "minisuper"], "🛒"],
  [["ropa", "boutique", "moda"], "👕"],
  [["calzado", "zapat"], "👟"],
  [["perfum", "belleza", "cosmet", "estetica"], "💄"],
  [["veterin", "agro", "semilla", "ganad"], "🌱"],
  [["repuesto", "moto", "taller", "llanta"], "🏍️"],
  [["celular", "electron", "tecnolog", "computa"], "📱"],
  [["electrodom"], "🔌"],
  [["librer", "papeler", "escolar"], "📚"],
  [["muebl"], "🛋️"],
  [["panader", "reposter", "pastel"], "🥖"],
  [["restaur", "comida", "cafeter", "pupus", "aliment"], "🍽️"],
  [["jugueter"], "🧸"],
  [["joyer", "accesorio"], "💍"],
  [["floris", "vivero"], "💐"],
  [["carnic", "carne", "pollo"], "🍗"],
  [["bebida", "licor", "agua"], "🥤"],
  [["deport"], "⚽"],
  [["mascota"], "🐾"],
];
