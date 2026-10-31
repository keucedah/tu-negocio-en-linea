import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Marca from "@/components/Marca";
import ListaTiendas from "@/components/directorio/ListaTiendas";
import { obtenerAjustes } from "@/lib/panel/datos";
import { buscarProductos, obtenerDirectorio } from "@/lib/directorio";
import { leerFiltrosLista, tiendasDelFiltro } from "@/lib/directorioComun";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const a = await obtenerAjustes();
  const f = leerFiltrosLista(await searchParams);
  const filtrada = f.q || f.departamento != null || f.municipio != null || f.tipo != null;
  return {
    title: `Tiendas en línea de Honduras | ${a.nombre_negocio}`,
    description: "Busca productos y tiendas de Honduras por departamento, municipio y tipo de negocio. Arma tu pedido y envíalo por WhatsApp.",
    alternates: { canonical: "/tiendas" },
    // Las búsquedas y los filtros no se guardan en Google; solo la lista completa
    robots: filtrada ? { index: false, follow: true } : undefined,
  };
}

export default async function Tiendas({ searchParams }: Props) {
  const ajustes = await obtenerAjustes();
  // Apagado desde Ajustes del panel: la página no existe
  if (ajustes.mostrar_tiendas === false) notFound();
  const f = leerFiltrosLista(await searchParams);
  const d = await obtenerDirectorio();
  const delFiltro = tiendasDelFiltro(d, f);
  const productos = f.q ? await buscarProductos(f.q, delFiltro, delFiltro.length === d.tiendas.length) : [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Encabezado de la plataforma, como la barra de arriba de la App */}
      <header className="sticky top-0 z-30 border-b border-marino-800 bg-marino-900/95 text-white backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="min-w-0">
            <Marca nombre={ajustes.nombre_negocio} eslogan="Todo lo que buscas, en tu municipio" claro />
          </Link>
          <Link href="/" className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10">
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden>
              <path d="M15 18l-6-6 6-6" />
            </svg>
            <span className="hidden sm:inline">Regresar al sitio oficial</span>
            <span className="sm:hidden">Sitio oficial</span>
          </Link>
        </div>
      </header>

      <section className="bg-gradient-to-br from-marino-950 via-marino-900 to-marino-800 text-white">
        <div className="mx-auto max-w-6xl px-4 pb-20 pt-8 sm:pt-10">
          <h1 className="text-3xl font-black sm:text-4xl">
            Tiendas <span className="text-[#f97316]">en línea</span>
          </h1>
          <p className="mt-1 text-sm text-[#fde047] sm:text-base">
            {d.tiendas.length > 0
              ? `${d.tiendas.length} ${d.tiendas.length === 1 ? "tienda" : "tiendas"} de Honduras en un solo lugar`
              : "Todas las tiendas de Honduras en un solo lugar"}
          </p>
        </div>
      </section>

      <main className="mx-auto -mt-14 max-w-6xl space-y-8 px-4 pb-16">
        <ListaTiendas directorio={d} inicial={f} productosIniciales={productos} />
        <div className="flex justify-center pt-2">
          <Link href="/" className="rounded-xl bg-marino-900 px-5 py-3 text-sm font-bold text-white hover:bg-marino-800">
            ← Regresar al sitio oficial
          </Link>
        </div>
      </main>

      <footer className="bg-marino-950 py-6 text-center text-xs text-gray-400">
        <p className="font-bold text-gray-200">{ajustes.nombre_negocio}</p>
        <p className="mt-1">
          ¿Tienes un negocio? <Link href="/#planes" className="text-white underline">Pon tu tienda aquí</Link>
        </p>
      </footer>
    </div>
  );
}
