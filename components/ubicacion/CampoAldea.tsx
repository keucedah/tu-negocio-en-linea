"use client";

import { useEffect, useMemo, useState } from "react";
import { igual, sugerencias } from "@/lib/ubicaciones/parecido";

/**
 * Aldea, colonia o barrio con sugerencias de la lista del municipio (3.6). Si lo escrito se parece a
 * una aldea que ya está ("concexcion de maria"), se ofrece la correcta ("Concepción de María").
 * Si no está, se guarda como la escribió y se le sugerirá a los siguientes.
 */
export default function CampoAldea({ municipioId, valor, onCambio, nombre = "aldea" }: {
  municipioId: number | null;
  valor: string;
  onCambio: (v: string) => void;
  nombre?: string;
}) {
  const [aldeas, setAldeas] = useState<string[]>([]);
  const [abierto, setAbierto] = useState(false);

  useEffect(() => {
    setAldeas([]);
    if (!municipioId) return;
    let vivo = true;
    fetch(`/api/ubicaciones/aldeas?municipio=${municipioId}`)
      .then((r) => (r.ok ? r.json() : { aldeas: [] }))
      .then((d: { aldeas?: string[] }) => vivo && setAldeas(d.aldeas ?? []))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [municipioId]);

  const exacta = useMemo(() => igual(aldeas, valor, (x) => x), [aldeas, valor]);
  const lista = useMemo(() => (exacta === valor ? [] : sugerencias(aldeas, valor, (x) => x, 6)), [aldeas, valor, exacta]);

  return (
    <div className="relative">
      <input
        name={nombre}
        value={valor}
        maxLength={80}
        autoComplete="off"
        onChange={(e) => {
          onCambio(e.target.value);
          setAbierto(true);
        }}
        onFocus={() => setAbierto(true)}
        onBlur={() => setTimeout(() => setAbierto(false), 150)}
        className="campo"
      />
      {abierto && lista.length > 0 && (
        <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border bg-white py-1 text-sm shadow-lg">
          <li className="px-3 py-1 text-xs text-gray-500">{exacta ? "¿Es esta?" : "¿Quisiste decir…?"}</li>
          {lista.map((a) => (
            <li key={a}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onCambio(a);
                  setAbierto(false);
                }}
                className="block w-full px-3 py-1.5 text-left hover:bg-gray-100"
              >
                {a}
              </button>
            </li>
          ))}
        </ul>
      )}
      {municipioId && valor.trim() && !exacta && lista.length === 0 && aldeas.length > 0 && (
        <p className="mt-1 text-xs text-gray-500">No está en la lista: se agregará así como la escribiste.</p>
      )}
    </div>
  );
}
