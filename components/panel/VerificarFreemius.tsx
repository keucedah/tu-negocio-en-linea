"use client";

import { useState, useTransition } from "react";
import { verificarFreemius, type Revision } from "@/app/admin/acciones-freemius";

/** Botón "Verificar conexión con Freemius" (3.4.3). */
export default function VerificarFreemius() {
  const [pendiente, iniciar] = useTransition();
  const [lista, setLista] = useState<Revision[] | null>(null);
  return (
    <div className="tarjeta space-y-3 print:hidden">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-600">Revisa las claves, la API de Freemius, la tabla de pagos y el último aviso del webhook.</p>
        <button type="button" className="boton-secundario py-1.5 text-sm" disabled={pendiente} onClick={() => iniciar(async () => setLista(await verificarFreemius()))}>
          {pendiente ? "Verificando…" : "Verificar conexión"}
        </button>
      </div>
      {lista && (
        <ul className="space-y-1.5 text-sm">
          {lista.map((x) => (
            <li key={x.titulo} className="flex gap-2">
              <span className={x.ok === null ? "text-blue-600" : x.ok ? "text-green-700" : "text-red-600"}>{x.ok === null ? "ℹ" : x.ok ? "✔" : "✖"}</span>
              <span><b>{x.titulo}:</b> <span className="break-all text-gray-700">{x.detalle}</span></span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
