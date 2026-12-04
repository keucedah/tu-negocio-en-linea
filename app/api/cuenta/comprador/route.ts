// App para todos (3.5): datos del comprador.
//   POST (sin sesión): crea la cuenta del comprador con sus datos de entrega. Después la App inicia sesión.
//   PUT  (con sesión): guarda o cambia los datos de entrega de la cuenta.
import { NextResponse } from "next/server";
import { guardarComprador, registrarComprador, usuarioDeToken, type DatosComprador } from "@/lib/cuentas/cuenta";

export const dynamic = "force-dynamic";

async function leer(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const j = await req.json();
    return j && typeof j === "object" ? (j as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const datos = (j: Record<string, unknown>): DatosComprador => ({
  nombres: String(j.nombres ?? ""),
  apellidos: String(j.apellidos ?? ""),
  codigo_pais: String(j.codigo_pais ?? "504"),
  celular: String(j.celular ?? ""),
  departamento_id: Number(j.departamento_id) || null,
  municipio_id: Number(j.municipio_id) || null,
  region: String(j.region ?? ""),
  ciudad: String(j.ciudad ?? ""),
  aldea: String(j.aldea ?? ""),
  direccion: String(j.direccion ?? ""),
  referencia: String(j.referencia ?? ""),
});

export async function POST(req: Request) {
  const j = await leer(req);
  if (!j) return NextResponse.json({ ok: false, mensaje: "Datos no válidos." }, { status: 400 });
  if (j.sitio_web) return NextResponse.json({ ok: false, mensaje: "No se pudo registrar." }, { status: 400 });
  const r = await registrarComprador(String(j.correo ?? ""), String(j.clave ?? ""), String(j.clave2 ?? ""), datos(j));
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}

export async function PUT(req: Request) {
  const u = await usuarioDeToken(req);
  if (!u) return NextResponse.json({ ok: false, mensaje: "Tu sesión terminó. Vuelve a iniciar sesión." }, { status: 401 });
  const j = await leer(req);
  if (!j) return NextResponse.json({ ok: false, mensaje: "Datos no válidos." }, { status: 400 });
  const r = await guardarComprador(u, datos(j));
  return NextResponse.json(r, { status: r.ok ? 200 : 400 });
}
