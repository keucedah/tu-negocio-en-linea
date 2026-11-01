/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { notFound } from "next/navigation";
import BotonAccion from "@/components/panel/BotonAccion";
import BotonCopiar from "@/components/panel/BotonCopiar";
import FormularioComisionista from "@/components/panel/FormularioComisionista";
import { CarnetFrente, CarnetReverso } from "@/components/panel/Carnet";
import { eliminarComisionista, nuevoQrComisionista } from "@/app/admin/acciones-comisionistas";
import { enlaceVerificar, obtenerComisionista } from "@/lib/panel/comisionistas";
import { obtenerAjustes } from "@/lib/panel/datos";
import { enlaceWhatsApp, fechaCorta, hoy } from "@/lib/negocio";
import { formatearCelular, numeroWhatsApp } from "@/lib/telefono";
import { urlSitio } from "@/lib/url";
import { qrSvg } from "@/lib/qr";

export default async function FichaComisionista({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ nuevo?: string }> }) {
  const [{ id }, { nuevo }] = await Promise.all([params, searchParams]);
  const [c, ajustes, sitio] = await Promise.all([obtenerComisionista(Number(id)), obtenerAjustes(), urlSitio()]);
  if (!c) notFound();
  const enlace = enlaceVerificar(sitio, c.token);
  const qr = await qrSvg(enlace);
  const numero = numeroWhatsApp(c.codigo_pais, c.celular);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin/comisionistas" className="text-sm text-gray-500 hover:underline">← Volver a comisionistas</Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-4">
            <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl bg-gray-100">
              {c.foto_url ? <img src={c.foto_url} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-3xl">🙂</span>}
            </div>
            <div>
              <h1 className="text-2xl font-bold">{c.nombre}</h1>
              <p className="text-gray-600">{[c.codigo, formatearCelular(c.codigo_pais, c.celular), c.zona].filter(Boolean).join(" · ")}</p>
              <span className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${c.activo ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>
                {c.activo ? "Activo · carnet válido" : "Dado de baja · carnet NO válido"}
              </span>
            </div>
          </div>
          <BotonAccion
            accion={eliminarComisionista.bind(null, c.id)}
            confirmacion={`¿Eliminar a ${c.nombre}? Esto no se puede deshacer y su carnet dirá “no encontrado”. Si solo dejó de trabajar, mejor desmarca “Activo”.`}
            className="boton-peligro"
          >
            Eliminar
          </BotonAccion>
        </div>
        {nuevo && (
          <p className="mt-3 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">
            Comisionista agregado con el código {c.codigo}. Ya puedes imprimir su carnet.
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <section className="tarjeta space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold">Carnet</h2>
              <Link href={`/admin/comisionistas/${c.id}/carnet`} className="boton-primario">Imprimir carnet</Link>
            </div>
            <div className="flex flex-wrap justify-center gap-3 overflow-x-auto rounded-xl bg-gray-100 p-3 max-sm:[zoom:0.85]">
              <CarnetFrente c={c} negocio={ajustes.nombre_negocio} />
              <CarnetReverso c={c} negocio={ajustes.nombre_negocio} qr={qr} contacto={formatearCelular(ajustes.codigo_pais, ajustes.celular)} emitido={fechaCorta(hoy())} />
            </div>
            <div>
              <p className="text-sm text-gray-600">El QR abre esta página, donde se ve si está autorizado:</p>
              <p className="mt-1 break-all rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs">{enlace}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <BotonCopiar texto={enlace} etiqueta="Copiar enlace" />
                <a href={enlace} target="_blank" rel="noopener noreferrer" className="boton-secundario">Abrir</a>
                {numero && (
                  <a
                    href={enlaceWhatsApp(c.codigo_pais, c.celular, `Hola ${c.nombre}, le saluda ${ajustes.nombre_negocio}. Este es el enlace de verificación de su carnet de comisionista (${c.codigo}): ${enlace}`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="boton-whatsapp"
                  >
                    Enviarle el enlace
                  </a>
                )}
                <BotonAccion
                  accion={nuevoQrComisionista.bind(null, c.id)}
                  confirmacion="¿Crear un QR nuevo? El carnet impreso que tiene ahora dejará de ser válido."
                  className="text-sm font-medium text-gray-600 hover:underline"
                >
                  Crear QR nuevo (carnet perdido)
                </BotonAccion>
              </div>
            </div>
          </section>
          {c.direccion && (
            <section className="tarjeta text-sm">
              <h2 className="mb-1 text-lg font-bold">Dirección</h2>
              <p className="text-gray-700">{c.direccion}</p>
            </section>
          )}
        </div>

        <section className="tarjeta min-w-0 lg:self-start">
          <h2 className="mb-3 text-lg font-bold">Datos del comisionista</h2>
          <FormularioComisionista comisionista={c} />
        </section>
      </div>
    </div>
  );
}
