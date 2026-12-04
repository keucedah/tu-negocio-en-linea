"use client";

// "Mi plan" (3.4): pagar la suscripción con el checkout de Freemius, cambiar de plan y "Te la terminamos".
import { useEffect, useState } from "react";
import { confirmarCompra, enlaceMejorarPlan } from "@/app/acciones-plan";

export type PlanEnLinea = {
  id: number;
  nombre: string;
  limite: number;
  fsPlanId: number;
  /** Precio en dólares que se muestra (el checkout de Freemius cobra el suyo). */
  mensualUsd: number;
  anualUsd: number;
};

export type EstadoPlan = {
  planId: number | null;
  nombrePlan: string;
  activo: boolean;
  vence: string | null; // fecha corta ya escrita
  cancelada: boolean;
  reembolsada: boolean;
  anual: boolean;
  conSuscripcion: boolean;
  instalacionPagada: boolean;
  /** Plan Gratis sin vencimiento (3.5): productos que puede tener. */
  gratis: { productos: number } | null;
};

type Props = {
  tiendaId: number;
  correo: string;
  planes: PlanEnLinea[];
  estado: EstadoPlan;
  checkout: { productId: string; publicKey: string; sandbox: { token: string; ctx: string } | null };
  instalacion: { fsPlanId: number; usd: number; whatsapp: string };
};

type DatosCompra = { purchase?: { license_id?: string | number }; user?: { email?: string } };
type CheckoutFs = { open: (o: Record<string, unknown>) => void };
declare global {
  interface Window {
    FS?: { Checkout: new (o: Record<string, unknown>) => CheckoutFs };
  }
}

const SCRIPT = "https://checkout.freemius.com/js/v1/";
const usd = (n: number) => `$${n.toFixed(2)}`;

function cargarScript(): Promise<void> {
  if (window.FS?.Checkout) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const previo = document.querySelector<HTMLScriptElement>(`script[src="${SCRIPT}"]`);
    const s = previo ?? document.createElement("script");
    s.addEventListener("load", () => resolve());
    s.addEventListener("error", () => reject(new Error("No se pudo cargar el pago. Revisa tu internet.")));
    if (!previo) {
      s.src = SCRIPT;
      s.async = true;
      document.body.appendChild(s);
    }
  });
}

export default function SeccionPlan({ tiendaId, correo, planes, estado, checkout, instalacion }: Props) {
  const [anual, setAnual] = useState(estado.anual);
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    cargarScript().catch(() => {}); // se carga de una vez para que el botón abra rápido
  }, []);

  async function abrirCheckout(fsPlanId: number, ciclo: "monthly" | "annual" | "lifetime") {
    setAviso(null);
    setOcupado(true);
    try {
      await cargarScript();
      if (!window.FS?.Checkout) throw new Error("No se pudo abrir el pago.");
      const handler = new window.FS.Checkout({ product_id: checkout.productId, public_key: checkout.publicKey });
      let confirmada = false;
      const confirmar = async (datos: DatosCompra) => {
        if (confirmada) return;
        const lic = datos?.purchase?.license_id;
        if (!lic) return;
        confirmada = true;
        setAviso({ ok: true, texto: "Confirmando tu pago…" });
        const r = await confirmarCompra(tiendaId, String(lic));
        setAviso({ ok: r.ok, texto: r.ok ? r.mensaje : `${r.mensaje} Si ya pagaste, en unos minutos se activa solo.` });
        if (r.ok) setTimeout(() => window.location.reload(), 1500);
      };
      handler.open({
        plan_id: fsPlanId,
        licenses: 1,
        billing_cycle: ciclo,
        user_email: correo,
        readonly_user: true, // el correo no se puede cambiar: el pago queda ligado a esta cuenta
        hide_licenses: true,
        ...(checkout.sandbox ? { sandbox: checkout.sandbox } : {}),
        purchaseCompleted: confirmar,
        success: confirmar,
      });
    } catch (e) {
      setAviso({ ok: false, texto: e instanceof Error ? e.message : "No se pudo abrir el pago." });
    } finally {
      setOcupado(false);
    }
  }

  async function cambiarPlan(planId: number) {
    setAviso(null);
    setOcupado(true);
    const r = await enlaceMejorarPlan(tiendaId, planId, anual);
    setOcupado(false);
    if (r.ok && r.url) window.location.href = r.url;
    else setAviso({ ok: false, texto: r.mensaje });
  }

  const tieneSuscripcion = estado.conSuscripcion && estado.activo && !estado.reembolsada;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold">Tu plan</h2>
        {estado.gratis ? (
          <p className="mt-1 text-sm text-gray-700">
            Plan <b>Gratis</b> · <span className="font-semibold text-green-700">Activo, sin vencimiento</span>
          </p>
        ) : estado.planId ? (
          <p className="mt-1 text-sm text-gray-700">
            Plan <b>{estado.nombrePlan}</b> {estado.anual ? "(anual)" : "(mensual)"} ·{" "}
            {estado.activo ? (
              <span className="font-semibold text-green-700">Activo</span>
            ) : (
              <span className="font-semibold text-red-700">Suspendido</span>
            )}
            {estado.vence && (
              <>
                {" "}· {estado.cancelada ? "Termina" : "Se renueva"} el <b>{estado.vence}</b>
              </>
            )}
          </p>
        ) : (
          <p className="mt-1 text-sm text-gray-700">Todavía no tienes un plan. Elige uno para activar tu tienda.</p>
        )}
        {estado.gratis && (
          <p className="mt-2 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-900">
            Tu tienda <b>ya es pública</b> y aparece en la App para todos. En el plan Gratis puedes tener hasta {estado.gratis.productos} productos,
            sin fecha de vencimiento (si tienes más, se ven los {estado.gratis.productos} más nuevos). Con un plan pagado cargas más productos y tu negocio sale <b>primero</b> en la App y en la lista de
            tiendas: mientras más alto el plan, más arriba aparece.
          </p>
        )}
        {estado.reembolsada && (
          <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            Tu último pago fue reembolsado o está en disputa, por eso tu tienda está suspendida. Puedes volver a contratar abajo.
          </p>
        )}
        {estado.cancelada && estado.activo && (
          <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Cancelaste la renovación: tu tienda sigue activa hasta el {estado.vence}.
          </p>
        )}
      </section>

      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">{tieneSuscripcion ? "Cambiar de plan" : "Elige tu plan"}</h2>
          <div className="inline-flex rounded-full border p-1 text-sm" role="group" aria-label="Forma de pago">
            <button type="button" onClick={() => setAnual(false)} className={`rounded-full px-3 py-1 ${!anual ? "bg-gray-900 text-white" : ""}`}>
              Mensual
            </button>
            <button type="button" onClick={() => setAnual(true)} className={`rounded-full px-3 py-1 ${anual ? "bg-gray-900 text-white" : ""}`}>
              Anual −10 %
            </button>
          </div>
        </div>
        <p className="mb-4 mt-1 text-xs text-gray-500">
          Precios en dólares. El pago se hace con tarjeta en la ventana segura de Freemius, a nombre de <b>{correo}</b>.
        </p>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {planes.map((p) => {
            const esActual = tieneSuscripcion && estado.planId === p.id && estado.anual === anual;
            return (
              <li key={p.id} className={`rounded-xl border p-4 ${esActual ? "border-green-500 bg-green-50" : ""}`}>
                <p className="font-bold">{p.nombre}</p>
                <p className="text-sm text-gray-600">Hasta {p.limite.toLocaleString("es-HN")} productos</p>
                <p className="mt-2 text-2xl font-black">
                  {usd(anual ? p.anualUsd : p.mensualUsd)}
                  <span className="text-sm font-normal text-gray-500">/{anual ? "año" : "mes"}</span>
                </p>
                <button
                  type="button"
                  disabled={ocupado || esActual}
                  onClick={() => (tieneSuscripcion ? cambiarPlan(p.id) : abrirCheckout(p.fsPlanId, anual ? "annual" : "monthly"))}
                  className="boton-primario mt-3 w-full"
                >
                  {esActual ? "Tu plan actual" : tieneSuscripcion ? "Cambiar a este plan" : "Pagar y activar"}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-3 text-xs text-gray-500">Se cobra en USD con tarjeta. El monto en lempiras es solo una referencia; tu banco hace la conversión a tu moneda.</p>
        {aviso && (
          <p className={`mt-4 rounded-lg px-3 py-2 text-sm ${aviso.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{aviso.texto}</p>
        )}
        {checkout.sandbox && (
          <p className="mt-3 text-xs font-semibold text-amber-700">Modo de prueba: usa la tarjeta 4242 4242 4242 4242 (no se cobra dinero real).</p>
        )}
      </section>

      <section className="rounded-2xl border bg-white p-5 shadow-sm">
        <h2 className="text-lg font-bold">¿Quieres que te la terminemos?</h2>
        <p className="mt-1 text-sm text-gray-600">
          En reuniones virtuales configuramos tu tienda a tu gusto y te cargamos tus primeros 100 productos. Pago único de{" "}
          <b>{usd(instalacion.usd)}</b> (L 2,500). Si tienes más de 100 productos, los adicionales se cotizan aparte.
        </p>
        {estado.instalacionPagada ? (
          <p className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm font-semibold text-green-800">Ya pagaste la instalación. ¡Te contactaremos!</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {instalacion.whatsapp && (
              <a href={instalacion.whatsapp} target="_blank" rel="noopener noreferrer" className="boton-secundario">
                1. Hablar por WhatsApp
              </a>
            )}
            <button type="button" disabled={ocupado} onClick={() => abrirCheckout(instalacion.fsPlanId, "lifetime")} className="boton-primario">
              2. Pagar instalación
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
