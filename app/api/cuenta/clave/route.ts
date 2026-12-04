// App para todos (3.5): cambiar la contraseña ({ actual, nueva, nueva2 }).
import { NextResponse } from "next/server";
import { cambiarClave, usuarioDeToken } from "@/lib/cuentas/cuenta";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const u = await usuarioDeToken(req);
  if (!u) return NextResponse.json({ ok: false, mensaje: "Tu sesión terminó. Vuelve a iniciar sesión." }, { status: 401 });
  let j: Record<string, unknown>;
  try {
    j = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, mensaje: "Datos no válidos." }, { status: 400 });
  }
  const r = await cambiarClave(u, String(j.actual ?? ""), String(j.nueva ?? ""), String(j.nueva2 ?? ""));
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
