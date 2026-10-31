// Lista de tiendas (/tiendas): tipos y filtros. Sin nada del servidor: se usa también en el navegador,
// así la lista se filtra al momento mientras el visitante escribe o elige departamento y municipio.
import { normalizar } from "./tienda/filtros";

export type TiendaLista = {
  id: number;
  slug: string;
  nombre: string;
  logoUrl: string | null;
  colorPrincipal: string;
  colorEncabezado: string;
  /** Id del tipo de negocio; null = "Otros negocios" (escribieron su propio tipo o no tiene). */
  tipoId: number | null;
  tipo: string;
  municipioId: number | null;
  departamentoId: number | null;
  /** "Langue, Valle" */
  lugar: string;
  /** null = no se pudo contar (falta el SQL de la 3.1). */
  productos: number | null;
};

export type TipoLista = { id: number; nombre: string; color: string };
export type Lugar = { id: number; nombre: string };
export type MunicipioLista = Lugar & { departamentoId: number };

export type Directorio = {
  tiendas: TiendaLista[];
  tipos: TipoLista[];
  /** Solo los departamentos y municipios que tienen tiendas. */
  departamentos: Lugar[];
  municipios: MunicipioLista[];
};

export type ProductoEncontrado = {
  id: number;
  nombre: string;
  precio: number | null;
  imagen: string | null;
  tiendaId: number;
};

export type FiltrosLista = { q: string; departamento: number | null; municipio: number | null; tipo: number | null };

/** Lee ?q=…&departamento=…&municipio=…&tipo=… (tipo=0 es "Otros negocios"). */
export function leerFiltrosLista(p: Record<string, string | string[] | undefined> | URLSearchParams): FiltrosLista {
  const uno = (k: string) => (p instanceof URLSearchParams ? p.get(k) : Array.isArray(p[k]) ? p[k][0] : p[k]) ?? "";
  const id = (k: string) => {
    const n = Number(uno(k));
    return uno(k) !== "" && Number.isInteger(n) && n >= 0 ? n : null;
  };
  return { q: uno("q").slice(0, 60).trim(), departamento: id("departamento"), municipio: id("municipio"), tipo: id("tipo") };
}

/** Arma /tiendas?q=…&departamento=…&municipio=…&tipo=… (sin los vacíos). */
export function enlaceLista(f: Partial<FiltrosLista>, ruta = "/tiendas"): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.departamento != null) p.set("departamento", String(f.departamento));
  if (f.municipio != null) p.set("municipio", String(f.municipio));
  if (f.tipo != null) p.set("tipo", String(f.tipo));
  const s = p.toString();
  return s ? `${ruta}?${s}` : ruta;
}

/** Tiendas del lugar elegido (sin mirar el tipo ni el texto). */
export function tiendasDelLugar(d: Directorio, f: FiltrosLista): TiendaLista[] {
  return d.tiendas.filter(
    (t) => (f.municipio == null || t.municipioId === f.municipio) && (f.departamento == null || t.departamentoId === f.departamento),
  );
}

export function esDelTipo(t: TiendaLista, tipo: number | null): boolean {
  return tipo == null || (tipo === 0 ? t.tipoId == null : t.tipoId === tipo);
}

/** Tiendas del lugar y del tipo elegidos (sin mirar el texto). */
export function tiendasDelFiltro(d: Directorio, f: FiltrosLista): TiendaLista[] {
  return tiendasDelLugar(d, f).filter((t) => esDelTipo(t, f.tipo));
}

/** true si la tienda coincide con lo escrito (en su nombre, su tipo o su municipio). */
export function coincideTexto(t: TiendaLista, q: string): boolean {
  const palabras = normalizar(q).split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const donde = normalizar(`${t.nombre} ${t.tipo} ${t.lugar}`);
  return palabras.every((p) => donde.includes(p));
}

/** Texto para buscar productos: sin comodines ni signos que PostgREST interpreta. */
export function textoBusqueda(q: string): string {
  return normalizar(q).replace(/[%_*,()\\."]/g, " ").replace(/\s+/g, " ").trim();
}

export function nombreLugar(d: Directorio, f: FiltrosLista): string {
  if (f.municipio != null) {
    const m = d.municipios.find((x) => x.id === f.municipio);
    const dep = m && d.departamentos.find((x) => x.id === m.departamentoId);
    if (m) return dep ? `${m.nombre}, ${dep.nombre}` : m.nombre;
  }
  if (f.departamento != null) {
    const dep = d.departamentos.find((x) => x.id === f.departamento);
    if (dep) return dep.nombre;
  }
  return "Honduras";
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
