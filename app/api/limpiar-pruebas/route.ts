// Limpieza diaria (3.4.1): borra las tiendas que se registraron solas y no pagaron en DIAS_PRUEBA días,
// con sus productos, categorías, imágenes, su ficha de cliente y su cuenta.
// La llama Vercel Cron una vez al día (vercel.json) con la cabecera Authorization: Bearer CRON_SECRET.
import { NextResponse } from "next/server";
import { crearClienteServicio } from "@/lib/supabase/servicio";
import { servicioConfigurado } from "@/lib/config";
import { DIAS_PRUEBA } from "@/lib/prueba";
import { refrescarCache } from "@/lib/cache";

export const dynamic = "force-dynamic";

const BUCKET = "imagenes";
type Sb = ReturnType<typeof crearClienteServicio>;

/** Todas las imágenes de la carpeta de la tienda ("12/…"), también las de subcarpetas. */
async function imagenesDe(sb: Sb, carpeta: string, nivel = 0): Promise<string[]> {
  const rutas: string[] = [];
  for (let offset = 0; offset < 5000; offset += 1000) {
    const { data } = await sb.storage.from(BUCKET).list(carpeta, { limit: 1000, offset });
    if (!data?.length) break;
    for (const o of data) {
      const ruta = `${carpeta}/${o.name}`;
      if (o.id) rutas.push(ruta); // archivo
      else if (nivel < 3) rutas.push(...(await imagenesDe(sb, ruta, nivel + 1))); // subcarpeta
    }
    if (data.length < 1000) break;
  }
  return rutas;
}

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET ?? "";
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  if (!servicioConfigurado) return NextResponse.json({ ok: false, mensaje: "Falta SUPABASE_SERVICE_ROLE_KEY" }, { status: 503 });

  const sb = crearClienteServicio();
  const limite = new Date(Date.now() - DIAS_PRUEBA * 24 * 3600 * 1000).toISOString();
  // Solo las que se registraron solas, nunca tuvieron licencia de Freemius, no tienen plan y siguen suspendidas.
  const { data: vencidas, error } = await sb
    .from("clientes")
    .select("id, tienda_id, negocio")
    .eq("registro_propio", true)
    .is("fs_license_id", null)
    .is("plan_id", null)
    .eq("estado", "suspendido")
    .lt("creado_en", limite)
    .limit(50);
  if (error) return NextResponse.json({ ok: false, mensaje: error.message }, { status: 500 });

  const borradas: string[] = [];
  for (const c of vencidas ?? []) {
    if (c.tienda_id) {
      const { data: duenos } = await sb.from("tienda_admins").select("user_id").eq("tienda_id", c.tienda_id);
      const fotos = await imagenesDe(sb, String(c.tienda_id));
      for (let i = 0; i < fotos.length; i += 100) await sb.storage.from(BUCKET).remove(fotos.slice(i, i + 100));
      // Borrar la tienda borra también sus productos, categorías y dueños (on delete cascade)
      await sb.from("tiendas").delete().eq("id", c.tienda_id);
      // La cuenta se borra solo si no administra otra tienda ni es administrador de la plataforma
      for (const d of duenos ?? []) {
        const [{ count: otras }, { count: admin }] = await Promise.all([
          sb.from("tienda_admins").select("tienda_id", { count: "exact", head: true }).eq("user_id", d.user_id),
          sb.from("panel_admins").select("user_id", { count: "exact", head: true }).eq("user_id", d.user_id),
        ]);
        if (!otras && !admin) await sb.auth.admin.deleteUser(d.user_id);
      }
    }
    await sb.from("clientes").delete().eq("id", c.id);
    borradas.push(c.negocio);
  }
  if (borradas.length) refrescarCache();
  return NextResponse.json({ ok: true, borradas: borradas.length });
}
