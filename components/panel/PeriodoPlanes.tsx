"use client";

import { useState } from "react";

/**
 * Selector "Mensual | Anual" de la página principal (3.3). Las tarjetas de los planes se dibujan en el servidor
 * con los dos precios; este marco solo dice cuál se ve (data-ver) y la ventana "Contratar" lo lee al abrir.
 */
export default function PeriodoPlanes({ descuento, children }: { descuento: number; children: React.ReactNode }) {
  const [ver, setVer] = useState<"mensual" | "anual">("mensual");
  const opcion = (v: "mensual" | "anual", texto: React.ReactNode) => (
    <button
      type="button"
      onClick={() => setVer(v)}
      aria-pressed={ver === v}
      className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition ${ver === v ? "bg-white text-marino-900 shadow" : "text-gray-200 hover:text-white"}`}
    >
      {texto}
    </button>
  );
  return (
    <div className="group" data-ver={ver}>
      {descuento > 0 && (
        <div className="mb-5 flex flex-col items-center gap-2 sm:flex-row sm:justify-center">
          <div className="inline-flex rounded-full bg-white/10 p-1 ring-1 ring-white/20" role="group" aria-label="Forma de pago">
            {opcion("mensual", "Mensual")}
            {opcion(
              "anual",
              <>
                Anual <span className="ml-1 rounded-full bg-green-500 px-1.5 py-0.5 text-xs text-white">-{descuento} %</span>
              </>,
            )}
          </div>
          <p className="text-center text-xs text-gray-300">Paga el año completo y ahorra {descuento} % en tu plan, cada año que renueves anual.</p>
        </div>
      )}
      {children}
    </div>
  );
}
