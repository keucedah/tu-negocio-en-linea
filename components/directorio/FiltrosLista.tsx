"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { Lugar, MunicipioLista } from "@/lib/directorio";
import { enlaceLista, type FiltrosLista as Filtros } from "@/lib/enlaceLista";

/** Buscador y lugar (departamento y municipio), como arriba en la App. */
export default function FiltrosLista({
  filtros,
  departamentos,
  municipios,
}: {
  filtros: Filtros;
  departamentos: Lugar[];
  municipios: MunicipioLista[];
}) {
  const router = useRouter();
  const [cargando, iniciar] = useTransition();
  const [texto, setTexto] = useState(filtros.q);
  const ir = (f: Filtros) => iniciar(() => router.push(enlaceLista(f), { scroll: false }));
  const delDepto = municipios.filter((m) => filtros.departamento == null || m.departamentoId === filtros.departamento);

  return (
    <div className={`space-y-3 transition-opacity ${cargando ? "opacity-60" : ""}`}>
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          ir({ ...filtros, q: texto.trim().slice(0, 60) });
        }}
        className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white p-1.5 pl-4 shadow-sm focus-within:border-marino-800"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-marino-900" fill="none" stroke="currentColor" strokeWidth={2.2} aria-hidden>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={60}
          placeholder="¿Qué buscas? Arroz, cemento, pastillas…"
          aria-label="Buscar productos o tiendas"
          className="min-w-0 flex-1 bg-transparent py-2 text-base outline-none placeholder:text-gray-500"
        />
        <button type="submit" className="rounded-xl bg-[#f97316] px-4 py-2 text-sm font-bold text-white hover:bg-[#ea580c]">
          Buscar
        </button>
      </form>

      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-gray-200 bg-white p-2">
        <label className="min-w-0">
          <span className="sr-only">Departamento</span>
          <select
            value={filtros.departamento ?? ""}
            onChange={(e) => ir({ ...filtros, q: texto.trim(), departamento: e.target.value ? Number(e.target.value) : null, municipio: null })}
            className="w-full truncate rounded-xl border-0 bg-gray-100 px-3 py-2.5 text-sm font-medium text-gray-900"
          >
            <option value="">Todo Honduras</option>
            {departamentos.map((d) => (
              <option key={d.id} value={d.id}>{d.nombre}</option>
            ))}
          </select>
        </label>
        <label className="min-w-0">
          <span className="sr-only">Municipio</span>
          <select
            value={filtros.municipio ?? ""}
            onChange={(e) => {
              const id = e.target.value ? Number(e.target.value) : null;
              const depto = id != null ? municipios.find((m) => m.id === id)?.departamentoId ?? filtros.departamento : filtros.departamento;
              ir({ ...filtros, q: texto.trim(), municipio: id, departamento: depto });
            }}
            className="w-full truncate rounded-xl border-0 bg-gray-100 px-3 py-2.5 text-sm font-medium text-gray-900"
          >
            <option value="">Todos los municipios</option>
            {delDepto.map((m) => (
              <option key={m.id} value={m.id}>{m.nombre}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  );
}
