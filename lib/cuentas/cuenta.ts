// Cuentas de la App para todos (3.5): comprador y vendedor.
// Solo en el servidor (rutas /api/cuenta). La App manda el token de su sesión de Supabase en
// "Authorization: Bearer …"; aquí se comprueba con Supabase Auth y se trabaja con la clave de servicio.
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON_KEY, SUPABASE_URL, servicioConfigurado, supabaseConfigurado } from "../config";
import { crearClienteServicio } from "../supabase/servicio";
import { normalizarCelular } from "../telefono";
import { borrarTiendaCompleta, buscarUsuario } from "../panel/tiendas";
import { refrescarCache } from "../cache";
import { hoy } from "../negocio";
import { resolverUbicacion } from "./ubicacion";
import { guardarLogo } from "./vendedor";
import type { Cliente, Plan } from "../panel/types";

export type Usuario = { id: string; correo: string };

/** Cliente con la clave pública, sin sesión guardada (para crear cuentas o revisar una contraseña). */
export function clientePublicoSinSesion() {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

export const disponible = () => supabaseConfigurado && servicioConfigurado;

/** Usuario dueño del token de la App, o null si no hay token o venció. */
export async function usuarioDeToken(req: Request): Promise<Usuario | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!token || !disponible()) return null;
  const { data, error } = await crearClienteServicio().auth.getUser(token);
  if (error || !data.user) return null;
  return { id: data.user.id, correo: (data.user.email ?? "").toLowerCase() };
}

// ---------------------------------------------------------------------------
// Comprador
// ---------------------------------------------------------------------------
export type DatosComprador = {
  nombres: string;
  apellidos: string;
  codigo_pais: string;
  celular: string;
  departamento_id?: number | null;
  /** 3.6: municipio elegido de la lista. */
  municipio_id?: number | null;
  region?: string;
  ciudad: string;
  aldea?: string;
  direccion: string;
  referencia: string;
};

export type Comprador = {
  nombres: string;
  apellidos: string;
  codigo_pais: string;
  celular: string;
  pais: string;
  region: string;
  ciudad: string;
  municipio_id: number | null;
  aldea: string;
  direccion: string;
  referencia: string;
};

const corto = (t: unknown, max: number) => String(t ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** Revisa los datos del comprador y los deja listos para guardar. */
export async function filaComprador(d: DatosComprador): Promise<{ ok: true; fila: Comprador } | { ok: false; mensaje: string }> {
  const nombres = corto(d.nombres, 80);
  const apellidos = corto(d.apellidos, 80);
  const direccion = corto(d.direccion, 200);
  const referencia = corto(d.referencia, 200);
  if (!nombres) return { ok: false, mensaje: "Escribe tus nombres." };
  if (!apellidos) return { ok: false, mensaje: "Escribe tus apellidos." };
  const cel = normalizarCelular(d.codigo_pais || "504", String(d.celular ?? ""));
  if (!cel.ok) return { ok: false, mensaje: cel.error };
  if (!cel.nacional) return { ok: false, mensaje: "Escribe tu celular." };
  const u = await resolverUbicacion({ codigoPais: cel.codigo, departamentoId: d.departamento_id, municipioId: d.municipio_id, region: d.region, ciudad: d.ciudad, aldea: d.aldea });
  if (!u.ok) return { ok: false, mensaje: u.mensaje };
  if (!direccion) return { ok: false, mensaje: "Escribe tu dirección para la entrega." };
  if (!referencia) return { ok: false, mensaje: "Escribe una referencia para encontrar tu casa (por ejemplo: frente a la iglesia)." };
  const x = u.ubicacion;
  return {
    ok: true,
    fila: {
      nombres, apellidos, codigo_pais: cel.codigo, celular: cel.nacional,
      pais: x.pais, region: x.region, ciudad: x.ciudad, municipio_id: x.municipio_id, aldea: x.aldea,
      direccion, referencia,
    },
  };
}

/** Crea la cuenta del comprador (ya confirmada, para que pueda terminar su compra al momento) y sus datos. */
export async function registrarComprador(correo: string, clave: string, clave2: string, d: DatosComprador): Promise<{ ok: boolean; mensaje: string }> {
  if (!disponible()) return { ok: false, mensaje: "El registro todavía no está disponible." };
  correo = correo.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return { ok: false, mensaje: "Escribe un correo válido." };
  if (clave.length < 8) return { ok: false, mensaje: "La contraseña debe tener al menos 8 caracteres." };
  if (clave !== clave2) return { ok: false, mensaje: "Las dos contraseñas no son iguales." };
  const r = await filaComprador(d);
  if (!r.ok) return r;

  const sb = crearClienteServicio();
  if (await buscarUsuario(sb, correo)) return { ok: false, mensaje: "Ese correo ya tiene una cuenta. Inicia sesión con tu contraseña." };
  const { data, error } = await sb.auth.admin.createUser({ email: correo, password: clave, email_confirm: true });
  if (error || !data.user) return { ok: false, mensaje: "No se pudo crear tu cuenta. Intenta de nuevo." };
  const { error: errFila } = await sb.from("compradores").insert({ user_id: data.user.id, ...r.fila });
  if (errFila) {
    await sb.auth.admin.deleteUser(data.user.id);
    return { ok: false, mensaje: "No se pudo guardar tus datos. Intenta de nuevo." };
  }
  return { ok: true, mensaje: "¡Listo! Tu cuenta de comprador está creada." };
}

/** Guarda (o crea) los datos de entrega de la cuenta. Sirve también al vendedor que compra en otra tienda. */
export async function guardarComprador(u: Usuario, d: DatosComprador): Promise<{ ok: boolean; mensaje: string; comprador?: Comprador }> {
  const r = await filaComprador(d);
  if (!r.ok) return r;
  const { error } = await crearClienteServicio()
    .from("compradores")
    .upsert({ user_id: u.id, ...r.fila, actualizado_en: new Date().toISOString() });
  if (error) return { ok: false, mensaje: "No se pudieron guardar tus datos: " + error.message };
  return { ok: true, mensaje: "Datos guardados.", comprador: r.fila };
}

// ---------------------------------------------------------------------------
// Lo que la App muestra en el menú del usuario
// ---------------------------------------------------------------------------
type FilaTienda = {
  id: number; slug: string; nombre_tienda: string; logo_url: string | null; dominio: string | null; activa: boolean;
  nombre_plan: string; limite_productos: number; prioridad?: number;
};

export type PlanApp = { id: number; nombre: string; subtitulo: string; precio_mensual: number; limite: number; caracteristicas: string[]; actual: boolean };

export type Cuenta = {
  correo: string;
  tipo: "vendedor" | "comprador" | "ninguno";
  comprador: Comprador | null;
  vendedor: {
    perfil: { contacto: string; codigo_pais: string; celular: string; correo: string; pais: string; region: string; ciudad: string; aldea: string };
    negocio: {
      id: number; nombre: string; slug: string; url: string; panel: string; logo_url: string | null; activa: boolean;
      plan: string; gratis: boolean; limite: number; productos: number; pais: string; region: string; ciudad: string; aldea: string;
    };
    planes: PlanApp[];
    /** Página de la web donde paga o cambia su plan (Mi plan). */
    url_planes: string;
  } | null;
};

/** Tienda que administra la cuenta (la primera, si tiene varias) con su ficha de cliente. */
async function tiendaDe(userId: string): Promise<{ tienda: FilaTienda; cliente: Cliente | null } | null> {
  const sb = crearClienteServicio();
  const { data: propias } = await sb.from("tienda_admins").select("tienda_id").eq("user_id", userId).order("tienda_id").limit(1);
  const id = propias?.[0]?.tienda_id;
  if (!id) return null;
  const [{ data: tienda }, { data: cliente }] = await Promise.all([
    sb.from("tiendas").select("*").eq("id", id).maybeSingle<FilaTienda>(),
    sb.from("clientes").select("*").eq("tienda_id", id).maybeSingle<Cliente>(),
  ]);
  return tienda ? { tienda, cliente } : null;
}

export async function leerCuenta(u: Usuario, sitio: string): Promise<Cuenta> {
  const sb = crearClienteServicio();
  const [{ data: comprador }, propia] = await Promise.all([
    sb.from("compradores").select("nombres, apellidos, codigo_pais, celular, pais, region, ciudad, municipio_id, aldea, direccion, referencia").eq("user_id", u.id).maybeSingle<Comprador>(),
    tiendaDe(u.id),
  ]);
  let vendedor: Cuenta["vendedor"] = null;
  if (propia) {
    const { tienda: t, cliente: c } = propia;
    const [{ count }, { data: planes }] = await Promise.all([
      sb.from("productos").select("id", { count: "exact", head: true }).eq("tienda_id", t.id),
      sb.from("planes").select("*").eq("visible", true).order("orden").returns<Plan[]>(),
    ]);
    const gratis = !c?.plan_id;
    const t35 = t as FilaTienda & { pais?: string; region?: string; ciudad?: string; aldea?: string };
    vendedor = {
      perfil: {
        contacto: c?.contacto ?? "",
        codigo_pais: c?.codigo_pais ?? "504",
        celular: c?.celular ?? "",
        correo: c?.correo || u.correo,
        pais: c?.pais ?? "Honduras",
        region: c?.region ?? "",
        ciudad: c?.ciudad ?? "",
        aldea: c?.aldea ?? "",
      },
      negocio: {
        id: t.id,
        nombre: t.nombre_tienda,
        slug: t.slug,
        url: t.dominio ? `https://${t.dominio}` : `${sitio}/${t.slug}`,
        panel: `${sitio}/${t.slug}/admin`,
        logo_url: t.logo_url,
        activa: t.activa,
        plan: t.nombre_plan || (gratis ? "Gratis" : ""),
        gratis,
        limite: t.limite_productos,
        productos: count ?? 0,
        pais: t35.pais ?? "Honduras",
        region: t35.region ?? "",
        ciudad: t35.ciudad ?? "",
        aldea: t35.aldea ?? "",
      },
      planes: (planes ?? []).map((p) => ({
        id: p.id,
        nombre: p.nombre,
        subtitulo: p.subtitulo,
        precio_mensual: Number(p.precio_mensual),
        limite: p.limite_productos,
        caracteristicas: p.caracteristicas.split("\n").map((x) => x.trim()).filter(Boolean),
        actual: c?.plan_id === p.id,
      })),
      url_planes: `${sitio}/${t.slug}/admin?s=plan`,
    };
  }
  return { correo: u.correo, tipo: vendedor ? "vendedor" : comprador ? "comprador" : "ninguno", comprador: comprador ?? null, vendedor };
}

// ---------------------------------------------------------------------------
// Configuración del vendedor: nombre de la tienda, logo y contraseña
// ---------------------------------------------------------------------------
export async function cambiarNegocio(u: Usuario, nombre: string | null, logo: File | null, quitarLogo: boolean): Promise<{ ok: boolean; mensaje: string }> {
  const propia = await tiendaDe(u.id);
  if (!propia) return { ok: false, mensaje: "Tu cuenta no tiene un negocio registrado." };
  const sb = crearClienteServicio();
  const id = propia.tienda.id;
  if (nombre != null) {
    const n = nombre.replace(/\s+/g, " ").trim();
    if (!n) return { ok: false, mensaje: "Escribe el nombre de tu tienda." };
    if (n.length > 60) return { ok: false, mensaje: "El nombre puede tener hasta 60 caracteres." };
    const { error } = await sb.from("tiendas").update({ nombre_tienda: n }).eq("id", id);
    if (error) return { ok: false, mensaje: "No se pudo cambiar el nombre: " + error.message };
    if (propia.cliente) await sb.from("clientes").update({ negocio: n, actualizado_en: new Date().toISOString() }).eq("id", propia.cliente.id);
  }
  if (logo) {
    const e = await guardarLogo(id, logo);
    if (e) return { ok: false, mensaje: e };
  } else if (quitarLogo && propia.tienda.logo_url) {
    const { data: t } = await sb.from("tiendas").select("logo_path").eq("id", id).maybeSingle<{ logo_path: string | null }>();
    await sb.from("tiendas").update({ logo_url: null, logo_path: null }).eq("id", id);
    if (t?.logo_path) await sb.storage.from("imagenes").remove([t.logo_path]);
  }
  refrescarCache();
  return { ok: true, mensaje: "Cambios guardados." };
}

/** Cambia la contraseña: primero revisa la actual. */
export async function cambiarClave(u: Usuario, actual: string, nueva: string, nueva2: string): Promise<{ ok: boolean; mensaje: string }> {
  if (nueva.length < 8) return { ok: false, mensaje: "La contraseña nueva debe tener al menos 8 caracteres." };
  if (nueva !== nueva2) return { ok: false, mensaje: "Las dos contraseñas nuevas no son iguales." };
  const { error: errEntrar } = await clientePublicoSinSesion().auth.signInWithPassword({ email: u.correo, password: actual });
  if (errEntrar) return { ok: false, mensaje: "La contraseña actual no es correcta." };
  const { error } = await crearClienteServicio().auth.admin.updateUserById(u.id, { password: nueva });
  if (error) return { ok: false, mensaje: "No se pudo cambiar la contraseña: " + error.message };
  return { ok: true, mensaje: "Contraseña cambiada." };
}

// ---------------------------------------------------------------------------
// Eliminar cuenta
// ---------------------------------------------------------------------------
/**
 * Borra la cuenta y, si es vendedor, su tienda con sus productos e imágenes.
 * La ficha de cliente se borra si nunca pagó; si tiene pagos, queda "cancelada" para el historial.
 * No se puede si tiene un plan pagado que se renueva solo (primero cancela la renovación).
 */
export async function eliminarCuenta(u: Usuario): Promise<{ ok: boolean; mensaje: string }> {
  const sb = crearClienteServicio();
  const { count: esAdmin } = await sb.from("panel_admins").select("user_id", { count: "exact", head: true }).eq("user_id", u.id);
  if (esAdmin) return { ok: false, mensaje: "Esta cuenta administra la plataforma y no se puede eliminar desde la App." };

  const propia = await tiendaDe(u.id);
  if (propia) {
    const c = propia.cliente;
    const seRenueva = c?.fs_license_id && !c.fs_cancelada && !c.fs_reembolsada && c.fs_vence && new Date(c.fs_vence).getTime() > Date.now();
    if (seRenueva) {
      return { ok: false, mensaje: "Tienes un plan pagado que se renueva solo. Primero cancela la renovación en “Mi plan” y después elimina tu cuenta." };
    }
    const e = await borrarTiendaCompleta(propia.tienda.id);
    if (e) return { ok: false, mensaje: e };
    if (c) {
      const { count: pagos } = await sb.from("pagos").select("id", { count: "exact", head: true }).eq("cliente_id", c.id);
      if (pagos || c.fs_license_id) {
        const nota = `${c.notas ? c.notas + "\n" : ""}Eliminó su cuenta desde la App el ${hoy()}.`.slice(0, 2000);
        await sb.from("clientes").update({ estado: "cancelado", notas: nota, actualizado_en: new Date().toISOString() }).eq("id", c.id);
      } else {
        await sb.from("clientes").delete().eq("id", c.id);
      }
    }
    refrescarCache();
  }
  // La cuenta (y sus datos de comprador, por "on delete cascade"). Si ya se borró con la tienda, no pasa nada.
  const { error } = await sb.auth.admin.deleteUser(u.id);
  if (error && !/not.?found/i.test(error.message)) return { ok: false, mensaje: "No se pudo eliminar la cuenta: " + error.message };
  return { ok: true, mensaje: "Tu cuenta fue eliminada." };
}
