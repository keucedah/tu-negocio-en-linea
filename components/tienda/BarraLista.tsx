"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBase } from "./BaseTienda";

/**
 * Franja de arriba en cada tienda: "Regresar a la lista de tiendas".
 * Sale cuando se entra por la plataforma (sitio.com/tienda). En el dominio propio de una tienda
 * (ana.com) y en su panel no sale: ahí la tienda se ve sola, como siempre.
 */
export default function BarraLista() {
  const base = useBase();
  const ruta = usePathname() ?? "";
  if (!base || /\/(admin|entrar)(\/|$)/.test(ruta.slice(base.length))) return null;
  return (
    <div className="bg-marino-950 text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-1.5 text-xs sm:text-sm">
        <Link href="/tiendas" className="flex items-center gap-1 font-semibold hover:underline">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden>
            <path d="M15 18l-6-6 6-6" />
          </svg>
          Regresar a la lista de tiendas
        </Link>
        <Link href="/" className="hidden text-white/70 hover:text-white hover:underline sm:inline">
          Tu Negocio en Línea HN
        </Link>
      </div>
    </div>
  );
}
