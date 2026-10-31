"use client";

import { useEffect, useRef, useState } from "react";

// Cierra la sesión del panel si nadie lo usa.
// A los 30 minutos sin clics, teclas, scroll ni toques sale un aviso con cuenta regresiva de 3 minutos.
// Si en ese tiempo no se toca "Continuar sesión", la sesión se cierra sola.
// Funciona con varias pestañas abiertas: lo que se hace en una cuenta para todas.
export const MINUTOS_SIN_USO = 30;
export const MINUTOS_AVISO = 3;

const ESPERA = MINUTOS_SIN_USO * 60_000;
const AVISO = MINUTOS_AVISO * 60_000;
const CLAVE = "panel-ultima-actividad";
const CLAVE_CIERRE = "panel-sesion-cerrada";
const EVENTOS = ["pointerdown", "keydown", "scroll", "wheel", "touchstart"] as const;

function leer(): number {
  try {
    return Number(localStorage.getItem(CLAVE)) || 0;
  } catch {
    return 0;
  }
}

function guardar(clave: string, valor: number) {
  try {
    localStorage.setItem(clave, String(valor));
  } catch {
    // Sin almacenamiento (ventana privada): cada pestaña cuenta su tiempo
  }
}

function reloj(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function CierreInactividad({ accion }: { accion: (fd: FormData) => Promise<void> }) {
  const formulario = useRef<HTMLFormElement>(null);
  const ultima = useRef(0);
  const avisando = useRef(false);
  const cerrando = useRef(false);
  const [restante, setRestante] = useState<number | null>(null);

  useEffect(() => {
    // Abrir o recargar una página del panel cuenta como uso
    ultima.current = Date.now();
    guardar(CLAVE, ultima.current);

    const cerrar = (avisarOtras: boolean) => {
      if (cerrando.current) return;
      cerrando.current = true;
      if (avisarOtras) guardar(CLAVE_CIERRE, Date.now());
      formulario.current?.requestSubmit();
    };

    const marcar = () => {
      if (avisando.current || cerrando.current) return; // con el aviso abierto solo cuentan sus botones
      const t = Date.now();
      ultima.current = t;
      if (t - leer() > 5_000) guardar(CLAVE, t); // no escribir en cada movimiento
    };

    const revisar = () => {
      if (cerrando.current) return;
      ultima.current = Math.max(ultima.current, leer());
      const sinUso = Date.now() - ultima.current;
      if (sinUso >= ESPERA + AVISO) {
        cerrar(true);
      } else if (sinUso >= ESPERA) {
        avisando.current = true;
        setRestante(ESPERA + AVISO - sinUso);
      } else if (avisando.current) {
        // "Continuar sesión" en otra pestaña
        avisando.current = false;
        setRestante(null);
      }
    };

    const enOtraPestana = (e: StorageEvent) => {
      if (e.key === CLAVE_CIERRE && e.newValue) cerrar(false);
      else if (e.key === CLAVE) revisar();
    };

    const visible = () => {
      if (document.visibilityState === "visible") revisar();
    };

    EVENTOS.forEach((n) => window.addEventListener(n, marcar, { passive: true, capture: true }));
    window.addEventListener("storage", enOtraPestana);
    document.addEventListener("visibilitychange", visible);
    const intervalo = window.setInterval(revisar, 1_000);
    return () => {
      EVENTOS.forEach((n) => window.removeEventListener(n, marcar, { capture: true }));
      window.removeEventListener("storage", enOtraPestana);
      document.removeEventListener("visibilitychange", visible);
      window.clearInterval(intervalo);
    };
  }, []);

  const continuar = () => {
    const t = Date.now();
    ultima.current = t;
    guardar(CLAVE, t);
    avisando.current = false;
    setRestante(null);
  };

  const cerrarAhora = () => {
    if (cerrando.current) return;
    cerrando.current = true;
    guardar(CLAVE_CIERRE, Date.now());
    formulario.current?.requestSubmit();
  };

  return (
    <>
      <form ref={formulario} action={accion} className="hidden" />
      {restante !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4" role="alertdialog" aria-modal="true" aria-labelledby="aviso-inactividad">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
            <h2 id="aviso-inactividad" className="text-lg font-bold text-gray-900">Tiempo de espera agotado</h2>
            <p className="mt-2 text-sm text-gray-600">
              No has usado el panel en {MINUTOS_SIN_USO} minutos. Por seguridad, tu sesión se cerrará en:
            </p>
            <p className="mt-3 text-4xl font-bold tabular-nums text-gray-900" aria-live="polite">{reloj(restante)}</p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
              <button type="button" onClick={continuar} className="boton-primario flex-1" autoFocus>
                Continuar sesión
              </button>
              <button type="button" onClick={cerrarAhora} className="boton-secundario flex-1">
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
