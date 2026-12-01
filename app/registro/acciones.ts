"use server";

// Registro de clientes nuevos (3.4): crea su cuenta, su ficha de cliente y su tienda.
// 3.4.1: la cuenta se confirma por correo, la tienda no es pública hasta que pague
// y mientras tanto solo puede cargar unos pocos productos de prueba.
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteServicio } from "@/lib/supabase/servicio";
import { freemiusConfigurado, servicioConfigurado, supabaseConfigurado } from "@/lib/config";
import { normalizarCelular } from "@/lib/telefono";
import { sugerirSlug, validarSlug } from "@/lib/slug";
import { borrarCuentaSiHuerfana, buscarUsuario, crearTienda } from "@/lib/panel/tiendas";
import { refrescarCache } from "@/lib/cache";
import { hoy } from "@/lib/negocio";
import { urlSitio } from "@/lib/url";
import { PRODUCTOS_PRUEBA } from "@/lib/prueba";
import type { Cliente } from "@/lib/panel/types";

/** Lo que escribió (menos las contraseñas), para no borrarle el formulario si hay un error. */
export type ValoresRegistro = Record<string, string>;
export type ResultadoRegistro = { ok: boolean; mensaje: string; valores?: ValoresRegistro } | null;

const texto = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
const fallo = (mensaje: string, valores?: ValoresRegistro): ResultadoRegistro => ({ ok: false, mensaje, valores });

export async function registrarse(_prev: ResultadoRegistro, f: FormData): Promise<ResultadoRegistro> {
  if (!supabaseConfigurado || !servicioConfigurado || !freemiusConfigurado) return fallo("El registro en línea todavía no está disponible. Escríbenos por WhatsApp.");
  if (texto(f, "sitio_web", 200)) return null; // campo trampa: solo lo llenan los robots

  const valores: ValoresRegistro = {};
  for (const k of ["negocio", "slug", "contacto", "codigo_pais", "celular", "correo"]) valores[k] = texto(f, k, 120);
  const negocio = texto(f, "negocio", 120);
  const contacto = texto(f, "contacto", 120);
  const correo = texto(f, "correo", 120).toLowerCase();
  const clave = String(f.get("clave") ?? "");
  const slug = (texto(f, "slug", 40) || sugerirSlug(negocio)).toLowerCase();
  if (!negocio) return fallo("Escribe el nombre de tu negocio.", valores);
  if (!contacto) return fallo("Escribe tu nombre.", valores);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return fallo("Escribe un correo válido.", valores);
  if (clave.length < 8) return fallo("La contraseña debe tener al menos 8 caracteres.", valores);
  if (clave !== String(f.get("clave2") ?? "")) return fallo("Las dos contraseñas no son iguales.", valores);
  if (f.get("acepto") !== "on") return fallo("Debes aceptar los términos y la política de privacidad.", valores);
  const errSlug = validarSlug(slug);
  if (errSlug) return fallo(errSlug, valores);
  const cel = normalizarCelular(texto(f, "codigo_pais", 4) || "504", texto(f, "celular", 30));
  if (!cel.ok) return fallo(cel.error, valores);
  if (!cel.nacional) return fallo("Escribe tu celular (WhatsApp).", valores);

  const sb = crearClienteServicio();
  const { data: ocupada } = await sb.from("tiendas").select("id").eq("slug", slug).maybeSingle();
  if (ocupada) return fallo(`La dirección “${slug}” ya la usa otra tienda. Elige otra.`, valores);

  // Correo con una cuenta vieja que ya no tiene tienda (por ejemplo, borraste su cliente): se libera para reusarlo.
  const vieja = await buscarUsuario(sb, correo);
  if (vieja && !(await borrarCuentaSiHuerfana(vieja.id))) {
    return fallo("Ese correo ya tiene una tienda. Entra desde la dirección de tu tienda o escríbenos.", valores);
  }

  // 1) La cuenta. Supabase manda el correo para confirmarla (si "Confirm email" está activo).
  const supabase = await crearClienteServidor();
  const { data: alta, error: errAlta } = await supabase.auth.signUp({
    email: correo,
    password: clave,
    options: { emailRedirectTo: `${await urlSitio()}/registro/confirmar?t=${encodeURIComponent(slug)}` },
  });
  if (errAlta || !alta.user) {
    if (/rate limit|too many/i.test(errAlta?.message ?? "")) return fallo("Hay muchos registros en este momento. Intenta de nuevo en unos minutos.", valores);
    return fallo("No se pudo crear tu cuenta. Revisa tu correo e intenta de nuevo.", valores);
  }
  // Correo que ya tenía cuenta: Supabase no avisa directo, pero el usuario viene sin identidades.
  if (!alta.user.identities?.length) return fallo("Ese correo ya tiene una cuenta. Entra desde la dirección de tu tienda o escríbenos.", valores);
  const userId = alta.user.id;

  // 2) La ficha de cliente: suspendida, sin plan y con pocos productos hasta que pague en "Mi plan".
  const { data: cliente, error: errCliente } = await sb
    .from("clientes")
    .insert({
      negocio,
      contacto,
      codigo_pais: cel.codigo,
      celular: cel.nacional,
      correo,
      estado: "suspendido",
      limite_personalizado: PRODUCTOS_PRUEBA,
      fecha_inicio: hoy(),
      registro_propio: true,
      notas: "Se registró solo en la página (registro en línea).",
    })
    .select("*")
    .single<Cliente>();
  if (errCliente || !cliente) {
    await sb.auth.admin.deleteUser(userId);
    return fallo("No se pudo completar el registro. Intenta de nuevo.", valores);
  }

  // 3) La tienda (la cuenta recién creada queda como dueña)
  const r = await crearTienda(cliente, undefined, slug, correo, clave);
  if (!r.ok) {
    await sb.from("clientes").delete().eq("id", cliente.id);
    await sb.auth.admin.deleteUser(userId);
    return fallo(r.mensaje, valores);
  }
  refrescarCache();

  // Sin confirmación de correo en Supabase: ya tiene sesión y pasa directo a pagar.
  if (alta.session) redirect(`/${slug}/admin?s=plan`);
  return {
    ok: true,
    mensaje: `¡Listo! Te enviamos un correo a ${correo}. Abre el enlace para confirmar tu cuenta y entrar a tu tienda. Si no lo ves, revisa la carpeta de spam.`,
  };
}
