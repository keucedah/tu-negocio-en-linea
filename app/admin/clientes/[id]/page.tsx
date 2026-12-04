import Link from "next/link";
import { notFound } from "next/navigation";
import BotonAccion from "@/components/panel/BotonAccion";
import BotonRecibo from "@/components/panel/BotonRecibo";
import Formulario from "@/components/panel/Formulario";
import FormularioCliente from "@/components/panel/FormularioCliente";
import MensajeLibre from "@/components/panel/MensajeLibre";
import SeccionTienda from "@/components/panel/SeccionTienda";
import { InsigniaCobro, InsigniaEstado } from "@/components/panel/Insignias";
import { cambiarPlan, eliminarCliente, eliminarPago, registrarPago } from "@/app/admin/acciones";
import { nombreTipo, obtenerAjustes, obtenerCliente, obtenerPagos, obtenerPlanes, obtenerTipos } from "@/lib/panel/datos";
import { mensajeCobro } from "@/lib/panel/filas";
import { datosRecibo, numeroRecibo } from "@/lib/panel/recibo";
import {
  NOMBRE_CONCEPTO, cuotaCobro, datosMensaje, mesesCobro, enlaceWhatsApp, estadoCobro, fechaCorta, hoy, lempiras, limiteProductos, llenarPlantilla, sumarMeses, textoCobro,
} from "@/lib/negocio";
import { formatearCelular, numeroWhatsApp } from "@/lib/telefono";
import { instalacionDelPlan } from "@/lib/promos";
import { nombreMunicipio, obtenerUbicaciones } from "@/lib/panel/ubicaciones";
import { PRECIOS_USD, dolares } from "@/lib/dolares";
import { CICLO, fechaHn, pagosFsDelCliente } from "@/lib/panel/informe-freemius";
import { NOMBRE_TIPO, TIPOS_DEVOLUCION } from "@/lib/pagos-freemius";

export default async function FichaCliente({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string; error_tienda?: string }> }) {
  const [{ id }, { nuevo, error_tienda }] = await Promise.all([params, searchParams]);
  // Todo al mismo tiempo (3.2): el id ya viene en la dirección
  const [cliente, planes, ajustes, pagos, tipos, ubicaciones, pagosFs] = await Promise.all([
    obtenerCliente(Number(id)), obtenerPlanes(), obtenerAjustes(), obtenerPagos(Number(id)), obtenerTipos(), obtenerUbicaciones(), pagosFsDelCliente(Number(id)),
  ]);
  if (!cliente) notFound();
  const tipo = nombreTipo(cliente, tipos);

  const plan = planes.find((p) => p.id === cliente.plan_id);
  // Lo que se cobra en cada pago: un mes, o el año si paga anual (3.3)
  const cuota = cuotaCobro(cliente, plan, ajustes);
  const meses = mesesCobro(cliente);
  const limite = limiteProductos(cliente, plan);
  const cobro = estadoCobro(cliente, ajustes.dias_aviso);
  const numero = numeroWhatsApp(cliente.codigo_pais, cliente.celular);
  const celular = formatearCelular(cliente.codigo_pais, cliente.celular);
  const h = hoy();

  const ultimoMensual = pagos.find((p) => p.concepto === "mensualidad") ?? pagos[0];
  const mensajes = [
    { titulo: "Recordatorio de pago", texto: llenarPlantilla(ajustes.plantilla_cobro, datosMensaje(cliente, plan, ajustes)) },
    { titulo: "Aviso de pago vencido", texto: llenarPlantilla(ajustes.plantilla_vencido, datosMensaje(cliente, plan, ajustes)) },
    ...(ultimoMensual
      ? [{
          titulo: "Recibo del último pago",
          texto: llenarPlantilla(
            ajustes.plantilla_recibo,
            datosMensaje(cliente, plan, ajustes, { monto: lempiras(ultimoMensual.monto), fecha_pago: fechaCorta(ultimoMensual.fecha) }),
          ),
        }]
      : []),
  ];
  const total = pagos.reduce((s, p) => s + p.monto, 0);
  // Suscripción en línea (3.4.2)
  const usd = cliente.fs_plan_id ? PRECIOS_USD[cliente.fs_plan_id] : undefined;
  const planFs = planes.find((p) => p.fs_plan_id === cliente.fs_plan_id);
  const totalFs = pagosFs.filter((p) => !p.sandbox).reduce((s, p) => s + (p.tipo === "payment" ? p.monto : TIPOS_DEVOLUCION.has(p.tipo) ? -p.monto : 0), 0);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-gray-500 hover:underline">← Volver a clientes</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">{cliente.negocio}</h1>
            <p className="text-gray-600">{[
              tipo,
              cliente.contacto,
              celular,
              cliente.direccion,
              // 3.5: ubicación escrita en el registro (país, departamento o provincia, ciudad y aldea)
              cliente.ciudad
                ? [cliente.aldea, cliente.ciudad, cliente.region, cliente.pais && cliente.pais !== "Honduras" ? cliente.pais : ""].filter(Boolean).join(", ")
                : nombreMunicipio(cliente.municipio_id, ubicaciones),
            ].filter(Boolean).join(" · ")}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <InsigniaEstado estado={cliente.estado} />
              <InsigniaCobro estado={cobro.estado} texto={textoCobro(cobro)} />
              {!cliente.instalacion_pagada && <span className="rounded-full bg-orange-100 px-2 py-0.5 text-xs font-semibold text-orange-800">Instalación pendiente</span>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {cliente.sitio_url && (
              <a href={cliente.sitio_url} target="_blank" rel="noopener noreferrer" className="boton-secundario">Ver su tienda</a>
            )}
            <BotonAccion
              accion={eliminarCliente.bind(null, cliente.id)}
              confirmacion={`¿Eliminar a “${cliente.negocio}” y su historial de pagos manuales? Esto no se puede deshacer.${cliente.tienda_id ? " También se borra su tienda con productos e imágenes, y la cuenta del dueño si no tiene otra tienda." : ""} Los pagos en línea se conservan para tus informes.`}
              className="boton-peligro"
            >
              Eliminar cliente
            </BotonAccion>
          </div>
        </div>
        {nuevo && (
          <p className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
            Cliente agregado{cliente.tienda_id ? " con su tienda" : ""}. Ya puedes registrar pagos y enviarle mensajes.
          </p>
        )}
        {error_tienda && (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">No se creó su tienda: {error_tienda} Corrige el dato y créala abajo en “Tienda en línea”.</p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <div className="space-y-6">
          {/* Resumen del plan */}
          <section className="tarjeta">
            <h2 className="mb-3 text-lg font-bold">Plan y cobro</h2>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div><dt className="text-gray-500">Plan</dt><dd className="font-semibold">{plan?.nombre ?? "Sin plan"}</dd></div>
              <div>
                <dt className="text-gray-500">{cliente.pago_anual ? "Cuota anual" : "Cuota mensual"}</dt>
                <dd className="text-xl font-black">{lempiras(cuota)}</dd>
                {cliente.pago_anual && <dd className="text-xs font-semibold text-green-700">Pago anual con {ajustes.descuento_anual} % de descuento en el plan</dd>}
              </div>
              <div><dt className="text-gray-500">Límite de productos</dt><dd className="font-semibold">{limite?.toLocaleString("es-HN") ?? "—"}{cliente.limite_personalizado ? " (especial)" : ""}</dd></div>
              <div><dt className="text-gray-500">Próximo pago</dt><dd className="font-semibold">{fechaCorta(cliente.proximo_pago)}</dd></div>
              <div><dt className="text-gray-500">Dominio propio</dt><dd className="font-semibold">{cliente.con_dominio ? cliente.dominio || "Sí" : "No (usa la dirección de la plataforma)"}</dd></div>
              <div><dt className="text-gray-500">Total pagado</dt><dd className="font-semibold">{lempiras(total)}</dd></div>
            </dl>
            <Formulario accion={cambiarPlan} boton="Cambiar plan" className="mt-4 flex flex-wrap items-start gap-2 border-t pt-4" claseBoton="boton-primario">
              <input type="hidden" name="id" value={cliente.id} />
              <select name="plan_id" defaultValue={cliente.plan_id ?? ""} className="campo flex-1">
                <option value="">Sin plan</option>
                {planes.map((p) => (
                  <option key={p.id} value={p.id}>{p.nombre} — {lempiras(p.precio_mensual)}/mes · {p.limite_productos.toLocaleString("es-HN")} productos</option>
                ))}
              </select>
            </Formulario>
          </section>

          {/* Suscripción en línea (Freemius) */}
          {(cliente.fs_license_id || pagosFs.length > 0) && (
            <section className="tarjeta">
              <h2 className="mb-3 text-lg font-bold">Suscripción en línea (Freemius)</h2>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div><dt className="text-gray-500">Plan</dt><dd className="font-semibold">{planFs?.nombre ?? (cliente.fs_plan_id ? `Plan ${cliente.fs_plan_id}` : "—")}</dd></div>
                <div>
                  <dt className="text-gray-500">Precio</dt>
                  <dd className="font-semibold">{usd ? (cliente.pago_anual ? `${dolares(usd.anual)}/año` : `${dolares(usd.mensual)}/mes`) : "—"}</dd>
                </div>
                <div><dt className="text-gray-500">Vence / se renueva</dt><dd className="font-semibold">{cliente.fs_vence ? fechaCorta(cliente.fs_vence.slice(0, 10)) : "—"}</dd></div>
                <div>
                  <dt className="text-gray-500">Estado</dt>
                  <dd className="font-semibold">
                    {cliente.fs_reembolsada ? <span className="text-red-700">Reembolsada (sin acceso)</span> : cliente.fs_cancelada ? <span className="text-orange-700">Cancelada (no se renueva)</span> : <span className="text-green-700">Al día</span>}
                  </dd>
                </div>
                <div><dt className="text-gray-500">Licencia</dt><dd className="font-mono">{cliente.fs_license_id ?? "—"}{cliente.fs_sandbox ? " (prueba)" : ""}</dd></div>
                <div><dt className="text-gray-500">Neto pagado en línea</dt><dd className="font-semibold">{dolares(totalFs)}</dd></div>
              </dl>
              {pagosFs.length > 0 && (
                <ul className="mt-4 divide-y border-t text-sm">
                  {pagosFs.map((p) => (
                    <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span>
                        <b className={TIPOS_DEVOLUCION.has(p.tipo) ? "text-red-700" : ""}>{TIPOS_DEVOLUCION.has(p.tipo) ? "-" : ""}{dolares(p.monto)}</b> · {NOMBRE_TIPO[p.tipo] ?? p.tipo}
                        {p.ciclo != null ? ` · ${CICLO[String(p.ciclo)] ?? ""}` : ""}{p.renovacion ? " · renovación" : ""}{p.sandbox ? " · prueba" : ""}
                      </span>
                      <span className="text-xs text-gray-500">{fechaHn(p.fecha)}</span>
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/admin/pagos-en-linea" className="mt-3 inline-block text-sm font-semibold text-marca-700 hover:underline">Ver todos los pagos en línea →</Link>
            </section>
          )}

          {/* WhatsApp */}
          <section className="tarjeta">
            <h2 className="mb-1 text-lg font-bold">Mensajes por WhatsApp</h2>
            {!numero ? (
              <p className="text-sm text-gray-600">Agrega el celular del cliente para poder escribirle.</p>
            ) : (
              <div className="space-y-4">
                <p className="text-sm text-gray-500">Se abre WhatsApp con el mensaje ya escrito; solo revisa y presiona enviar.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <a href={enlaceWhatsApp(cliente.codigo_pais, cliente.celular, mensajeCobro(cliente, plan, ajustes))} target="_blank" rel="noopener noreferrer" className="boton-whatsapp sm:col-span-2">
                    Cobrar ahora ({cobro.estado === "vencido" ? "pago vencido" : "recordatorio"})
                  </a>
                </div>
                {mensajes.map((m) => (
                  <details key={m.titulo} className="rounded-lg border p-3">
                    <summary className="cursor-pointer text-sm font-semibold">{m.titulo}</summary>
                    <p className="mt-2 whitespace-pre-line rounded bg-gray-50 p-2 text-sm text-gray-700">{m.texto}</p>
                    <a href={`https://wa.me/${numero}?text=${encodeURIComponent(m.texto)}`} target="_blank" rel="noopener noreferrer" className="boton-whatsapp mt-2 py-1.5">
                      Enviar este mensaje
                    </a>
                  </details>
                ))}
                <div>
                  <p className="mb-1 text-sm font-semibold">Mensaje libre</p>
                  <MensajeLibre numero={numero} saludo={`Hola ${cliente.contacto || cliente.negocio}, le saluda ${ajustes.nombre_negocio}. `} />
                </div>
              </div>
            )}
          </section>

          {/* Pagos */}
          <section id="pago" className="tarjeta scroll-mt-4">
            <h2 className="mb-3 text-lg font-bold">Registrar pago</h2>
            <Formulario accion={registrarPago} boton="Registrar pago" limpiar>
              <input type="hidden" name="cliente_id" value={cliente.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="etiqueta">Concepto</span>
                  <select name="concepto" defaultValue="mensualidad" className="campo">
                    <option value="mensualidad">{cliente.pago_anual ? "Mensualidad (pago anual)" : "Mensualidad"}</option>
                    <option value="instalacion">Instalación ({lempiras(instalacionDelPlan(plan, ajustes.precio_instalacion, h))})</option>
                    <option value="dominio">Dominio</option>
                    <option value="otro">Otro</option>
                  </select>
                </label>
                <label className="block">
                  <span className="etiqueta">Meses que paga</span>
                  <input name="meses" type="number" min={1} max={24} defaultValue={meses} className="campo" />
                  <span className="mt-1 block text-xs text-gray-500">Solo para mensualidad: adelanta el próximo pago.</span>
                </label>
                <label className="block">
                  <span className="etiqueta">Monto (L)</span>
                  <input name="monto" inputMode="decimal" defaultValue={cuota || ""} required className="campo" />
                </label>
                <label className="block">
                  <span className="etiqueta">Fecha</span>
                  <input name="fecha" type="date" defaultValue={h} className="campo" />
                </label>
                <label className="block">
                  <span className="etiqueta">Forma de pago</span>
                  <input name="metodo" list="metodos" maxLength={40} className="campo" placeholder="Transferencia, efectivo…" />
                  <datalist id="metodos">
                    <option value="Transferencia" /><option value="Efectivo" /><option value="Tigo Money" /><option value="Depósito" />
                  </datalist>
                </label>
                <label className="block">
                  <span className="etiqueta">Nota</span>
                  <input name="nota" maxLength={300} className="campo" />
                </label>
              </div>
              <p className="text-xs text-gray-500">
                Con 1 mes, el próximo pago pasa de {fechaCorta(cliente.proximo_pago ?? h)} a {fechaCorta(sumarMeses(cliente.proximo_pago ?? h, 1))}.
              </p>
            </Formulario>
          </section>

          <section className="tarjeta">
            <h2 className="mb-3 text-lg font-bold">Historial de pagos</h2>
            {pagos.length === 0 ? (
              <p className="text-sm text-gray-600">Sin pagos registrados.</p>
            ) : (
              <ul className="divide-y text-sm">
                {pagos.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                    <div>
                      <p className="font-semibold">{lempiras(p.monto)} · {NOMBRE_CONCEPTO[p.concepto]}{p.meses > 1 ? ` (${p.meses} meses)` : ""}</p>
                      <p className="text-xs text-gray-500">{[`Recibo N.º ${numeroRecibo(p)}`, fechaCorta(p.fecha), p.metodo, p.nota].filter(Boolean).join(" · ")}</p>
                    </div>
                    <div className="flex items-start gap-2">
                    <BotonRecibo datos={datosRecibo(p, cliente, ajustes)} />
                    <BotonAccion
                      accion={eliminarPago.bind(null, p.id)}
                      confirmacion={`¿Eliminar este pago de ${lempiras(p.monto)}?${p.meses > 0 ? ` El próximo pago regresará ${p.meses} mes(es).` : ""}`}
                    >
                      Eliminar
                    </BotonAccion>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="space-y-6">
          <section className="tarjeta">
            <h2 className="mb-3 text-lg font-bold">Datos del cliente</h2>
            <FormularioCliente cliente={cliente} planes={planes} tipos={tipos} ubicaciones={ubicaciones} precioDominio={ajustes.precio_dominio} descuentoAnual={ajustes.descuento_anual} hoy={h} proximoSugerido={sumarMeses(h, 1)} />
          </section>

          <SeccionTienda cliente={cliente} ajustes={ajustes} />
        </div>
      </div>
    </div>
  );
}
