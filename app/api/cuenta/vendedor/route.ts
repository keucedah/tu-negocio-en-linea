// App para todos (3.5): registro de vendedor (multipart/form-data, con el logo opcional en "logo").
// Mismos datos y mismas reglas que la página /registro.
import { NextResponse } from "next/server";
import { registrarVendedor } from "@/lib/cuentas/vendedor";
import { clientePublicoSinSesion } from "@/lib/cuentas/cuenta";
import { archivoDe } from "@/lib/imagenServidor";
import { urlSitio } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let f: FormData;
  try {
    f = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, mensaje: "No se recibieron los datos. Si el logo es muy pesado, prueba con otro." }, { status: 400 });
  }
  const t = (k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max);
  if (t("sitio_web")) return NextResponse.json({ ok: false, mensaje: "No se pudo registrar." }, { status: 400 });
  const sitio = await urlSitio();
  const r = await registrarVendedor(
    {
      negocio: t("negocio"),
      slug: t("slug", 40),
      contacto: t("contacto"),
      codigo_pais: t("codigo_pais", 4) || "504",
      celular: t("celular", 30),
      correo: t("correo"),
      clave: String(f.get("clave") ?? ""),
      clave2: String(f.get("clave2") ?? ""),
      acepto: ["on", "true", "1"].includes(t("acepto", 5)),
      departamento_id: Number(t("departamento_id", 12)) || null,
      municipio_id: Number(t("municipio_id", 12)) || null,
      region: t("region", 60),
      ciudad: t("ciudad", 60),
      aldea: t("aldea", 80),
      logo: archivoDe(f, "logo"),
    },
    clientePublicoSinSesion(),
    (slug) => `${sitio}/registro/confirmar?t=${encodeURIComponent(slug)}`,
  );
  if (!r.ok) return NextResponse.json(r, { status: 400 });
  return NextResponse.json({
    ok: true,
    mensaje: r.conSesion
      ? "¡Listo! Tu negocio ya está registrado en el plan Gratis."
      : "¡Listo! Tu negocio ya está registrado en el plan Gratis. Te enviamos un correo: abre el enlace para confirmar tu cuenta y luego inicia sesión.",
    slug: r.slug,
    url: `${sitio}/${r.slug}`,
    confirmar_correo: !r.conSesion,
    sesion: r.sesion ?? null,
    aviso_logo: r.avisoLogo ?? null,
  });
}
