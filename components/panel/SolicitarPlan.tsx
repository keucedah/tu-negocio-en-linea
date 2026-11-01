"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { enviarSolicitud } from "@/app/acciones";
import { IcoWhatsApp } from "@/components/panel/Iconos";

export type PlanResumen = { id: number; nombre: string; precio_mensual: number; limite_productos: number };

type Props = {
  planes: PlanResumen[];
  rubros: string[];
  whatsapp: string;
  precioInstalacion: number;
  precioDominio: number;
  /** App Android propia con la marca de la tienda: pago único aparte (3.2). */
  precioApp: number;
  /** Plan marcado al abrir (el de la tarjeta donde se tocó el botón). */
  planInicial?: number;
  texto?: string;
  className?: string;
};

const PAGOS = ["Transferencia", "Depósito en agencia", "Efectivo"] as const;

const lps = (n: number) => "L " + n.toLocaleString("es-HN", { maximumFractionDigits: 2 });

/** Botón "Contratar" que abre una ventana con los datos del cliente y envía la solicitud por WhatsApp (2.9). */
export default function SolicitarPlan({ planes, rubros, whatsapp, precioInstalacion, precioDominio, precioApp, planInicial, texto = "Contratar", className }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [d, setD] = useState({
    nombre: "", negocio: "", rubro: "", direccion: "", celular: "",
    plan: planInicial ?? planes[0]?.id ?? 0, app: false, dominio: false, pago: "Transferencia", nota: "",
  });
  const cambiar = (c: Partial<typeof d>) => setD((v) => ({ ...v, ...c }));

  // Cerrar con Esc y no mover la página de atrás mientras está abierto
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierto(false);
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener("keydown", tecla); };
  }, [abierto]);

  const abrir = () => {
    cambiar({ plan: planInicial ?? d.plan });
    setError("");
    setEnviado(false);
    setAbierto(true);
  };

  const plan = planes.find((p) => p.id === d.plan);
  const mensual = (plan?.precio_mensual ?? 0) + (d.dominio ? precioDominio : 0);

  const mensaje = [
    "Hola, quiero contratar la tienda en línea para mi negocio.",
    "",
    `Nombre: ${d.nombre.trim()}`,
    `Negocio: ${d.negocio.trim()}${d.rubro ? ` (${d.rubro})` : ""}`,
    `Dirección: ${d.direccion.trim()}`,
    `Celular: ${d.celular.trim()}`,
    "",
    `Plan: ${plan?.nombre ?? ""} (${lps(plan?.precio_mensual ?? 0)}/mes)`,
    `Dominio propio: ${d.dominio ? `Sí (${lps(precioDominio)}/mes)` : "No"}`,
    `App Android con mi marca y logo: ${d.app ? `Sí, la quiero (${lps(precioApp)}, pago único)` : "No por ahora"}`,
    `Forma de pago: ${d.pago}`,
    ...(d.nota.trim() ? ["", `Comentario: ${d.nota.trim()}`] : []),
  ].join("\n");

  const enviar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.nombre.trim()) return setError("Escribe tu nombre.");
    if (!d.negocio.trim()) return setError("Escribe el nombre de tu negocio.");
    if (!d.direccion.trim()) return setError("Escribe la dirección o ciudad de tu negocio.");
    if (d.celular.replace(/\D/g, "").length < 8) return setError("Escribe un celular válido.");
    if (!plan) return setError("Elige un plan.");
    setError("");

    // WhatsApp se abre en el mismo toque (si se espera al servidor, el celular lo bloquea)
    if (whatsapp) window.open(`https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`, "_blank", "noopener,noreferrer");

    // También queda guardada en Admin › Solicitudes, por si no llega a enviar el WhatsApp
    const f = new FormData();
    f.set("nombre", d.nombre);
    f.set("negocio", d.negocio);
    f.set("celular", d.celular);
    f.set("mensaje", mensaje.split("\n").slice(3).filter((l) => l && !l.startsWith("Celular:")).join("\n"));
    enviarSolicitud(null, f).catch(() => {});
    setEnviado(true);
  };

  return (
    <>
      <button type="button" onClick={abrir} className={className ?? "boton-whatsapp w-full py-2.5"}>
        <IcoWhatsApp className="h-5 w-5" /> {texto}
      </button>

      {abierto && createPortal(
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          onMouseDown={(e) => e.target === e.currentTarget && setAbierto(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-contratar"
        >
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white text-left text-gray-900 shadow-2xl sm:rounded-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-5 py-3">
              <h2 id="titulo-contratar" className="text-lg font-black text-marino-900">Contratar mi tienda en línea</h2>
              <button type="button" onClick={() => setAbierto(false)} aria-label="Cerrar" className="rounded-full p-2 text-2xl leading-none text-gray-500 hover:bg-gray-100">×</button>
            </div>

            {enviado ? (
              <div className="space-y-4 p-5 text-center">
                <p className="rounded-lg bg-green-50 px-4 py-3 font-medium text-green-800">
                  {whatsapp ? "Se abrió WhatsApp con tu solicitud. Solo presiona enviar." : "¡Recibimos tu solicitud! Te contactaremos pronto."}
                </p>
                <p className="text-sm text-gray-600">Te responderemos con los datos para el pago y los siguientes pasos.</p>
                {whatsapp && (
                  <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer" className="boton-whatsapp w-full py-3 text-base">
                    <IcoWhatsApp className="h-5 w-5" /> Abrir WhatsApp otra vez
                  </a>
                )}
                <button type="button" onClick={() => setAbierto(false)} className="boton-secundario w-full">Cerrar</button>
              </div>
            ) : (
              <form onSubmit={enviar} className="space-y-4 p-5">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="etiqueta">Tu nombre *</span>
                    <input className="campo" maxLength={80} autoComplete="name" value={d.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="etiqueta">Tu celular (WhatsApp) *</span>
                    <input className="campo" inputMode="tel" maxLength={20} autoComplete="tel" placeholder="9999 9999" value={d.celular} onChange={(e) => cambiar({ celular: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="etiqueta">Nombre de tu negocio *</span>
                    <input className="campo" maxLength={120} value={d.negocio} onChange={(e) => cambiar({ negocio: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="etiqueta">Tipo de negocio</span>
                    <select className="campo" value={d.rubro} onChange={(e) => cambiar({ rubro: e.target.value })}>
                      <option value="">Elegir…</option>
                      {rubros.map((r) => <option key={r}>{r}</option>)}
                      <option>Otro</option>
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="etiqueta">Dirección del negocio *</span>
                  <input className="campo" maxLength={150} autoComplete="street-address" placeholder="Barrio o colonia, ciudad, departamento" value={d.direccion} onChange={(e) => cambiar({ direccion: e.target.value })} />
                </label>

                <fieldset>
                  <legend className="etiqueta">Plan mensual *</legend>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {planes.map((p) => (
                      <label key={p.id} className={`cursor-pointer rounded-xl border-2 p-3 text-center transition ${d.plan === p.id ? "border-marca-500 bg-marca-50" : "border-gray-200 hover:border-gray-300"}`}>
                        <input type="radio" name="plan" className="sr-only" checked={d.plan === p.id} onChange={() => cambiar({ plan: p.id })} />
                        <span className="block font-bold">{p.nombre}</span>
                        <span className="block text-lg font-black">{lps(p.precio_mensual)}<span className="text-xs font-normal text-gray-500">/mes</span></span>
                        <span className="block text-xs text-gray-500">Hasta {p.limite_productos.toLocaleString("es-HN")} productos</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="space-y-2">
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 hover:bg-gray-50">
                    <input type="checkbox" className="mt-1 h-5 w-5 accent-[#25D366]" checked={d.app} onChange={(e) => cambiar({ app: e.target.checked })} />
                    <span>
                      <span className="block font-semibold">Quiero la App Android con mi marca y logo <span className="font-normal text-gray-500">(+{lps(precioApp)} pago único)</span></span>
                      <span className="block text-xs text-gray-500">Costo adicional. Con cualquier plan tu tienda ya sale en la tienda oficial y en nuestra App.</span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 hover:bg-gray-50">
                    <input type="checkbox" className="mt-1 h-5 w-5 accent-[#25D366]" checked={d.dominio} onChange={(e) => cambiar({ dominio: e.target.checked })} />
                    <span>
                      <span className="block font-semibold">Quiero dominio propio <span className="font-normal text-gray-500">(+{lps(precioDominio)}/mes)</span></span>
                      <span className="block text-xs text-gray-500">Por ejemplo: tunegocio.com</span>
                    </span>
                  </label>
                </div>

                <fieldset>
                  <legend className="etiqueta">¿Cómo prefieres pagar?</legend>
                  <div className="flex flex-wrap gap-2">
                    {PAGOS.map((p) => (
                      <label key={p} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${d.pago === p ? "border-marca-500 bg-marca-50 font-semibold" : "border-gray-300"}`}>
                        <input type="radio" name="pago" className="sr-only" checked={d.pago === p} onChange={() => cambiar({ pago: p })} />
                        {p}
                      </label>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-gray-500">Te enviamos los datos para pagar por WhatsApp.</p>
                </fieldset>

                <label className="block">
                  <span className="etiqueta">Comentario (opcional)</span>
                  <textarea className="campo" rows={2} maxLength={200} placeholder="¿Cuántos productos tienes? ¿Alguna duda?" value={d.nota} onChange={(e) => cambiar({ nota: e.target.value })} />
                </label>

                <div className="rounded-xl bg-gray-50 p-3 text-sm">
                  <div className="flex justify-between"><span>Instalación (pago único)</span><b>{lps(precioInstalacion)}</b></div>
                  <div className="flex justify-between"><span>Mensualidad{d.dominio ? " + dominio" : ""}</span><b>{lps(mensual)}/mes</b></div>
                  {d.app && <div className="flex justify-between"><span>App Android con tu marca (pago único)</span><b>{lps(precioApp)}</b></div>}
                </div>

                {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

                <button className="boton-whatsapp w-full py-3 text-base">
                  <IcoWhatsApp className="h-5 w-5" /> Solicitar por WhatsApp
                </button>
                <p className="text-center text-xs text-gray-500">
                  Al enviar aceptas nuestra <a href="/privacidad" className="underline hover:text-gray-700">Política de privacidad</a>.
                </p>
              </form>
            )}
          </div>
        </div>,
        // Se dibuja en <body>: dentro de la tarjeta del plan (que tiene animación) quedaría mal ubicado
        document.body,
      )}
    </>
  );
}
