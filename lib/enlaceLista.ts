// Dirección de /tiendas con sus filtros. Sin nada del servidor: se usa también en el navegador.

export type FiltrosLista = { q: string; departamento: number | null; municipio: number | null; tipo: number | null };

/** Arma /tiendas?q=…&departamento=…&municipio=…&tipo=… (sin los vacíos). */
export function enlaceLista(f: Partial<FiltrosLista>): string {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.departamento != null) p.set("departamento", String(f.departamento));
  if (f.municipio != null) p.set("municipio", String(f.municipio));
  if (f.tipo != null) p.set("tipo", String(f.tipo));
  const s = p.toString();
  return s ? `/tiendas?${s}` : "/tiendas";
}
