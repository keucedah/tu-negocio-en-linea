"use client";

import { useState } from "react";
import type { FiltroCompradores, TipoFiltro } from "@/lib/panel/compradores";

const OPCIONES: { valor: TipoFiltro; texto: string }[] = [
  { valor: "todos", texto: "Todos" },
  { valor: "anio", texto: "Año" },
  { valor: "mes", texto: "Mes" },
  { valor: "fecha", texto: "Fecha específica" },
  { valor: "rango", texto: "Rango de fechas" },
];

/** Filtro por fecha de registro y botón "Cargar compradores" (va por la dirección: ?cargar=1&tipo=…). */
export default function FiltroCompradores({ inicial, anioActual }: { inicial: FiltroCompradores; anioActual: number }) {
  const [tipo, setTipo] = useState<TipoFiltro>(inicial.tipo);
  const anios = Array.from({ length: anioActual - 2023 }, (_, i) => String(anioActual - i));

  return (
    <form method="get" className="tarjeta flex flex-wrap items-end gap-3 print:hidden">
      <input type="hidden" name="cargar" value="1" />
      <label className="flex flex-col text-sm font-semibold">
        Fecha de registro
        <select name="tipo" value={tipo} onChange={(e) => setTipo(e.target.value as TipoFiltro)} className="campo mt-1">
          {OPCIONES.map((o) => (
            <option key={o.valor} value={o.valor}>{o.texto}</option>
          ))}
        </select>
      </label>

      {tipo === "anio" && (
        <label className="flex flex-col text-sm font-semibold">
          Año
          <select name="anio" defaultValue={inicial.anio ?? String(anioActual)} className="campo mt-1">
            {anios.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </label>
      )}
      {tipo === "mes" && (
        <label className="flex flex-col text-sm font-semibold">
          Mes
          <input type="month" name="mes" required defaultValue={inicial.mes} className="campo mt-1" />
        </label>
      )}
      {tipo === "fecha" && (
        <label className="flex flex-col text-sm font-semibold">
          Fecha
          <input type="date" name="fecha" required defaultValue={inicial.fecha} className="campo mt-1" />
        </label>
      )}
      {tipo === "rango" && (
        <>
          <label className="flex flex-col text-sm font-semibold">
            Desde
            <input type="date" name="desde" defaultValue={inicial.desde} className="campo mt-1" />
          </label>
          <label className="flex flex-col text-sm font-semibold">
            Hasta
            <input type="date" name="hasta" defaultValue={inicial.hasta} className="campo mt-1" />
          </label>
        </>
      )}

      <button className="boton-primario">Cargar compradores</button>
    </form>
  );
}
