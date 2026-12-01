// Enlace del correo de confirmación (3.4.1). Supabase ya confirmó el correo antes de mandar aquí.
// Si se abre en el mismo navegador del registro, entra directo a "Mi plan"; si no, pide entrar con la contraseña.
import { NextResponse, type NextRequest } from "next/server";
import { crearClienteServidor } from "@/lib/supabase/server";
import { validarSlug } from "@/lib/slug";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const slug = (url.searchParams.get("t") ?? "").toLowerCase();
  const code = url.searchParams.get("code");
  const base = validarSlug(slug) ? "" : `/${slug}`;
  const destino = (ruta: string) => NextResponse.redirect(new URL(ruta, url.origin));

  if (!base) return destino("/");
  if (code) {
    const supabase = await crearClienteServidor();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return destino(`${base}/admin?s=plan`);
  }
  return destino(`${base}/entrar?confirmado=1`);
}
