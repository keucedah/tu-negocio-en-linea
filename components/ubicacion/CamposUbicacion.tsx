"use client";

import { useState } from "react";
import CampoAldea from "./CampoAldea";
import { departamentosDe, paisPorTelefono } from "@/lib/ubicaciones/lista";
import type { Municipio, Ubicaciones } from "@/lib/panel/types";

export type ValoresUbicacion = { departamento_id?: string; municipio_id?: string; region?: string; ciudad?: string; aldea?: string };

/**
 * Departamento (o provincia), municipio (o distrito, o cantón) y aldea (3.6).
 * En los países con lista se eligen de la lista; en los demás se escriben.
 * Manda: departamento_id, municipio_id, region, ciudad y aldea.
 */
export default function CamposUbicacion({ ubicaciones, codigoTel, inicial = {} }: {
  ubicaciones: Ubicaciones;
  /** Código de teléfono del país elegido (504, 502…). */
  codigoTel: string;
  inicial?: ValoresUbicacion;
}) {
  const pais = paisPorTelefono(ubicaciones, codigoTel);
  const [depto, setDepto] = useState(inicial.departamento_id ?? "");
  const [muni, setMuni] = useState(inicial.municipio_id ?? "");
  const [aldea, setAldea] = useState(inicial.aldea ?? "");
  const deptos = pais ? departamentosDe(ubicaciones, pais.codigo) : [];
  const deptoValido = deptos.some((d) => String(d.id) === depto) ? depto : "";
  const municipios = ubicaciones.municipios.filter((m) => String(m.departamento_id) === deptoValido);
  const muniValido = municipios.some((m) => String(m.id) === muni) ? muni : "";
  // Países sin lista de municipios (Estados Unidos): el estado se elige y la ciudad se escribe
  const ciudadEscrita = !!pais && !ubicaciones.municipios.some((m) => deptos.some((d) => d.id === m.departamento_id));

  return (
    <>
      {pais ? (
        <div className="grid grid-cols-2 items-end gap-2">
          <label className="block">
            <span className="etiqueta">{pais.etiqueta_region}</span>
            <select
              name="departamento_id"
              required
              value={deptoValido}
              onChange={(e) => {
                setDepto(e.target.value);
                setMuni("");
              }}
              className="campo"
            >
              <option value="">Elige…</option>
              {deptos.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre}
                </option>
              ))}
            </select>
          </label>
          {ciudadEscrita ? (
            <label className="block">
              <span className="etiqueta">{pais.etiqueta_ciudad}</span>
              <input name="ciudad" defaultValue={inicial.ciudad} required maxLength={60} autoComplete="address-level2" className="campo" />
            </label>
          ) : (
          <label className="block">
            <span className="etiqueta">{pais.etiqueta_ciudad}</span>
            <select name="municipio_id" required value={muniValido} onChange={(e) => setMuni(e.target.value)} disabled={!deptoValido} className="campo">
              <option value="">{deptoValido ? "Elige…" : `Primero el ${pais.etiqueta_region.toLowerCase()}`}</option>
              <OpcionesMunicipios municipios={municipios} />
            </select>
          </label>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 items-end gap-2">
          <label className="block">
            <span className="etiqueta">Departamento o provincia</span>
            <input name="region" defaultValue={inicial.region} required maxLength={60} autoComplete="address-level1" className="campo" />
          </label>
          <label className="block">
            <span className="etiqueta">Municipio o ciudad</span>
            <input name="ciudad" defaultValue={inicial.ciudad} required maxLength={60} autoComplete="address-level2" className="campo" />
          </label>
        </div>
      )}
      <label className="block">
        <span className="etiqueta">
          {ciudadEscrita ? "Barrio o zona" : "Aldea, colonia o barrio"} <span className="font-normal text-gray-400">(opcional)</span>
        </span>
        <CampoAldea municipioId={pais && muniValido ? Number(muniValido) : null} valor={aldea} onCambio={setAldea} />
      </label>
    </>
  );
}

/** Opciones del municipio; en El Salvador los distritos van agrupados por su municipio. */
export function OpcionesMunicipios({ municipios }: { municipios: Municipio[] }) {
  const conGrupo = municipios.some((m) => m.grupo);
  if (!conGrupo) {
    return (
      <>
        {municipios.map((m) => (
          <option key={m.id} value={m.id}>
            {m.nombre}
          </option>
        ))}
      </>
    );
  }
  const grupos = [...new Set(municipios.map((m) => m.grupo ?? "Otros"))].sort((a, b) => a.localeCompare(b, "es"));
  return (
    <>
      {grupos.map((g) => (
        <optgroup key={g} label={g}>
          {municipios
            .filter((m) => (m.grupo ?? "Otros") === g)
            .map((m) => (
              <option key={m.id} value={m.id}>
                {m.nombre}
              </option>
            ))}
        </optgroup>
      ))}
    </>
  );
}
