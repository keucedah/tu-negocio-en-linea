import Link from "next/link";
import BotonAccion from "@/components/panel/BotonAccion";
import BotonImprimir from "@/components/panel/BotonImprimir";
import { traerPagos } from "@/app/admin/acciones-freemius";
import VerificarFreemius from "@/components/panel/VerificarFreemius";
import { obtenerClientes, obtenerPlanes } from "@/lib/panel/datos";
import { CICLO, fechaHn, leerFiltrosInforme, pagosDelInforme } from "@/lib/panel/informe-freemius";
import { NOMBRE_TIPO, TIPOS_DEVOLUCION, resumirPagos, type FilaPagoFs } from "@/lib/pagos-freemius";
import { dolares } from "@/lib/dolares";
import { FREEMIUS_PLAN_INSTALACION, freemiusConfigurado } from "@/lib/config";
import { fechaCorta } from "@/lib/negocio";

export const dynamic = "force-dynamic";

const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

function Dato({ titulo, valor, nota, color = "" }: { titulo: string; valor: string; nota?: string; color?: string }) {
  return (
    <div className="tarjeta">
      <p className="text-xs font-semibold uppercase text-gray-500">{titulo}</p>
      <p className={`text-2xl font-black ${color}`}>{valor}</p>
      {nota && <p className="text-xs text-gray-500">{nota}</p>}
    </div>
  );
}

export default async function PagosEnLinea({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const f = leerFiltrosInforme(await searchParams);
  const [datos, clientes, planes] = await Promise.all([pagosDelInforme(f), obtenerClientes(), obtenerPlanes()]);
  if (!datos) return null;
  const { pagos, falta, ocultos } = datos;

  const cliente = new Map(clientes.map((c) => [c.id, c.negocio]));
  const nombrePlan = (p: Pick<FilaPagoFs, "fs_plan_id" | "plan_nombre">) =>
    String(p.fs_plan_id) === FREEMIUS_PLAN_INSTALACION
      ? "Te la terminamos"
      : planes.find((x) => x.fs_plan_id && x.fs_plan_id === p.fs_plan_id)?.nombre ?? (p.plan_nombre || "—");
  const opcionesPlan = [
    ...planes.filter((p) => p.fs_plan_id).map((p) => ({ id: String(p.fs_plan_id), nombre: p.nombre })),
    { id: FREEMIUS_PLAN_INSTALACION, nombre: "Te la terminamos" },
  ];

  const total = resumirPagos(pagos);

  // Por plan y por mes
  const porPlan = new Map<string, FilaPagoFs[]>();
  const porMes = new Map<string, FilaPagoFs[]>();
  for (const p of pagos) {
    const k = nombrePlan(p);
    porPlan.set(k, [...(porPlan.get(k) ?? []), p]);
    const m = fechaHn(p.fecha).slice(0, 7);
    porMes.set(m, [...(porMes.get(m) ?? []), p]);
  }

  const qs = new URLSearchParams({ f: "1", desde: f.desde, hasta: f.hasta, ...(f.plan ? { plan: f.plan } : {}), ...(f.pruebas ? { pruebas: "1" } : {}) });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Pagos en línea (Freemius)</h1>
          <p className="text-sm text-gray-500">
            Del {fechaCorta(f.desde)} al {fechaCorta(f.hasta)} · montos en dólares (USD), sin impuestos ni comisiones
            {f.pruebas ? " · incluye pagos de prueba" : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <a href={`/admin/pagos-en-linea/csv?${qs}`} className="boton-secundario">Descargar Excel (CSV)</a>
          <BotonImprimir texto="Imprimir / PDF" className="boton-secundario" />
        </div>
      </div>

      {falta && (
        <p className="tarjeta bg-amber-50 text-amber-900">
          Falta ejecutar en Supabase el archivo <b>supabase/actualizacion-3.4.2-pagos-freemius.sql</b>.
        </p>
      )}

      <form className="tarjeta grid gap-3 sm:grid-cols-5 print:hidden" action="/admin/pagos-en-linea">
        <input type="hidden" name="f" value="1" />
        <label className="block">
          <span className="etiqueta">Desde</span>
          <input type="date" name="desde" defaultValue={f.desde} className="campo" />
        </label>
        <label className="block">
          <span className="etiqueta">Hasta</span>
          <input type="date" name="hasta" defaultValue={f.hasta} className="campo" />
        </label>
        <label className="block">
          <span className="etiqueta">Plan</span>
          <select name="plan" defaultValue={f.plan} className="campo">
            <option value="">Todos</option>
            {opcionesPlan.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <input type="checkbox" name="pruebas" value="1" defaultChecked={f.pruebas} className="h-4 w-4" />
          Incluir pagos de prueba
        </label>
        <div className="flex items-end">
          <button className="boton-primario w-full">Ver informe</button>
        </div>
      </form>

      {ocultos > 0 && (
        <p className="tarjeta bg-blue-50 text-sm text-blue-900 print:hidden">
          Hay <b>{ocultos}</b> pago(s) de prueba (sandbox) en estas fechas que no se cuentan.{" "}
          <Link href={`/admin/pagos-en-linea?${new URLSearchParams({ f: "1", desde: f.desde, hasta: f.hasta, ...(f.plan ? { plan: f.plan } : {}), pruebas: "1" })}`} className="font-semibold underline">
            Verlos
          </Link>
        </p>
      )}

      <VerificarFreemius />

      {freemiusConfigurado && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600 print:hidden">
          Los pagos llegan solos por el webhook. Si falta alguno:
          <BotonAccion accion={traerPagos.bind(null, f.desde, f.hasta)} className="boton-secundario py-1.5 text-sm" mostrarExito>
            Traer pagos de Freemius de estas fechas
          </BotonAccion>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Dato titulo="Cobrado" valor={dolares(total.cobrado)} nota={`${total.cobros} cobros: ${total.nuevos} nuevos, ${total.renovaciones} renovaciones`} color="text-green-700" />
        <Dato titulo="Reembolsos y contracargos" valor={dolares(total.devuelto)} nota={`${total.devoluciones} devoluciones${total.disputas ? ` · ${total.disputas} disputas abiertas` : ""}`} color="text-red-700" />
        <Dato titulo="Neto" valor={dolares(total.neto)} nota="Cobrado menos devoluciones" />
        <Dato titulo="Clientes que pagaron" valor={String(new Set(pagos.filter((p) => p.tipo === "payment").map((p) => p.license_id)).size)} nota="Licencias distintas" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="tarjeta">
          <h2 className="mb-2 text-lg font-bold">Por plan</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500">
              <tr><th className="py-1">Plan</th><th>Cobros</th><th className="text-right">Cobrado</th><th className="text-right">Devuelto</th><th className="text-right">Neto</th></tr>
            </thead>
            <tbody className="divide-y">
              {[...porPlan.entries()].map(([plan, lista]) => {
                const t = resumirPagos(lista);
                return (
                  <tr key={plan}>
                    <td className="py-1.5 font-semibold">{plan}</td><td>{t.cobros}</td>
                    <td className="text-right">{dolares(t.cobrado)}</td><td className="text-right text-red-700">{dolares(t.devuelto)}</td>
                    <td className="text-right font-semibold">{dolares(t.neto)}</td>
                  </tr>
                );
              })}
              {pagos.length === 0 && <tr><td colSpan={5} className="py-3 text-gray-500">Sin pagos en estas fechas.</td></tr>}
            </tbody>
          </table>
        </section>
        <section className="tarjeta">
          <h2 className="mb-2 text-lg font-bold">Por mes</h2>
          <table className="w-full text-sm">
            <thead className="text-left text-gray-500">
              <tr><th className="py-1">Mes</th><th>Cobros</th><th className="text-right">Cobrado</th><th className="text-right">Devuelto</th><th className="text-right">Neto</th></tr>
            </thead>
            <tbody className="divide-y">
              {[...porMes.entries()].map(([mes, lista]) => {
                const t = resumirPagos(lista);
                const [a, m] = mes.split("-").map(Number);
                return (
                  <tr key={mes}>
                    <td className="py-1.5 font-semibold">{MESES[m - 1]} {a}</td><td>{t.cobros}</td>
                    <td className="text-right">{dolares(t.cobrado)}</td><td className="text-right text-red-700">{dolares(t.devuelto)}</td>
                    <td className="text-right font-semibold">{dolares(t.neto)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      <section className="tarjeta overflow-x-auto">
        <h2 className="mb-2 text-lg font-bold">Detalle ({pagos.length})</h2>
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-gray-500">
            <tr><th className="py-1">Fecha</th><th>Cliente</th><th>Plan</th><th>Forma</th><th>Tipo</th><th className="text-right">Monto</th></tr>
          </thead>
          <tbody className="divide-y">
            {pagos.map((p) => (
              <tr key={p.id} className={p.sandbox ? "text-gray-400" : ""}>
                <td className="py-1.5 whitespace-nowrap">{fechaHn(p.fecha)}</td>
                <td>
                  {p.cliente_id ? (
                    <Link href={`/admin/clientes/${p.cliente_id}`} className="font-semibold hover:underline">{cliente.get(p.cliente_id) ?? "Cliente"}</Link>
                  ) : (
                    <span>{p.correo || "—"}</span>
                  )}
                </td>
                <td>{nombrePlan(p)}</td>
                <td>{CICLO[String(p.ciclo)] ?? "—"}{p.renovacion ? " · renovación" : ""}</td>
                <td className={TIPOS_DEVOLUCION.has(p.tipo) ? "font-semibold text-red-700" : ""}>
                  {NOMBRE_TIPO[p.tipo] ?? p.tipo}{p.sandbox ? " (prueba)" : ""}
                </td>
                <td className={`text-right font-semibold ${TIPOS_DEVOLUCION.has(p.tipo) ? "text-red-700" : ""}`}>
                  {TIPOS_DEVOLUCION.has(p.tipo) ? "−" : ""}{dolares(p.monto)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
