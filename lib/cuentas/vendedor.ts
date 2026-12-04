// Registro de vendedores (3.5): lo usan la página /registro y la App para todos (/api/cuenta/vendedor).
// Crea la cuenta, la ficha de cliente y la tienda en el plan Gratis (sin vencimiento, 5 productos),
// con su ubicación completa y su logo (opcional: se puede subir después).
import type { SupabaseClient } from "@supabase/supabase-js";
import { crearClienteServicio } from "../supabase/servicio";
import { freemiusConfigurado, servicioConfigurado, supabaseConfigurado } from "../config";
import { normalizarCelular } from "../telefono";
import { sugerirSlug, validarSlug } from "../slug";
import { borrarCuentaSiHuerfana, buscarUsuario, crearTienda, faltaColumna } from "../panel/tiendas";
import { refrescarCache } from "../cache";
import { hoy } from "../negocio";
import { PRODUCTOS_GRATIS } from "../prueba";
import { aWebp, revisarImagen } from "../imagenServidor";
import { resolverUbicacion } from "./ubicacion";
import type { Cliente } from "../panel/types";

export type DatosVendedor = {
  negocio: string;
  slug: string;
  contacto: string;
  codigo_pais: string;
  celular: string;
  correo: string;
  clave: string;
  clave2: string;
  acepto: boolean;
  /** Honduras: departamento de la lista. Otros países: se escribe en `region`. */
  departamento_id?: number | null;
  /** 3.6: municipio elegido de la lista (países con lista). */
  municipio_id?: number | null;
  region?: string;
  ciudad: string;
  aldea?: string;
  logo?: File | null;
};

export type ResultadoVendedor =
  | { ok: false; mensaje: string }
  | {
      ok: true;
      slug: string;
      tiendaId: number;
      /** true = Supabase no pide confirmar el correo y ya hay sesión. */
      conSesion: boolean;
      sesion?: { access_token: string; refresh_token: string; expires_in: number } | null;
      /** Aviso si el logo no se pudo subir (la tienda sí se creó). */
      avisoLogo?: string;
    };

const fallo = (mensaje: string): ResultadoVendedor => ({ ok: false, mensaje });

const BUCKET = "imagenes";

/** Sube el logo de la tienda a "ID/marca/…webp" y lo deja en la tienda. Devuelve el error o null. */
export async function guardarLogo(tiendaId: number, archivo: File): Promise<string | null> {
  const err = revisarImagen(archivo, "El logo");
  if (err) return err;
  const sb = crearClienteServicio();
  try {
    const datos = await aWebp(archivo, 600);
    const path = `${tiendaId}/marca/${crypto.randomUUID()}.webp`;
    const { error } = await sb.storage.from(BUCKET).upload(path, datos, { contentType: "image/webp", cacheControl: "31536000" });
    if (error) return "No se pudo subir el logo: " + error.message;
    const url = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    const { data: antes } = await sb.from("tiendas").select("logo_path").eq("id", tiendaId).maybeSingle<{ logo_path: string | null }>();
    const { error: errT } = await sb.from("tiendas").update({ logo_url: url, logo_path: path }).eq("id", tiendaId);
    if (errT) {
      await sb.storage.from(BUCKET).remove([path]);
      return "No se pudo guardar el logo: " + errT.message;
    }
    if (antes?.logo_path && antes.logo_path !== path) await sb.storage.from(BUCKET).remove([antes.logo_path]);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "No se pudo subir el logo.";
  }
}

/**
 * Registra al vendedor.
 * @param auth cliente de Supabase con la clave pública para crear la cuenta (en la web lleva las cookies,
 *             así entra directo si no hay que confirmar el correo).
 * @param urlConfirmar dirección a la que lleva el enlace del correo de confirmación.
 */
export async function registrarVendedor(d: DatosVendedor, auth: SupabaseClient, urlConfirmar: (slug: string) => string): Promise<ResultadoVendedor> {
  if (!supabaseConfigurado || !servicioConfigurado || !freemiusConfigurado) return fallo("El registro en línea todavía no está disponible. Escríbenos por WhatsApp.");

  const negocio = d.negocio.trim().slice(0, 120);
  const contacto = d.contacto.trim().slice(0, 120);
  const correo = d.correo.trim().toLowerCase().slice(0, 120);
  const slug = (d.slug.trim() || sugerirSlug(negocio)).toLowerCase().slice(0, 40);
  if (!negocio) return fallo("Escribe el nombre de tu negocio.");
  if (!contacto) return fallo("Escribe tu nombre.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return fallo("Escribe un correo válido.");
  if (d.clave.length < 8) return fallo("La contraseña debe tener al menos 8 caracteres.");
  if (d.clave !== d.clave2) return fallo("Las dos contraseñas no son iguales.");
  if (!d.acepto) return fallo("Debes aceptar los términos y la política de privacidad.");
  const errSlug = validarSlug(slug);
  if (errSlug) return fallo(errSlug);
  const cel = normalizarCelular(d.codigo_pais || "504", d.celular);
  if (!cel.ok) return fallo(cel.error);
  if (!cel.nacional) return fallo("Escribe tu celular (WhatsApp).");
  if (d.logo) {
    const errLogo = revisarImagen(d.logo, "El logo");
    if (errLogo) return fallo(errLogo);
  }
  const ubic = await resolverUbicacion({
    codigoPais: cel.codigo,
    departamentoId: d.departamento_id,
    municipioId: d.municipio_id,
    region: d.region,
    ciudad: d.ciudad,
    aldea: d.aldea,
  });
  if (!ubic.ok) return fallo(ubic.mensaje);
  const u = ubic.ubicacion;

  const sb = crearClienteServicio();
  const { data: ocupada } = await sb.from("tiendas").select("id").eq("slug", slug).maybeSingle();
  if (ocupada) return fallo(`La dirección “${slug}” ya la usa otra tienda. Elige otra.`);

  // Correo con una cuenta vieja que ya no tiene tienda ni datos de comprador: se libera para reusarlo.
  const vieja = await buscarUsuario(sb, correo);
  if (vieja) {
    const { count: esComprador } = await sb.from("compradores").select("user_id", { count: "exact", head: true }).eq("user_id", vieja.id);
    if (esComprador) return fallo("Ese correo ya tiene una cuenta de comprador. Usa otro correo para tu negocio.");
    if (!(await borrarCuentaSiHuerfana(vieja.id))) return fallo("Ese correo ya tiene una tienda. Entra desde la dirección de tu tienda o escríbenos.");
  }

  // 1) La cuenta. Supabase manda el correo para confirmarla (si "Confirm email" está activo).
  const { data: alta, error: errAlta } = await auth.auth.signUp({
    email: correo,
    password: d.clave,
    options: { emailRedirectTo: urlConfirmar(slug) },
  });
  if (errAlta || !alta.user) {
    if (/rate limit|too many/i.test(errAlta?.message ?? "")) return fallo("Hay muchos registros en este momento. Intenta de nuevo en unos minutos.");
    return fallo("No se pudo crear tu cuenta. Revisa tu correo e intenta de nuevo.");
  }
  // Correo que ya tenía cuenta: Supabase no avisa directo, pero el usuario viene sin identidades.
  if (!alta.user.identities?.length) return fallo("Ese correo ya tiene una cuenta. Entra desde la dirección de tu tienda o escríbenos.");
  const userId = alta.user.id;

  // 2) La ficha de cliente: activa en el plan Gratis (sin plan pagado, 5 productos, sin vencimiento).
  const ficha: Record<string, unknown> = {
    negocio,
    contacto,
    codigo_pais: cel.codigo,
    celular: cel.nacional,
    correo,
    estado: "activo",
    limite_personalizado: PRODUCTOS_GRATIS,
    fecha_inicio: hoy(),
    registro_propio: true,
    municipio_id: u.municipio_id,
    pais: u.pais,
    region: u.region,
    ciudad: u.ciudad,
    aldea: u.aldea,
    notas: "Se registró solo (plan Gratis).",
  };
  let { data: cliente, error: errCliente } = await sb.from("clientes").insert(ficha).select("*").single<Cliente>();
  if (faltaColumna(errCliente)) {
    // Falta el SQL de la 3.5: se guarda sin la ubicación escrita
    for (const k of ["pais", "region", "ciudad", "aldea"]) delete ficha[k];
    ({ data: cliente, error: errCliente } = await sb.from("clientes").insert(ficha).select("*").single<Cliente>());
  }
  if (errCliente || !cliente) {
    await sb.auth.admin.deleteUser(userId);
    return fallo("No se pudo completar el registro. Intenta de nuevo.");
  }

  // 3) La tienda (la cuenta recién creada queda como dueña)
  const r = await crearTienda(cliente, undefined, slug, correo, d.clave);
  if (!r.ok) {
    await sb.from("clientes").delete().eq("id", cliente.id);
    await sb.auth.admin.deleteUser(userId);
    return fallo(r.mensaje);
  }
  const { data: tienda } = await sb.from("tiendas").select("id").eq("slug", slug).single<{ id: number }>();
  const tiendaId = tienda?.id ?? 0;

  // 4) El logo (si no lo sube ahora, lo sube después en Configuración o en el panel)
  const avisoLogo = d.logo && tiendaId ? ((await guardarLogo(tiendaId, d.logo)) ?? undefined) : undefined;
  refrescarCache();

  const s = alta.session;
  return {
    ok: true,
    slug,
    tiendaId,
    conSesion: Boolean(s),
    sesion: s ? { access_token: s.access_token, refresh_token: s.refresh_token, expires_in: s.expires_in } : null,
    avisoLogo,
  };
}
