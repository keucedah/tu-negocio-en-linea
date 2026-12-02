"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { enviarSolicitud } from "@/app/acciones";
import { IcoWhatsApp } from "@/components/panel/Iconos";
import { precioAnual, promoInstalacion, type DatosPromo } from "@/lib/promos";
import { dolares, redondearUsd } from "@/lib/dolares";

export type PlanResumen = {
  id: number;
  nombre: string;
  precio_mensual: number;
  limite_productos: number;
  /** Precio en dólares (3.4). Si falta, se muestra en Lempiras. */
  usd_mensual?: number;
  usd_anual?: number;
} & DatosPromo;

type Props = {
  planes: PlanResumen[];
  rubros: string[];
  whatsapp: string;
  precioInstalacion: number;
  precioDominio: number;
  /** Dólares (3.4): instalación y dominio. 0 = mostrar en Lempiras. */
  usdInstalacion?: number;
  usdDominio?: number;
  /** Ya no se usa (la App propia se quitó). Se deja para no romper llamadas viejas. */
  precioApp?: number;
  /** Descuento (%) por pago anual; 0 = solo mensual (3.3). */
  descuentoAnual?: number;
  /** Fecha de hoy (AAAA-MM-DD) para saber si la promoción sigue vigente. */
  hoy: string;
  /** Plan marcado al abrir (el de la tarjeta donde se tocó el botón). */
  planInicial?: number;
  texto?: string;
  className?: string;
};

const PAGOS = ["Transferencia", "Depósito en agencia", "Efectivo"] as const;

const lps = (n: number) => "L " + n.toLocaleString("es-HN", { maximumFractionDigits: 2 });
/** "$15.90 (aprox. L 420)", o solo Lempiras si no hay precio en dólares. */
const precio = (usd: number | undefined, l: number) => (usd ? `${dolares(usd)} (aprox. ${lps(l)})` : lps(l));

/** Botón "Contratar" que abre una ventana con los datos del cliente y envía la solicitud por WhatsApp (2.9). */
export default function SolicitarPlan({ planes, rubros, whatsapp, precioInstalacion, precioDominio, usdInstalacion = 0, usdDominio = 0, descuentoAnual = 0, hoy, planInicial, texto = "Contratar", className }: Props) {
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [d, setD] = useState({
    nombre: "", negocio: "", rubro: "", direccion: "", celular: "",
    plan: planInicial ?? planes[0]?.id ?? 0, terminar: false, dominio: false, pago: "Transferencia", nota: "", anual: false,
  });
  const boton = useRef<HTMLButtonElement>(null);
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
    // Si en la página está elegido "Anual", la ventana abre en anual (3.3)
    const anual = descuentoAnual > 0 && boton.current?.closest("[data-ver]")?.getAttribute("data-ver") === "anual";
    cambiar({ plan: planInicial ?? d.plan, anual });
    setError("");
    setEnviado(false);
    setAbierto(true);
  };

  const plan = planes.find((p) => p.id === d.plan);
  const mensual = (plan?.precio_mensual ?? 0) + (d.dominio ? precioDominio : 0);
  const conAnual = descuentoAnual > 0;
  const anual = conAnual && d.anual;
  const planAnual = precioAnual(plan?.precio_mensual ?? 0, descuentoAnual);
  const dominioAnual = d.dominio ? Math.round(precioDominio * 12) : 0;
  const promo = promoInstalacion(plan, precioInstalacion, hoy);
  const instalacion = promo?.ahora ?? precioInstalacion;
  // Dólares (3.4): solo si el plan tiene su precio en dólares
  const conUsd = Boolean(plan?.usd_mensual);
  const uInst = conUsd && usdInstalacion ? redondearUsd(usdInstalacion * (promo ? 1 - promo.porcentaje / 100 : 1)) : 0;
  const uDom = conUsd ? usdDominio : 0;
  const uMensual = conUsd ? redondearUsd((plan?.usd_mensual ?? 0) + (d.dominio ? uDom : 0)) : 0;
  const uPlanAnual = conUsd ? plan?.usd_anual ?? 0 : 0;
  const uDominioAnual = d.dominio && uDom ? redondearUsd(uDom * 12) : 0;

  const mensaje = [
    "Hola, quiero contratar la tienda en línea para mi negocio.",
    "",
    `Nombre: ${d.nombre.trim()}`,
    `Negocio: ${d.negocio.trim()}${d.rubro ? ` (${d.rubro})` : ""}`,
    `Dirección: ${d.direccion.trim()}`,
    `Celular: ${d.celular.trim()}`,
    "",
    anual
      ? `Plan: ${plan?.nombre ?? ""}, pago ANUAL (${precio(uPlanAnual, planAnual)}/año, ${descuentoAnual} % de descuento)`
      : `Plan: ${plan?.nombre ?? ""}, pago mensual (${precio(plan?.usd_mensual, plan?.precio_mensual ?? 0)}/mes)`,
    `Te la terminamos: ${d.terminar ? `Sí (${promo ? `${precio(uInst, instalacion)} con promoción de ${promo.porcentaje} %` : precio(uInst, instalacion)}, pago único)` : "No, la configuro yo"}`,
    `Dominio propio .com: ${d.dominio ? `Sí (${precio(uDom, precioDominio)}/mes${anual ? `, ${precio(uDominioAnual, dominioAnual)}/año` : ""})` : "No (uso la dirección de la plataforma)"}`,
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
      <button ref={boton} type="button" onClick={abrir} className={className ?? "boton-whatsapp w-full py-2.5"}>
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
                  <legend className="etiqueta">Plan *</legend>
                  {conAnual && (
                    <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1 text-sm font-semibold">
                      <button type="button" onClick={() => cambiar({ anual: false })} className={`rounded-lg py-1.5 ${!anual ? "bg-white shadow" : "text-gray-600"}`}>Mensual</button>
                      <button type="button" onClick={() => cambiar({ anual: true })} className={`rounded-lg py-1.5 ${anual ? "bg-white shadow" : "text-gray-600"}`}>
                        Anual <span className="text-green-700">-{descuentoAnual} %</span>
                      </button>
                    </div>
                  )}
                  <div className="grid gap-2 sm:grid-cols-3">
                    {planes.map((p) => (
                      <label key={p.id} className={`cursor-pointer rounded-xl border-2 p-3 text-center transition ${d.plan === p.id ? "border-marca-500 bg-marca-50" : "border-gray-200 hover:border-gray-300"}`}>
                        <input type="radio" name="plan" className="sr-only" checked={d.plan === p.id} onChange={() => cambiar({ plan: p.id })} />
                        <span className="block font-bold">{p.nombre}</span>
                        {anual ? (
                          <>
                            <span className="block text-lg font-black">
                              {p.usd_anual ? dolares(p.usd_anual) : lps(precioAnual(p.precio_mensual, descuentoAnual))}
                              <span className="text-xs font-normal text-gray-500">/año</span>
                            </span>
                            {p.usd_anual ? <span className="block text-[11px] text-gray-500">aprox. {lps(precioAnual(p.precio_mensual, descuentoAnual))}</span> : null}
                          </>
                        ) : (
                          <>
                            <span className="block text-lg font-black">
                              {p.usd_mensual ? dolares(p.usd_mensual) : lps(p.precio_mensual)}
                              <span className="text-xs font-normal text-gray-500">/mes</span>
                            </span>
                            {p.usd_mensual ? <span className="block text-[11px] text-gray-500">aprox. {lps(p.precio_mensual)}</span> : null}
                          </>
                        )}
                        {promoInstalacion(p, precioInstalacion, hoy) && <span className="mt-0.5 block rounded bg-yellow-200 px-1 text-[11px] font-bold text-yellow-900">Promo instalación</span>}
                        <span className="block text-xs text-gray-500">Hasta {p.limite_productos.toLocaleString("es-HN")} productos</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="space-y-2">
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 hover:bg-gray-50">
                    <input type="checkbox" className="mt-1 h-5 w-5 accent-[#25D366]" checked={d.terminar} onChange={(e) => cambiar({ terminar: e.target.checked })} />
                    <span>
                      <span className="block font-semibold">
                        Quiero “Te la terminamos”{" "}
                        <span className="font-normal text-gray-500">(+{instalacion === 0 ? "GRATIS" : precio(uInst, instalacion)} pago único)</span>
                      </span>
                      <span className="block text-xs text-gray-500">
                        Configuramos tu tienda a tu gusto y cargamos tus primeros 100 productos, en reuniones virtuales.
                      </span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 hover:bg-gray-50">
                    <input type="checkbox" className="mt-1 h-5 w-5 accent-[#25D366]" checked={d.dominio} onChange={(e) => cambiar({ dominio: e.target.checked })} />
                    <span>
                      <span className="block font-semibold">Quiero dominio propio .com <span className="font-normal text-gray-500">(+{precio(uDom, precioDominio)}/mes, opcional)</span></span>
                      <span className="block text-xs text-gray-500">Sin él, tu tienda ya tiene su dirección en nuestra plataforma. Ejemplo de dominio propio: tunegocio.com</span>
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
                  {conUsd && <p className="mb-1 text-xs text-gray-500">Precios en dólares. Tu banco lo convierte a tu moneda con su tipo de cambio.</p>}
                  {d.terminar && (
                  <div className="flex justify-between gap-2">
                    <span>Te la terminamos (pago único){promo && <span className="ml-1 rounded bg-yellow-200 px-1 text-xs font-bold text-yellow-900">-{promo.porcentaje} %</span>}</span>
                    <span className="text-right">
                      {promo && <s className="mr-1.5 text-gray-400">{uInst ? dolares(usdInstalacion) : lps(promo.antes)}</s>}
                      <b>{instalacion === 0 ? "GRATIS" : uInst ? dolares(uInst) : lps(instalacion)}</b>
                      {instalacion > 0 && uInst > 0 && <span className="block text-[11px] text-gray-500">aprox. {lps(instalacion)}</span>}
                    </span>
                  </div>
                  )}
                  {anual ? (
                    <>
                      <div className="flex justify-between gap-2">
                        <span>Plan anual (-{descuentoAnual} %)</span>
                        <span className="text-right">
                          <s className="mr-1.5 text-gray-400">{uPlanAnual ? dolares(redondearUsd((plan?.usd_mensual ?? 0) * 12)) : lps((plan?.precio_mensual ?? 0) * 12)}</s>
                          <b>{uPlanAnual ? dolares(uPlanAnual) : lps(planAnual)}/año</b>
                          {uPlanAnual > 0 && <span className="block text-[11px] text-gray-500">aprox. {lps(planAnual)}</span>}
                        </span>
                      </div>
                      {d.dominio && (
                        <div className="flex justify-between">
                          <span>Dominio propio (12 meses)</span>
                          <b>{uDominioAnual ? dolares(uDominioAnual) : lps(dominioAnual)}/año</b>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex justify-between gap-2">
                      <span>Mensualidad{d.dominio ? " + dominio propio" : ""}</span>
                      <span className="text-right">
                        <b>{uMensual ? dolares(uMensual) : lps(mensual)}/mes</b>
                        {uMensual > 0 && <span className="block text-[11px] text-gray-500">aprox. {lps(mensual)}</span>}
                      </span>
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-gray-500">Se cobra en USD con tarjeta. El monto en lempiras es solo una referencia; tu banco hace la conversión a tu moneda.</p>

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
