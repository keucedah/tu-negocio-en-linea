"use server";

// Registro de clientes nuevos en la página (3.4). Desde la 3.5 queda en el plan Gratis sin vencimiento
// (tienda pública, 5 productos) y pide también la ubicación completa y el logo.
// La lógica es la misma que usa la App para todos: lib/cuentas/vendedor.ts.
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { urlSitio } from "@/lib/url";
import { archivoDe } from "@/lib/imagenServidor";
import { registrarVendedor } from "@/lib/cuentas/vendedor";

/** Lo que escribió (menos las contraseñas), para no borrarle el formulario si hay un error. */
export type ValoresRegistro = Record<string, string>;
export type ResultadoRegistro = { ok: boolean; mensaje: string; valores?: ValoresRegistro } | null;

const texto = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

export async function registrarse(_prev: ResultadoRegistro, f: FormData): Promise<ResultadoRegistro> {
  if (texto(f, "sitio_web", 200)) return null; // campo trampa: solo lo llenan los robots

  const valores: ValoresRegistro = {};
  for (const k of ["negocio", "slug", "contacto", "codigo_pais", "celular", "correo", "departamento_id", "municipio_id", "region", "ciudad", "aldea"]) {
    valores[k] = texto(f, k, 120);
  }
  const sitio = await urlSitio();
  const r = await registrarVendedor(
    {
      negocio: valores.negocio,
      slug: valores.slug,
      contacto: valores.contacto,
      codigo_pais: valores.codigo_pais || "504",
      celular: valores.celular,
      correo: valores.correo,
      clave: String(f.get("clave") ?? ""),
      clave2: String(f.get("clave2") ?? ""),
      acepto: f.get("acepto") === "on",
      departamento_id: Number(valores.departamento_id) || null,
      municipio_id: Number(valores.municipio_id) || null,
      region: valores.region,
      ciudad: valores.ciudad,
      aldea: valores.aldea,
      logo: archivoDe(f, "logo"),
    },
    await crearClienteServidor(),
    (slug) => `${sitio}/registro/confirmar?t=${encodeURIComponent(slug)}`,
  );
  if (!r.ok) return { ok: false, mensaje: r.mensaje, valores };

  // Sin confirmación de correo en Supabase: ya tiene sesión y pasa directo a su panel.
  if (r.conSesion) redirect(`/${r.slug}/admin`);
  return {
    ok: true,
    mensaje: `¡Listo! Tu tienda ya está creada en el plan Gratis. Te enviamos un correo a ${valores.correo.toLowerCase()}: abre el enlace para confirmar tu cuenta y entrar a tu tienda. Si no lo ves, revisa la carpeta de spam.${r.avisoLogo ? ` (${r.avisoLogo} Puedes subirlo después en “Datos y categorías”.)` : ""}`,
  };
}
