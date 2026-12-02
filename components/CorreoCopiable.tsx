"use client";

import { useEffect, useRef, useState } from "react";

/** ¿Es un aparato táctil (celular o tablet)? Ahí sí hay app de correo, así que se deja el mailto normal. */
function esTactil() {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    // Respaldo para navegadores sin permiso al portapapeles.
    const campo = document.createElement("textarea");
    campo.value = texto;
    campo.setAttribute("readonly", "");
    campo.style.position = "fixed";
    campo.style.opacity = "0";
    document.body.appendChild(campo);
    campo.select();
    const ok = document.execCommand("copy");
    campo.remove();
    return ok;
  }
}

/**
 * Enlace a un correo. En celular abre la app de correo (mailto).
 * En computadora, donde muchas veces no hay app de correo configurada y el mailto no hace nada,
 * copia el correo y muestra el aviso "Correo copiado".
 */
export default function CorreoCopiable({ correo, className }: { correo: string; className?: string }) {
  const [aviso, setAviso] = useState(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (temporizador.current) clearTimeout(temporizador.current);
  }, []);

  async function alHacerClic(e: React.MouseEvent<HTMLAnchorElement>) {
    if (esTactil()) return;
    e.preventDefault();
    if (await copiar(correo)) {
      setAviso(true);
      if (temporizador.current) clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => setAviso(false), 2200);
    } else {
      window.location.href = `mailto:${correo}`;
    }
  }

  return (
    <>
      <a href={`mailto:${correo}`} onClick={alHacerClic} title="Clic para copiar el correo" className={className}>
        {correo}
      </a>
      {aviso && (
        <span
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white shadow-lg"
        >
          Correo copiado
        </span>
      )}
    </>
  );
}
