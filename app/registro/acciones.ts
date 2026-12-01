"use server";

// Registro de clientes nuevos (3.4): crea su cuenta, su ficha de cliente y su tienda (suspendida hasta que pague).
import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { crearClienteServicio } from "@/lib/supabase/servicio";
import { freemiusConfigurado, servicioConfigurado, supabaseConfigurado } from "@/lib/config";
import { normalizarCelular } from "@/lib/telefono";
import { sugerirSlug, validarSlug } from "@/lib/slug";
import { crearTienda } from "@/lib/panel/tiendas";
import { refrescarCache } from "@/lib/cache";
import { hoy } from "@/lib/negocio";
import type { Cliente } from "@/lib/panel/types";

const texto = (f: FormData, k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);

export async function registrarse(_prev: string | null, f: FormData): Promise<string | null> {
  if (!supabaseConfigurado || !servicioConfigurado || !freemiusConfigurado) return "El registro en línea todavía no está disponible. Escríbenos por WhatsApp.";
  if (texto(f, "sitio_web", 200)) return null; // campo trampa: solo lo llenan los robots

  const negocio = texto(f, "negocio", 120);
  const contacto = texto(f, "contacto", 120);
  const correo = texto(f, "correo", 120).toLowerCase();
  const clave = String(f.get("clave") ?? "");
  const slug = (texto(f, "slug", 40) || sugerirSlug(negocio)).toLowerCase();
  if (!negocio) return "Escribe el nombre de tu negocio.";
  if (!contacto) return "Escribe tu nombre.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return "Escribe un correo válido.";
  if (clave.length < 8) return "La contraseña debe tener al menos 8 caracteres.";
  if (clave !== String(f.get("clave2") ?? "")) return "Las dos contraseñas no son iguales.";
  if (f.get("acepto") !== "on") return "Debes aceptar los términos y la política de privacidad.";
  const errSlug = validarSlug(slug);
  if (errSlug) return errSlug;
  const cel = normalizarCelular(texto(f, "codigo_pais", 4) || "504", texto(f, "celular", 30));
  if (!cel.ok) return cel.error;
  if (!cel.nacional) return "Escribe tu celular (WhatsApp).";

  const sb = crearClienteServicio();
  const { data: ocupada } = await sb.from("tiendas").select("id").eq("slug", slug).maybeSingle();
  if (ocupada) return `La dirección “${slug}” ya la usa otra tienda. Elige otra.`;

  // 1) La cuenta. Si el correo ya existe no se toca (así nadie se adueña de una cuenta ajena).
  const { data: nuevo, error: errUsuario } = await sb.auth.admin.createUser({ email: correo, password: clave, email_confirm: true });
  if (errUsuario || !nuevo.user) {
    const yaExiste = /already|registered|exists/i.test(errUsuario?.message ?? "");
    return yaExiste ? "Ese correo ya tiene una cuenta. Entra desde la dirección de tu tienda o escríbenos." : "No se pudo crear tu cuenta. Intenta de nuevo.";
  }
  const userId = nuevo.user.id;

  // 2) La ficha de cliente: suspendida y sin plan hasta que pague en "Mi plan".
  const { data: cliente, error: errCliente } = await sb
    .from("clientes")
    .insert({
      negocio,
      contacto,
      codigo_pais: cel.codigo,
      celular: cel.nacional,
      correo,
      estado: "suspendido",
      fecha_inicio: hoy(),
      registro_propio: true,
      notas: "Se registró solo en la página (registro en línea).",
    })
    .select("*")
    .single<Cliente>();
  if (errCliente || !cliente) {
    await sb.auth.admin.deleteUser(userId);
    return "No se pudo completar el registro. Intenta de nuevo.";
  }

  // 3) La tienda (usa la cuenta recién creada como dueña)
  const r = await crearTienda(cliente, undefined, slug, correo, clave);
  if (!r.ok) {
    await sb.from("clientes").delete().eq("id", cliente.id);
    await sb.auth.admin.deleteUser(userId);
    return r.mensaje;
  }
  refrescarCache();

  // 4) Inicia sesión y lo lleva a pagar su plan
  const supabase = await crearClienteServidor();
  const { error } = await supabase.auth.signInWithPassword({ email: correo, password: clave });
  if (error) redirect(`/${slug}/entrar`);
  redirect(`/${slug}/admin?s=plan`);
}
