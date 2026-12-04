import { redirect } from "next/navigation";
import FiltroCompradores from "@/components/panel/FiltroCompradores";
import { leerFiltro, obtenerCompradores, rangoDe } from "@/lib/panel/compradores";
import { obtenerAdminPanel } from "@/lib/supabase/server";
import { servicioConfigurado, supabaseConfigurado } from "@/lib/config";
import { enlaceWhatsApp } from "@/lib/negocio";
import { formatearCelular } from "@/lib/telefono";

const fechaHora = new Intl.DateTimeFormat("es-HN", {
  timeZone: "America/Tegucigalpa",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** Compradores registrados en la App (sitio 3.5), con sus datos de entrega. */
export default async function Compradores({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // Esta página lee con la clave de servicio: se vuelve a confirmar que es administrador
  if (supabaseConfigurado) {
    const { user, esAdmin } = await obtenerAdminPanel();
    if (!user || !esAdmin) redirect("/entrar");
  }
  const p = await searchParams;
  const filtro = leerFiltro(p);
  const cargar = p.cargar === "1";
  const rango = cargar ? rangoDe(filtro) : null;
  const lista = rango && !("error" in rango) ? await obtenerCompradores(rango.desde, rango.hasta) : undefined;
  const anioActual = Number(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Tegucigalpa", year: "numeric" }).format(new Date()));

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Compradores</h1>
        <p className="text-sm text-gray-600">Personas que crearon su cuenta de comprador en la App, con sus datos de entrega.</p>
      </div>

      <FiltroCompradores inicial={filtro} anioActual={anioActual} />

      {!cargar && <p className="tarjeta text-gray-600">Elige el filtro y toca <b>Cargar compradores</b>.</p>}
      {rango && "error" in rango && <p className="tarjeta text-red-700">{rango.error}</p>}
      {cargar && lista === null && (
        <p className="tarjeta text-gray-600">
          {servicioConfigurado
            ? <>No se pudo leer la tabla de compradores. Revisa que ya ejecutaste <b>actualizacion-3.5.sql</b> en Supabase.</>
            : <>Falta la clave de servicio de Supabase (SUPABASE_SERVICE_ROLE_KEY) en Vercel.</>}
        </p>
      )}

      {lista && rango && !("error" in rango) && (
        <section className="tarjeta">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-bold">{rango.texto}</h2>
            <p className="font-semibold text-gray-700">
              {lista.length} {lista.length === 1 ? "comprador" : "compradores"}
            </p>
          </div>
          {lista.length === 0 ? (
            <p className="text-gray-600">No hay compradores registrados en esas fechas.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[56rem] text-left text-sm">
                <thead className="border-b text-xs uppercase text-gray-500">
                  <tr>
                    <th className="py-2 pr-3">Registro</th>
                    <th className="py-2 pr-3">Nombre</th>
                    <th className="py-2 pr-3">Contacto</th>
                    <th className="py-2 pr-3">Ubicación</th>
                    <th className="py-2 pr-3">Dirección y referencia</th>
                  </tr>
                </thead>
                <tbody className="divide-y align-top">
                  {lista.map((c) => {
                    const celular = formatearCelular(c.codigo_pais, c.celular);
                    const lugar = [c.aldea, c.ciudad, c.region, c.pais].map((x) => x.trim()).filter(Boolean).join(", ");
                    return (
                      <tr key={c.user_id}>
                        <td className="whitespace-nowrap py-2 pr-3 text-gray-600">{fechaHora.format(new Date(c.creado_en))}</td>
                        <td className="py-2 pr-3 font-semibold">{`${c.nombres} ${c.apellidos}`.trim()}</td>
                        <td className="py-2 pr-3">
                          {celular && (
                            <a href={enlaceWhatsApp(c.codigo_pais, c.celular, "")} target="_blank" rel="noreferrer" className="block text-green-700 hover:underline">
                              {celular}
                            </a>
                          )}
                          {c.correo && <a href={`mailto:${c.correo}`} className="block text-gray-600 hover:underline">{c.correo}</a>}
                        </td>
                        <td className="py-2 pr-3">{lugar || "—"}</td>
                        <td className="py-2 pr-3">
                          <p>{c.direccion || "—"}</p>
                          {c.referencia && <p className="text-xs text-gray-500">Ref.: {c.referencia}</p>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
