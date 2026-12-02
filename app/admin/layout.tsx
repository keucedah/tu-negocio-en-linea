import Link from "next/link";
import MenuAdmin from "@/components/panel/MenuAdmin";
import { Simbolo } from "@/components/Marca";
import { cerrarSesion } from "@/app/entrar/acciones";
import CierreInactividad from "@/components/CierreInactividad";
import { obtenerAdminPanel } from "@/lib/supabase/server";
import { obtenerAjustes, obtenerSolicitudes } from "@/lib/panel/datos";
import { supabaseConfigurado } from "@/lib/config";
import { redirect } from "next/navigation";
import { tiendasDeUsuario } from "@/lib/panel/mis-tiendas";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panel de la plataforma", robots: { index: false } };

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  let correo = "modo demostración";
  if (supabaseConfigurado) {
    const { user, esAdmin } = await obtenerAdminPanel();
    if (!user) redirect("/entrar");
    if (!esAdmin) {
      // Dueño de tienda que entró por aquí: a su tienda
      const tiendas = await tiendasDeUsuario(user.id);
      if (tiendas.length === 1) redirect(`/${tiendas[0].slug}/admin`);
      if (tiendas.length > 1) {
        return (
          <div className="mx-auto max-w-lg px-4 py-16 text-center">
            <h1 className="text-xl font-bold">Elige tu tienda</h1>
            <ul className="mt-4 space-y-2">
              {tiendas.map((t) => (
                <li key={t.slug}>
                  <Link href={`/${t.slug}/admin`} className="boton-primario w-full">{t.nombre_tienda}</Link>
                </li>
              ))}
            </ul>
            <form action={cerrarSesion} className="mt-4">
              <button className="boton-secundario">Cerrar sesión</button>
            </form>
          </div>
        );
      }
      return (
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <h1 className="text-xl font-bold">Sin permisos de administrador</h1>
          <p className="mt-2 text-gray-600">
            Esta cuenta no es administradora de la plataforma ni dueña de ninguna tienda. Si tienes una tienda, entra con el correo con que la registraste.
          </p>
          <form action={cerrarSesion} className="mt-4">
            <button className="boton-secundario">Cerrar sesión</button>
          </form>
        </div>
      );
    }
    correo = user.email ?? "";
  }
  const [solicitudes, ajustes] = await Promise.all([obtenerSolicitudes(), obtenerAjustes()]);
  const pendientes = solicitudes.filter((s) => !s.atendida).length;

  return (
    <div className="min-h-screen bg-gray-50 print:bg-white">
      <header className="bg-marino-900 text-white print:hidden">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-3 py-3">
            <Link href="/admin" className="flex items-center gap-2">
              <Simbolo className="h-10 w-10 shrink-0" />
              <div>
                <p className="font-bold leading-tight">{ajustes.nombre_negocio}</p>
                <p className="text-xs text-gray-300">{correo}</p>
              </div>
            </Link>
            <div className="flex gap-2">
              <Link href="/" className="boton border border-white/20 text-white hover:bg-white/10">Ver página</Link>
              <form action={cerrarSesion}>
                <button className="boton border border-white/20 text-white hover:bg-white/10">Cerrar sesión</button>
              </form>
            </div>
          </div>
          <MenuAdmin pendientes={pendientes} />
        </div>
      </header>
      {!supabaseConfigurado && (
        <p className="bg-yellow-100 px-4 py-2 text-center text-sm text-yellow-900 print:hidden">
          Modo demostración: estos clientes son de ejemplo y los cambios no se guardan. Conecta Supabase siguiendo el manual.
        </p>
      )}
      <main className="mx-auto max-w-6xl px-4 py-6 print:max-w-none print:p-0">{children}</main>
      <CierreInactividad accion={cerrarSesion} />
    </div>
  );
}
