/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Simbolo } from "@/components/Marca";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/config";
import { obtenerAjustes } from "@/lib/panel/datos";
import { comisionistasDemo } from "@/lib/panel/comisionistas";
import { fechaCorta } from "@/lib/negocio";
import { numeroWhatsApp } from "@/lib/telefono";

// Lo que abre el QR del carnet de un comisionista (3.2). Siempre se lee al momento: si lo das de baja, se nota enseguida.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Verificar comisionista", robots: { index: false, follow: false }, referrer: "no-referrer" };

type Datos = { codigo: string; nombre: string; foto_url: string | null; zona: string; activo: boolean; desde: string | null };

async function buscar(token: string): Promise<Datos | null> {
  if (!supabaseConfigurado) {
    const c = comisionistasDemo.find((x) => x.token === token);
    return c ? { codigo: c.codigo, nombre: c.nombre, foto_url: c.foto_url, zona: c.zona, activo: c.activo, desde: c.creado_en.slice(0, 10) } : null;
  }
  const { data } = await crearClientePublico().rpc("comisionista_por_token", { p_token: token });
  return (data as Datos[] | null)?.[0] ?? null;
}

export default async function VerificarComisionista({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) notFound();
  const [c, ajustes] = await Promise.all([buscar(token), obtenerAjustes()]);
  const admin = numeroWhatsApp(ajustes.codigo_pais, ajustes.celular);
  const ahora = new Date().toLocaleString("es-HN", { timeZone: "America/Tegucigalpa", dateStyle: "long", timeStyle: "short" });
  const preguntar = (texto: string) => admin && `https://wa.me/${admin}?text=${encodeURIComponent(texto)}`;

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-marino-900 px-4 py-3 text-white">
        <div className="mx-auto flex max-w-md items-center gap-2">
          <Simbolo className="h-9 w-9 shrink-0" />
          <div>
            <p className="font-bold leading-tight">{ajustes.nombre_negocio}</p>
            <p className="text-xs text-gray-300">Verificación de comisionista</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-md space-y-4 px-4 py-6">
        {!c ? (
          <section className="rounded-2xl bg-red-100 p-6 text-center text-red-900">
            <p className="text-5xl">✕</p>
            <p className="mt-2 text-2xl font-black">Carnet no válido</p>
            <p className="mt-1 text-sm">Este código no corresponde a ningún comisionista de {ajustes.nombre_negocio}. No le entregues dinero ni datos.</p>
          </section>
        ) : (
          <>
            <section className={`rounded-2xl p-5 text-center ${c.activo ? "bg-green-100 text-green-900" : "bg-red-100 text-red-900"}`}>
              <p className="text-5xl">{c.activo ? "✓" : "✕"}</p>
              <p className="mt-1 text-2xl font-black">{c.activo ? "Comisionista autorizado" : "NO autorizado"}</p>
              <p className="mt-1 text-sm">
                {c.activo
                  ? `Trabaja con ${ajustes.nombre_negocio} y su carnet es válido hoy.`
                  : `Esta persona ya no trabaja con ${ajustes.nombre_negocio}. Su carnet no es válido.`}
              </p>
            </section>
            <section className="tarjeta text-center">
              <div className="mx-auto h-32 w-28 overflow-hidden rounded-xl bg-gray-100 shadow ring-4 ring-white">
                {c.foto_url ? <img src={c.foto_url} alt={c.nombre} className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-5xl">🙂</span>}
              </div>
              <h1 className="mt-3 text-2xl font-black">{c.nombre}</h1>
              <p className="text-gray-600">Código {c.codigo}</p>
              {c.zona && <p className="text-sm text-gray-500">Zona: {c.zona}</p>}
              {c.desde && <p className="mt-1 text-xs text-gray-500">Comisionista desde el {fechaCorta(c.desde)}</p>}
              <p className="mt-3 text-sm text-gray-600">Compara la foto con la persona que tienes enfrente.</p>
            </section>
          </>
        )}
        <section className="rounded-2xl bg-yellow-50 p-4 text-sm text-yellow-900">
          <b>Importante:</b> los comisionistas no reciben dinero. Los pagos se hacen solo a {ajustes.nombre_negocio}
          {admin ? ", y te enviamos los datos para pagar por WhatsApp." : "."}
        </section>
        {admin && (
          <a
            href={preguntar(c ? `Hola, quiero confirmar al comisionista ${c.nombre} (${c.codigo}).` : "Hola, me mostraron un carnet de comisionista que no aparece como válido.") || "#"}
            target="_blank"
            rel="noopener noreferrer"
            className="boton-whatsapp w-full py-3 text-center text-base"
          >
            Confirmar por WhatsApp
          </a>
        )}
        <p className="text-center text-xs text-gray-500">Consultado el {ahora}</p>
      </main>
    </div>
  );
}
