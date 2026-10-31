/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import Marca from "@/components/Marca";
import FiltrosLista from "@/components/directorio/FiltrosLista";
import { obtenerAjustes } from "@/lib/panel/datos";
import {
  buscarProductos, emojiTipo, filtrarTiendas, leerFiltrosLista, obtenerDirectorio, tiendasDelLugar,
  type Directorio, type FiltrosLista as Filtros, type TiendaLista,
} from "@/lib/directorio";
import { enlaceLista } from "@/lib/enlaceLista";
import { lempiras } from "@/lib/negocio";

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
  const f = leerFiltrosLista(await searchParams);
  const [ajustes, d] = await Promise.all([obtenerAjustes(), obtenerDirectorio()]);
  const delLugar = tiendasDelLugar(d, f);
  const tiendas = filtrarTiendas(d, f);
  // Productos: en las tiendas del lugar y del tipo elegidos (el texto busca el producto, no la tienda)
  const productos = f.q ? await buscarProductos(f.q, filtrarTiendas(d, { ...f, q: "" })) : [];
  const lugar = nombreLugar(d, f);
  const tipoElegido = f.tipo != null ? d.tipos.find((t) => t.id === f.tipo) : undefined;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Encabezado de la plataforma, como la barra de arriba de la App */}
      <header className="sticky top-0 z-30 border-b border-marino-800 bg-marino-900/95 text-white backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/" className="min-w-0">
            <Marca nombre={ajustes.nombre_negocio} eslogan="Todo lo que buscas, en tu municipio" claro />
          </Link>
          <Link
            href="/"
            className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10"
          >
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
          <p className="mt-1 text-sm text-[#fde047] sm:text-base">Todas las tiendas de Honduras en un solo lugar</p>
        </div>
      </section>

      <main className="mx-auto -mt-14 max-w-6xl space-y-8 px-4 pb-16">
        <FiltrosLista key={f.q} filtros={f} departamentos={d.departamentos} municipios={d.municipios} />

        {/* Categorías: los tipos de negocio con cuántas tiendas hay en el lugar elegido */}
        {d.tipos.length > 0 && (
          <section>
            <Titulo>Categorías</Titulo>
            <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
              <TarjetaTipo
                href={enlaceLista({ ...f, tipo: null })}
                emoji="🏬"
                nombre="Todas"
                cuantas={delLugar.length}
                color="#0b1d45"
                elegida={f.tipo == null}
              />
              {d.tipos.map((t) => {
                const cuantas = delLugar.filter((x) => (t.id === 0 ? x.tipoId == null : x.tipoId === t.id)).length;
                // Como en la App: solo los tipos que tienen tiendas en el lugar elegido
                if (cuantas === 0 && f.tipo !== t.id) return null;
                return (
                  <TarjetaTipo
                    key={t.id}
                    href={enlaceLista({ ...f, tipo: f.tipo === t.id ? null : t.id })}
                    emoji={t.id === 0 ? "🏪" : emojiTipo(t.nombre)}
                    nombre={t.nombre}
                    cuantas={cuantas}
                    color={t.color}
                    elegida={f.tipo === t.id}
                  />
                );
              })}
            </div>
          </section>
        )}

        {/* Productos encontrados, los más baratos primero (como "Por producto" en la App) */}
        {f.q && (
          <section>
            <Titulo>
              {productos.length > 0
                ? `Productos con “${f.q}” en ${lugar}`
                : `No encontramos productos con “${f.q}” en ${lugar}`}
            </Titulo>
            {productos.length > 0 ? (
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {productos.map((p) => (
                  <li key={p.id}>
                    <Link
                      href={`/${p.tienda.slug}/producto/${p.id}`}
                      className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      {p.imagen ? (
                        <img src={p.imagen} alt="" loading="lazy" className="aspect-square w-full bg-gray-100 object-cover" />
                      ) : (
                        <div className="flex aspect-square w-full items-center justify-center bg-gray-100 text-4xl" aria-hidden>
                          {emojiTipo(p.tienda.tipo)}
                        </div>
                      )}
                      <div className="flex flex-1 flex-col p-3">
                        <p className="line-clamp-2 text-sm font-semibold text-gray-900">{p.nombre}</p>
                        <p className="mt-1 text-lg font-black text-marino-900">{p.precio != null ? lempiras(p.precio) : "Consultar precio"}</p>
                        <p className="mt-auto flex items-center gap-1.5 pt-2 text-xs text-gray-600">
                          <LogoTienda t={p.tienda} tamano="h-5 w-5 text-[10px]" />
                          <span className="line-clamp-1">{p.tienda.nombre}</span>
                        </p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-gray-600">Prueba con otra palabra, con otro municipio o con todo Honduras.</p>
            )}
            {productos.length >= 60 && (
              <p className="mt-3 text-xs text-gray-500">Se muestran los primeros 60. Escribe algo más exacto o elige tu municipio para ver otros.</p>
            )}
          </section>
        )}

        {/* Tiendas en tarjetitas, como en la App */}
        <section>
          <Titulo>
            {tipoElegido ? `${tipoElegido.nombre} en ${lugar}` : `Tiendas en ${lugar}`}
            <span className="ml-2 text-sm font-medium text-gray-500">
              {tiendas.length} {tiendas.length === 1 ? "tienda" : "tiendas"}
            </span>
          </Titulo>
          {tiendas.length > 0 ? (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {tiendas.map((t) => (
                <li key={t.id}>
                  <TarjetaTienda t={t} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl bg-white p-6 text-center text-sm text-gray-600 ring-1 ring-gray-100">
              {d.tiendas.length === 0 ? (
                "Pronto verás aquí las tiendas de la plataforma."
              ) : (
                <>
                  No hay tiendas con esos filtros.{" "}
                  <Link href="/tiendas" className="font-semibold text-marino-800 underline">Ver todo Honduras</Link>
                </>
              )}
            </div>
          )}
        </section>

        <div className="flex justify-center pt-2">
          <Link href="/" className="rounded-xl bg-marino-900 px-5 py-3 text-sm font-bold text-white hover:bg-marino-800">
            ← Regresar al sitio oficial
          </Link>
        </div>
      </main>

      <footer className="bg-marino-950 py-6 text-center text-xs text-gray-400">
        <p className="font-bold text-gray-200">{ajustes.nombre_negocio}</p>
        <p className="mt-1">¿Tienes un negocio? <Link href="/#planes" className="text-white underline">Pon tu tienda aquí</Link></p>
      </footer>
    </div>
  );
}

function nombreLugar(d: Directorio, f: Filtros): string {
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

function Titulo({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-lg font-black text-marino-900">{children}</h2>;
}

/** Cuadrito de un tipo de tienda con su dibujito y cuántas tiendas hay (igual que en la App). */
function TarjetaTipo({ href, emoji, nombre, cuantas, color, elegida }: {
  href: string; emoji: string; nombre: string; cuantas: number; color: string; elegida: boolean;
}) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={elegida ? "true" : undefined}
      className={`flex flex-col items-center rounded-2xl border bg-white px-1.5 py-3 text-center transition hover:shadow-md ${
        elegida ? "border-[#f97316] ring-2 ring-[#f97316]" : "border-gray-200"
      }`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full text-2xl" style={{ backgroundColor: color + "26" }} aria-hidden>
        {emoji}
      </span>
      <span className="mt-1.5 line-clamp-2 min-h-[2.5em] text-xs font-semibold leading-tight text-gray-900 sm:text-sm">{nombre}</span>
      <span className="text-[11px] text-gray-500">{cuantas === 1 ? "1 tienda" : `${cuantas} tiendas`}</span>
    </Link>
  );
}

function LogoTienda({ t, tamano = "h-10 w-10 text-base" }: { t: TiendaLista; tamano?: string }) {
  return t.logoUrl ? (
    <img src={t.logoUrl} alt="" loading="lazy" className={`${tamano} shrink-0 rounded-full bg-white object-contain`} />
  ) : (
    <span
      className={`${tamano} flex shrink-0 items-center justify-center rounded-full font-black text-white`}
      style={{ backgroundColor: t.colorPrincipal }}
      aria-hidden
    >
      {t.nombre.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Tarjeta de una tienda: franja con sus colores y su logo, nombre, tipo, lugar y productos. */
function TarjetaTienda({ t }: { t: TiendaLista }) {
  return (
    <Link
      href={`/${t.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 transition hover:-translate-y-0.5 hover:shadow-md"
    >
      <div
        className="flex h-14 items-center pl-3"
        style={{ backgroundImage: `linear-gradient(90deg, ${t.colorEncabezado}, ${t.colorPrincipal})` }}
      >
        <span className="rounded-full bg-white p-0.5 shadow">
          <LogoTienda t={t} />
        </span>
      </div>
      <div className="flex flex-1 flex-col p-3">
        <p className="line-clamp-2 min-h-[2.5em] font-bold leading-tight text-gray-900">{t.nombre}</p>
        <p className="mt-1 line-clamp-1 text-xs text-gray-600">{t.tipo}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-500">
          <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 shrink-0" fill="currentColor" aria-hidden>
            <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" />
          </svg>
          <span className="line-clamp-1">{t.lugar || "Honduras"}</span>
        </p>
        <p className="mt-auto pt-2 text-sm font-bold" style={{ color: oscuro(t.colorPrincipal) ? t.colorPrincipal : "#0b1d45" }}>
          {t.productos.toLocaleString("es-HN")} productos <span className="inline-block transition group-hover:translate-x-0.5">›</span>
        </p>
      </div>
    </Link>
  );
}

/** true si el color se lee bien sobre blanco. */
function oscuro(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  if (!/^#[0-9a-f]{6}$/i.test(hex) || Number.isNaN(n)) return false;
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 170;
}
