// App para todos (3.5): datos de la cuenta para el menú del usuario (GET) y eliminar la cuenta (DELETE).
// La App manda "Authorization: Bearer <token de su sesión de Supabase>".
import { NextResponse } from "next/server";
import { disponible, eliminarCuenta, leerCuenta, usuarioDeToken } from "@/lib/cuentas/cuenta";
import { urlSitio } from "@/lib/url";

export const dynamic = "force-dynamic";

const sinSesion = () => NextResponse.json({ ok: false, mensaje: "Tu sesión terminó. Vuelve a iniciar sesión." }, { status: 401 });

export async function GET(req: Request) {
  if (!disponible()) return NextResponse.json({ ok: false, mensaje: "No disponible." }, { status: 503 });
  const u = await usuarioDeToken(req);
  if (!u) return sinSesion();
  return NextResponse.json({ ok: true, cuenta: await leerCuenta(u, await urlSitio()) }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(req: Request) {
  const u = await usuarioDeToken(req);
  if (!u) return sinSesion();
  const r = await eliminarCuenta(u);
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
