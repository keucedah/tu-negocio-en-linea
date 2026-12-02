// Limpieza diaria (3.4.1): borra las tiendas que se registraron solas y no pagaron en DIAS_PRUEBA días,
// con sus productos, categorías, imágenes, su ficha de cliente y su cuenta.
// La llama Vercel Cron una vez al día (vercel.json) con la cabecera Authorization: Bearer CRON_SECRET.
import { NextResponse } from "next/server";
import { crearClienteServicio } from "@/lib/supabase/servicio";
import { servicioConfigurado } from "@/lib/config";
import { DIAS_PRUEBA } from "@/lib/prueba";
import { refrescarCache } from "@/lib/cache";
import { borrarTiendaCompleta } from "@/lib/panel/tiendas";

export const dynamic = "force-dynamic";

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
    if (c.tienda_id) await borrarTiendaCompleta(c.tienda_id);
    await sb.from("clientes").delete().eq("id", c.id);
    borradas.push(c.negocio);
  }
  if (borradas.length) refrescarCache();
  return NextResponse.json({ ok: true, borradas: borradas.length });
}
