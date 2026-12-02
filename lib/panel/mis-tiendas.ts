// Tiendas de un usuario (dueño), para mandarlo a su panel cuando entra por el login general. Solo servidor.
import { crearClienteServicio } from "../supabase/servicio";
import { servicioConfigurado } from "../config";

export type MiTienda = { slug: string; nombre_tienda: string };

export async function tiendasDeUsuario(userId: string): Promise<MiTienda[]> {
  if (!servicioConfigurado) return [];
  const sb = crearClienteServicio();
  const { data: filas } = await sb.from("tienda_admins").select("tienda_id").eq("user_id", userId).returns<{ tienda_id: number }[]>();
  const ids = (filas ?? []).map((f) => f.tienda_id);
  if (!ids.length) return [];
  const { data } = await sb.from("tiendas").select("slug, nombre_tienda").in("id", ids).order("nombre_tienda").returns<MiTienda[]>();
  return data ?? [];
}

export async function esAdminPanel(userId: string): Promise<boolean> {
  if (!servicioConfigurado) return false;
  const { data } = await crearClienteServicio().from("panel_admins").select("user_id").eq("user_id", userId).maybeSingle();
  return Boolean(data);
}
