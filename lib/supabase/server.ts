import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/config";

export async function crearClienteServidor() {
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: el middleware se encarga de refrescar la sesión.
        }
      },
    },
  });
}

type Supabase = Awaited<ReturnType<typeof crearClienteServidor>>;
export type UsuarioSesion = { id: string; email: string | null };

/**
 * Sesión y permiso en un solo viaje (3.2): la sesión se revisa con getClaims (sin ir al servidor de Auth
 * cuando el proyecto usa llaves de firma nuevas) y, al mismo tiempo, la base de datos dice si es administrador.
 * La base de datos valida el token por su cuenta, así que el permiso sigue siendo seguro.
 */
async function sesionConPermiso(supabase: Supabase, permiso: () => PromiseLike<{ data: unknown }>) {
  let [{ data }, { data: esAdmin }] = await Promise.all([supabase.auth.getClaims(), permiso()]);
  const claims = data?.claims;
  if (!claims?.sub) return { supabase, user: null, esAdmin: false };
  // Si la sesión se renovó justo en ese momento, se pregunta otra vez con el token nuevo
  if (esAdmin !== true) ({ data: esAdmin } = await permiso());
  const user: UsuarioSesion = { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
  return { supabase, user, esAdmin: esAdmin === true };
}

/** Usuario con sesión y si es administrador de la plataforma (tu panel de clientes). Una vez por visita. */
export const obtenerAdminPanel = cache(async () => {
  const supabase = await crearClienteServidor();
  return sesionConPermiso(supabase, () => supabase.rpc("es_admin_panel"));
});

/** Usuario con sesión y si puede administrar esta tienda (es su dueño o es administrador de la plataforma). */
export const obtenerAdminTienda = cache(async (tiendaId: number) => {
  const supabase = await crearClienteServidor();
  return sesionConPermiso(supabase, () => supabase.rpc("es_admin_tienda", { t: tiendaId }));
});
