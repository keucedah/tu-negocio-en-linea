"use server";

import { redirect } from "next/navigation";
import { crearClienteServidor } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/config";
import { esAdminPanel, tiendasDeUsuario } from "@/lib/panel/mis-tiendas";

export async function iniciarSesion(_prev: string | null, formData: FormData): Promise<string | null> {
  if (!supabaseConfigurado) redirect("/admin"); // modo demostración: el panel se ve con datos de ejemplo
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return "Ingresa tu correo y contraseña.";

  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (/confirm/i.test(error.message)) return "Primero confirma tu correo: abre el enlace que te enviamos.";
    return "Correo o contraseña incorrectos.";
  }
  // Dueño de tienda (no administrador): directo a su tienda
  if (!(await esAdminPanel(data.user.id))) {
    const tiendas = await tiendasDeUsuario(data.user.id);
    if (tiendas.length === 1) redirect(`/${tiendas[0].slug}/admin`);
  }
  redirect("/admin");
}

export async function cerrarSesion() {
  if (supabaseConfigurado) {
    const supabase = await crearClienteServidor();
    await supabase.auth.signOut();
  }
  redirect("/");
}
