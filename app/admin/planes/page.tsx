import BotonAccion from "@/components/panel/BotonAccion";
import Formulario from "@/components/panel/Formulario";
import { eliminarPlan, guardarPlan } from "@/app/admin/acciones";
import { obtenerAjustes, obtenerClientes, obtenerPlanes } from "@/lib/panel/datos";
import { precioAnual, promoInstalacion } from "@/lib/promos";
import { COLOR_PLAN, NOMBRE_COLOR } from "@/lib/panel/colores";
import { fechaCorta, hoy, lempiras } from "@/lib/negocio";
import { PRECIOS_USD, dolares } from "@/lib/dolares";
import type { ColorPlan, Plan } from "@/lib/panel/types";

function CamposPlan({ plan, instalacion }: { plan?: Plan; instalacion: number }) {
  return (
    <>
      {plan && <input type="hidden" name="id" value={plan.id} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="etiqueta">Nombre *</span>
          <input name="nombre" required maxLength={40} defaultValue={plan?.nombre} className="campo" />
        </label>
        <label className="block">
          <span className="etiqueta">Subtítulo</span>
          <input name="subtitulo" maxLength={80} defaultValue={plan?.subtitulo} className="campo" placeholder="Para negocios pequeños" />
        </label>
        <label className="block">
          <span className="etiqueta">Precio mensual (L) *</span>
          <input name="precio_mensual" inputMode="decimal" required defaultValue={plan?.precio_mensual} className="campo" />
        </label>
        <label className="block">
          <span className="etiqueta">Límite de productos *</span>
          <input name="limite_productos" inputMode="numeric" required defaultValue={plan?.limite_productos} className="campo" />
        </label>
        <label className="block">
          <span className="etiqueta">Color</span>
          <select name="color" defaultValue={plan?.color ?? "azul"} className="campo">
            {(Object.keys(NOMBRE_COLOR) as ColorPlan[]).map((c) => (
              <option key={c} value={c}>{NOMBRE_COLOR[c]}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="etiqueta">Orden en la página</span>
          <input name="orden" type="number" defaultValue={plan?.orden ?? 0} className="campo" />
        </label>
      </div>
      <label className="block">
        <span className="etiqueta">Lo que incluye (una línea por cada punto)</span>
        <textarea name="caracteristicas" rows={3} maxLength={1000} defaultValue={plan?.caracteristicas} className="campo" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="visible" defaultChecked={plan?.visible ?? true} className="h-4 w-4" />
        Mostrar en la página pública
      </label>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="con_publicidad" defaultChecked={plan?.con_publicidad ?? false} className="mt-0.5 h-4 w-4" />
        <span>
          Muestra publicidad de otras tiendas
          <span className="block text-xs text-gray-500">Si lo desmarcas, en la página pública este plan dice “Sin publicidad de otras tiendas”. Tus anuncios (sorteos y premios) salen en todos los planes.</span>
        </span>
      </label>

      {/* Promoción en la instalación (3.3) */}
      <fieldset className="space-y-3 rounded-xl border border-yellow-300 bg-yellow-50 p-3">
        <legend className="px-1 text-sm font-bold text-yellow-900">Promoción en la instalación</legend>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="promo_activa" defaultChecked={plan?.promo_activa ?? false} className="mt-0.5 h-4 w-4" />
          <span>
            <b>Activar promoción</b>
            <span className="block text-xs text-gray-600">
              La instalación de este plan sale con descuento en tu página: el precio normal tachado ({lempiras(instalacion)}) y el nuevo.
            </span>
          </span>
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block">
            <span className="etiqueta">Descuento (%)</span>
            <input name="promo_descuento" type="number" min={0} max={100} step={1} defaultValue={plan?.promo_descuento || ""} className="campo" placeholder="20" />
          </label>
          <label className="block">
            <span className="etiqueta">Termina el (opcional)</span>
            <input name="promo_hasta" type="date" defaultValue={plan?.promo_hasta ?? ""} className="campo" />
          </label>
          <label className="block">
            <span className="etiqueta">Texto corto (opcional)</span>
            <input name="promo_texto" maxLength={60} defaultValue={plan?.promo_texto} className="campo" placeholder="Promo de noviembre" />
          </label>
        </div>
        <p className="text-xs text-gray-600">100 % = instalación gratis. Al pasar la fecha, la promoción se apaga sola. La mensualidad no cambia.</p>
      </fieldset>
    </>
  );
}

export default async function Planes() {
  const [planes, clientes, ajustes] = await Promise.all([obtenerPlanes(), obtenerClientes(), obtenerAjustes()]);
  const h = hoy();
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Planes</h1>
        <p className="text-sm text-gray-600">Lo que cambies aquí se ve en la página pública. El límite de productos se usa al cobrar y al aplicar el límite en la tienda de cada cliente.</p>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        {planes.map((p) => {
          const usan = clientes.filter((c) => c.plan_id === p.id).length;
          return (
            <section key={p.id} className={`tarjeta border-t-8 ${COLOR_PLAN[p.color].borde}`}>
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold">{p.nombre} {!p.visible && <span className="text-xs font-normal text-gray-500">(oculto)</span>}</h2>
                  <p className="text-sm text-gray-500">{lempiras(p.precio_mensual)}/mes · {p.limite_productos.toLocaleString("es-HN")} productos · {usan} cliente(s) · {p.con_publicidad ? "con publicidad" : "sin publicidad"}</p>
                  {(() => {
                    const usd = p.fs_plan_id ? PRECIOS_USD[p.fs_plan_id] : undefined;
                    return usd ? (
                      <p className="text-sm font-semibold text-green-700">En línea (Freemius): {dolares(usd.mensual)}/mes · {dolares(usd.anual)}/año</p>
                    ) : (
                      <p className="text-xs text-gray-500">No se vende en línea (sin plan de Freemius)</p>
                    );
                  })()}
                  {ajustes.descuento_anual > 0 && (
                    <p className="text-sm text-gray-500">Anual: {lempiras(precioAnual(p.precio_mensual, ajustes.descuento_anual))} (-{ajustes.descuento_anual} %)</p>
                  )}
                  {(() => {
                    const promo = promoInstalacion(p, ajustes.precio_instalacion, h);
                    if (promo) {
                      return (
                        <p className="mt-1 inline-block rounded-full bg-yellow-200 px-2 py-0.5 text-xs font-bold text-yellow-900">
                          Promoción activa: instalación {promo.ahora === 0 ? "GRATIS" : lempiras(promo.ahora)} (-{promo.porcentaje} %){promo.hasta ? ` hasta el ${fechaCorta(promo.hasta)}` : ""}
                        </p>
                      );
                    }
                    if (p.promo_activa && p.promo_hasta && p.promo_hasta < h) {
                      return <p className="mt-1 inline-block rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-700">Promoción terminada el {fechaCorta(p.promo_hasta)}</p>;
                    }
                    return null;
                  })()}
                </div>
                <BotonAccion accion={eliminarPlan.bind(null, p.id)} confirmacion={`¿Eliminar el plan “${p.nombre}”?`}>Eliminar</BotonAccion>
              </div>
              <Formulario accion={guardarPlan} boton="Guardar plan">
                <CamposPlan plan={p} instalacion={ajustes.precio_instalacion} />
              </Formulario>
            </section>
          );
        })}
        <section className="tarjeta border-2 border-dashed">
          <h2 className="mb-3 text-lg font-bold">Crear plan nuevo</h2>
          <Formulario accion={guardarPlan} boton="Crear plan" limpiar>
            <CamposPlan instalacion={ajustes.precio_instalacion} />
          </Formulario>
        </section>
      </div>
    </div>
  );
}
