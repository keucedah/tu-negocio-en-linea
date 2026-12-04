"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { OpcionesMunicipios } from "@/components/ubicacion/CamposUbicacion";
import type { Ubicaciones } from "@/lib/panel/types";

/** País, departamento y municipio para ver sus aldeas. */
export default function ElegirMunicipioAldeas({ ubicaciones, municipioId }: { ubicaciones: Ubicaciones; municipioId: number | null }) {
  const router = useRouter();
  const actual = ubicaciones.municipios.find((m) => m.id === municipioId);
  const deptoActual = ubicaciones.departamentos.find((d) => d.id === actual?.departamento_id);
  const [pais, setPais] = useState(deptoActual?.pais ?? "HN");
  const [depto, setDepto] = useState(deptoActual?.id ?? 0);
  const paises = ubicaciones.paises ?? [];
  const deptos = ubicaciones.departamentos.filter((d) => (d.pais ?? "HN") === pais);
  const munis = ubicaciones.municipios.filter((m) => m.departamento_id === depto);
  return (
    <div className="grid gap-2 sm:grid-cols-3">
      <select value={pais} onChange={(e) => { setPais(e.target.value); setDepto(0); }} className="campo" aria-label="País">
        {paises.map((p) => (
          <option key={p.codigo} value={p.codigo}>{p.nombre}</option>
        ))}
      </select>
      <select value={depto} onChange={(e) => setDepto(Number(e.target.value))} className="campo" aria-label="Departamento">
        <option value={0}>Elige…</option>
        {deptos.map((d) => (
          <option key={d.id} value={d.id}>{d.nombre}</option>
        ))}
      </select>
      <select
        value={actual && actual.departamento_id === depto ? actual.id : ""}
        onChange={(e) => e.target.value && router.push(`/admin/aldeas?vista=municipio&municipio=${e.target.value}`)}
        disabled={!depto}
        className="campo"
        aria-label="Municipio"
      >
        <option value="">Elige el municipio…</option>
        <OpcionesMunicipios municipios={munis} />
      </select>
    </div>
  );
}
