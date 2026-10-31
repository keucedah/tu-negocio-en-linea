import { NextResponse, type NextRequest } from "next/server";
import { buscarProductos, obtenerDirectorio, tiendasVisibles } from "@/lib/directorio";
import { leerFiltrosLista, tiendasDelFiltro } from "@/lib/directorioComun";

// Buscador de productos de /tiendas: se llama mientras el visitante escribe.
// /api/tiendas?q=arroz&departamento=1&municipio=3&tipo=2 → máximo 60 productos, los más baratos primero.
export async function GET(req: NextRequest) {
  if (!(await tiendasVisibles())) return NextResponse.json({ productos: [] }, { status: 404 });
  const f = leerFiltrosLista(req.nextUrl.searchParams);
  const d = await obtenerDirectorio();
  const tiendas = tiendasDelFiltro(d, f);
  const productos = await buscarProductos(f.q, tiendas, tiendas.length === d.tiendas.length);
  return NextResponse.json({ productos }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
}
