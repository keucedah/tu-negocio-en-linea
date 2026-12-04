// App para todos (3.5): Configuración del vendedor: nombre de la tienda y logo (multipart/form-data).
//   nombre (opcional), logo (archivo, opcional), quitar_logo=1 (opcional)
import { NextResponse } from "next/server";
import { cambiarNegocio, usuarioDeToken } from "@/lib/cuentas/cuenta";
import { archivoDe } from "@/lib/imagenServidor";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const u = await usuarioDeToken(req);
  if (!u) return NextResponse.json({ ok: false, mensaje: "Tu sesión terminó. Vuelve a iniciar sesión." }, { status: 401 });
  let f: FormData;
  try {
    f = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, mensaje: "No se recibieron los datos." }, { status: 400 });
  }
  const nombre = f.has("nombre") ? String(f.get("nombre") ?? "") : null;
  const r = await cambiarNegocio(u, nombre, archivoDe(f, "logo"), ["1", "on", "true"].includes(String(f.get("quitar_logo") ?? "")));
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
