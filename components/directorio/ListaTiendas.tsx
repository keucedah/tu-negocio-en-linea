"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  coincideTexto, emojiTipo, enlaceLista, esDelTipo, nombreLugar, textoBusqueda, tiendasDelLugar,
  type Directorio, type FiltrosLista, type ProductoEncontrado, type TiendaLista,
} from "@/lib/directorioComun";
import { lempiras } from "@/lib/negocio";

const ESPERA_MS = 300;
const MAXIMO = 60;

/**
 * Toda la lista de /tiendas, como en la App: buscador, departamento y municipio, categorías y tiendas.
 * Las tiendas se filtran al momento en el navegador (mientras se escribe o al elegir un lugar);
 * los productos se buscan en el servidor un momento después de dejar de escribir.
 */
export default function ListaTiendas({
  directorio: d,
  inicial,
  productosIniciales,
}: {
  directorio: Directorio;
  inicial: FiltrosLista;
  productosIniciales: ProductoEncontrado[];
}) {
  const [f, setF] = useState<FiltrosLista>(inicial);
  const [productos, setProductos] = useState(productosIniciales);
  const [buscando, setBuscando] = useState(false);
  const ultimaBusqueda = useRef(enlaceLista({ ...inicial, q: textoBusqueda(inicial.q) }, "/api/tiendas"));

  const porId = useMemo(() => new Map(d.tiendas.map((t) => [t.id, t])), [d.tiendas]);
  const delLugar = useMemo(() => tiendasDelLugar(d, f), [d, f]);
  const tiendas = useMemo(() => delLugar.filter((t) => esDelTipo(t, f.tipo) && coincideTexto(t, f.q)), [delLugar, f.tipo, f.q]);
  const municipios = d.municipios.filter((m) => f.departamento == null || m.departamentoId === f.departamento);
  const lugar = nombreLugar(d, f);
  const tipoElegido = f.tipo != null ? d.tipos.find((t) => t.id === f.tipo) : undefined;
  const texto = textoBusqueda(f.q);

  // La dirección del navegador sigue los filtros (para compartir o volver atrás), sin recargar la página
  useEffect(() => {
    const url = enlaceLista(f);
    if (url !== location.pathname + location.search) history.replaceState(history.state, "", url);
  }, [f]);

  // Productos: se piden al servidor 300 ms después de la última tecla
  useEffect(() => {
    if (texto.length < 2) {
      setProductos([]);
      setBuscando(false);
      ultimaBusqueda.current = "";
      return;
    }
    const url = enlaceLista({ ...f, q: texto }, "/api/tiendas");
    if (url === ultimaBusqueda.current) return;
    setBuscando(true);
    const control = new AbortController();
    const espera = setTimeout(async () => {
      try {
        const r = await fetch(url, { signal: control.signal });
        const j = (await r.json()) as { productos?: ProductoEncontrado[] };
        ultimaBusqueda.current = url;
        setProductos(j.productos ?? []);
      } catch {
        // Cancelada porque siguió escribiendo, o sin internet: se queda lo anterior
      } finally {
        if (!control.signal.aborted) setBuscando(false);
      }
    }, ESPERA_MS);
    return () => {
      clearTimeout(espera);
      control.abort();
    };
  }, [texto, f]);

  const cambiar = (cambio: Partial<FiltrosLista>) => setF((x) => ({ ...x, ...cambio }));
  const conProductos = productos.filter((p) => porId.has(p.tiendaId));

  return (
    <div className="space-y-8">
      {/* Buscador y lugar */}
      <div className="space-y-3">
        <div
          role="search"
          className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white p-1.5 pl-4 shadow-sm focus-within:border-marino-800"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-marino-900" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            type="text"
            inputMode="search"
            value={f.q}
            onChange={(e) => cambiar({ q: e.target.value.slice(0, 60) })}
            placeholder="¿Qué buscas? Arroz, cemento, pastillas…"
            aria-label="Buscar productos o tiendas"
            enterKeyHint="search"
            className="min-w-0 flex-1 bg-transparent py-2.5 text-base outline-none placeholder:text-gray-500"
          />
          {f.q && (
            <button
              type="button"
              onClick={() => cambiar({ q: "" })}
              className="rounded-xl px-3 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-100"
              aria-label="Borrar búsqueda"
            >
              ✕
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 rounded-2xl border border-gray-200 bg-white p-2">
          <select
            aria-label="Departamento"
            value={f.departamento ?? ""}
            onChange={(e) => cambiar({ departamento: e.target.value ? Number(e.target.value) : null, municipio: null })}
            className="w-full min-w-0 truncate rounded-xl border-0 bg-gray-100 px-3 py-2.5 text-sm font-medium text-gray-900"
          >
            <option value="">Todo Honduras</option>
            {d.departamentos.map((x) => (
              <option key={x.id} value={x.id}>{x.nombre}</option>
            ))}
          </select>
          <select
            aria-label="Municipio"
            value={f.municipio ?? ""}
            onChange={(e) => {
              const id = e.target.value ? Number(e.target.value) : null;
              const depto = id != null ? d.municipios.find((m) => m.id === id)?.departamentoId ?? f.departamento : f.departamento;
              cambiar({ municipio: id, departamento: depto });
            }}
            className="w-full min-w-0 truncate rounded-xl border-0 bg-gray-100 px-3 py-2.5 text-sm font-medium text-gray-900"
          >
            <option value="">Todos los municipios</option>
            {municipios.map((m) => (
              <option key={m.id} value={m.id}>{m.nombre}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Categorías: los tipos de negocio con cuántas tiendas hay en el lugar elegido */}
      {d.tipos.length > 0 && (
        <section>
          <Titulo>Categorías</Titulo>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            <TarjetaTipo emoji="🏬" nombre="Todas" cuantas={delLugar.length} color="#0b1d45" elegida={f.tipo == null} onClick={() => cambiar({ tipo: null })} />
            {d.tipos.map((t) => {
              const cuantas = delLugar.filter((x) => esDelTipo(x, t.id)).length;
              // Como en la App: solo los tipos que tienen tiendas en el lugar elegido
              if (cuantas === 0 && f.tipo !== t.id) return null;
              return (
                <TarjetaTipo
                  key={t.id}
                  emoji={t.id === 0 ? "🏪" : emojiTipo(t.nombre)}
                  nombre={t.nombre}
                  cuantas={cuantas}
                  color={t.color}
                  elegida={f.tipo === t.id}
                  onClick={() => cambiar({ tipo: f.tipo === t.id ? null : t.id })}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Productos encontrados, los más baratos primero (como "Por producto" en la App) */}
      {texto.length >= 2 && (
        <section aria-busy={buscando}>
          <Titulo>
            {conProductos.length > 0
              ? `Productos con “${f.q.trim()}” en ${lugar}`
              : buscando
                ? `Buscando “${f.q.trim()}”…`
                : `No encontramos productos con “${f.q.trim()}” en ${lugar}`}
          </Titulo>
          {conProductos.length > 0 ? (
            <ul className={`grid grid-cols-2 gap-3 transition-opacity sm:grid-cols-3 lg:grid-cols-5 ${buscando ? "opacity-60" : ""}`}>
              {conProductos.map((p) => {
                const t = porId.get(p.tiendaId)!;
                return (
                  <li key={p.id}>
                    <Link
                      href={`/${t.slug}/producto/${p.id}`}
                      className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      {p.imagen ? (
                        <img src={p.imagen} alt="" loading="lazy" className="aspect-square w-full bg-gray-100 object-cover" />
                      ) : (
                        <div className="flex aspect-square w-full items-center justify-center bg-gray-100 text-4xl" aria-hidden>
                          {emojiTipo(t.tipo)}
                        </div>
                      )}
                      <div className="flex flex-1 flex-col p-3">
                        <p className="line-clamp-2 text-sm font-semibold text-gray-900">{p.nombre}</p>
                        <p className="mt-1 text-lg font-black text-marino-900">{p.precio != null ? lempiras(p.precio) : "Consultar precio"}</p>
                        <p className="mt-auto flex items-center gap-1.5 pt-2 text-xs text-gray-600">
                          <LogoTienda t={t} tamano="h-5 w-5 text-[10px]" />
                          <span className="line-clamp-1">{t.nombre}</span>
                        </p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          ) : (
            !buscando && <p className="text-sm text-gray-600">Prueba con otra palabra, con otro municipio o con todo Honduras.</p>
          )}
          {conProductos.length >= MAXIMO && (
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
                {f.q.trim() ? `Ninguna tienda se llama “${f.q.trim()}” con esos filtros. ` : "No hay tiendas con esos filtros. "}
                <button
                  type="button"
                  onClick={() => setF({ q: "", departamento: null, municipio: null, tipo: null })}
                  className="font-semibold text-marino-800 underline"
                >
                  Ver todas las tiendas
                </button>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

function Titulo({ children }: { children: React.ReactNode }) {
  return <h2 className="mb-3 text-lg font-black text-marino-900">{children}</h2>;
}

/** Cuadrito de un tipo de tienda con su dibujito y cuántas tiendas hay (igual que en la App). */
function TarjetaTipo({ emoji, nombre, cuantas, color, elegida, onClick }: {
  emoji: string; nombre: string; cuantas: number; color: string; elegida: boolean; onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={elegida}
      className={`flex flex-col items-center rounded-2xl border bg-white px-1.5 py-3 text-center transition hover:shadow-md ${
        elegida ? "border-[#f97316] ring-2 ring-[#f97316]" : "border-gray-200"
      }`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full text-2xl" style={{ backgroundColor: color + "26" }} aria-hidden>
        {emoji}
      </span>
      <span className="mt-1.5 line-clamp-2 min-h-[2.5em] text-xs font-semibold leading-tight text-gray-900 sm:text-sm">{nombre}</span>
      <span className="text-[11px] text-gray-500">{cuantas === 1 ? "1 tienda" : `${cuantas} tiendas`}</span>
    </button>
  );
}

function LogoTienda({ t, tamano = "h-10 w-10 text-base" }: { t: TiendaLista; tamano?: string }) {
  return t.logoUrl ? (
    <img src={t.logoUrl} alt="" loading="lazy" className={`${tamano} shrink-0 rounded-full bg-white object-contain`} />
  ) : (
    <span className={`${tamano} flex shrink-0 items-center justify-center rounded-full font-black text-white`} style={{ backgroundColor: t.colorPrincipal }} aria-hidden>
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
      <div className="flex h-14 items-center pl-3" style={{ backgroundImage: `linear-gradient(90deg, ${t.colorEncabezado}, ${t.colorPrincipal})` }}>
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
        <p className="mt-auto pt-2 text-sm font-bold" style={{ color: legible(t.colorPrincipal) ? t.colorPrincipal : "#0b1d45" }}>
          {t.productos == null ? "Ver tienda" : `${t.productos.toLocaleString("es-HN")} ${t.productos === 1 ? "producto" : "productos"}`}{" "}
          <span className="inline-block transition group-hover:translate-x-0.5">›</span>
        </p>
      </div>
    </Link>
  );
}

/** true si el color se lee bien sobre blanco. */
function legible(hex: string): boolean {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return false;
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255) < 170;
}
