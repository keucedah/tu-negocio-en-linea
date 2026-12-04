"use client";

import { useState } from "react";
import BotonAccion from "./BotonAccion";
import Formulario from "./Formulario";
import { eliminarAldea, marcarAldeaRevisada, renombrarAldea, unirAldeaForm } from "@/app/admin/acciones-aldeas";

export type AldeaFila = { id: number; nombre: string; origen: string; usos: number; revisada: boolean; lugar?: string };

const ORIGEN: Record<string, string> = { lista: "de la lista", usuario: "la escribió alguien", admin: "la agregaste tú" };

/** Una aldea con sus acciones: correcta, corregir, unir con otra o eliminar. */
export default function FilaAldea({ aldea, parecidas }: { aldea: AldeaFila; parecidas: { id: number; nombre: string }[] }) {
  const [modo, setModo] = useState<"" | "corregir" | "unir">("");
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-semibold">
            {aldea.nombre}{" "}
            {!aldea.revisada && aldea.origen === "usuario" && <span className="rounded bg-amber-100 px-1.5 text-xs font-medium text-amber-800">por revisar</span>}
          </p>
          <p className="text-xs text-gray-500">
            {[aldea.lugar, ORIGEN[aldea.origen] ?? aldea.origen, `${aldea.usos} ${aldea.usos === 1 ? "registro" : "registros"}`].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="flex flex-wrap items-center gap-3 text-sm">
          {!aldea.revisada && (
            <BotonAccion accion={marcarAldeaRevisada.bind(null, aldea.id)} className="font-medium text-green-700 hover:underline">
              ✓ Correcta
            </BotonAccion>
          )}
          <button type="button" onClick={() => setModo(modo === "corregir" ? "" : "corregir")} className="font-medium text-marino-700 hover:underline">
            Corregir
          </button>
          {parecidas.length > 0 && (
            <button type="button" onClick={() => setModo(modo === "unir" ? "" : "unir")} className="font-medium text-marino-700 hover:underline">
              Unir con…
            </button>
          )}
          <BotonAccion accion={eliminarAldea.bind(null, aldea.id)} confirmacion={`¿Quitar “${aldea.nombre}” de la lista? Lo que ya está escrito en clientes y compradores no cambia.`}>
            Eliminar
          </BotonAccion>
        </span>
      </div>
      {modo === "corregir" && (
        <Formulario accion={renombrarAldea} boton="Guardar" className="mt-2 flex flex-wrap items-start gap-2" claseBoton="boton-primario py-1.5">
          <input type="hidden" name="id" value={aldea.id} />
          <input name="nombre" defaultValue={aldea.nombre} maxLength={80} className="campo flex-1 py-1.5" aria-label="Nombre correcto" autoFocus />
        </Formulario>
      )}
      {modo === "unir" && (
        <Formulario accion={unirAldeaForm} boton="Unir" className="mt-2 flex flex-wrap items-start gap-2" claseBoton="boton-primario py-1.5">
          <input type="hidden" name="de" value={aldea.id} />
          <select name="a" className="campo flex-1 py-1.5" aria-label="Unir con" defaultValue={parecidas[0]?.id}>
            {parecidas.map((p) => (
              <option key={p.id} value={p.id}>
                Es la misma que “{p.nombre}”
              </option>
            ))}
          </select>
        </Formulario>
      )}
    </li>
  );
}
