"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { registrarse } from "./acciones";
import { Simbolo } from "@/components/Marca";
import { PAISES } from "@/lib/telefono";
import { sugerirSlug } from "@/lib/slug";

export default function FormularioRegistro() {
  const [resultado, accion, enviando] = useActionState(registrarse, null);
  const [negocio, setNegocio] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTocado, setSlugTocado] = useState(false);
  const direccion = slugTocado ? slug : sugerirSlug(negocio);
  // Si hubo un error, lo que ya escribió vuelve a aparecer (menos las contraseñas)
  const v = resultado?.valores ?? {};

  if (resultado?.ok) {
    return (
      <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center shadow-xl">
        <Simbolo className="mx-auto h-12 w-12" />
        <h1 className="text-xl font-bold">Revisa tu correo</h1>
        <p className="text-gray-700">{resultado.mensaje}</p>
        <Link href="/" className="block text-sm text-gray-500 hover:underline">Volver a la página principal</Link>
      </div>
    );
  }

  return (
    <form key={resultado?.mensaje ?? ""} action={accion} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
      <div className="flex items-center gap-3">
        <Simbolo className="h-12 w-12 shrink-0" />
        <div>
          <h1 className="text-xl font-bold">Crea tu tienda en línea</h1>
          <p className="text-sm text-gray-500">Te registras, confirmas tu correo y pagas tu plan. Tu tienda se publica al pagar.</p>
        </div>
      </div>

      <label className="block">
        <span className="etiqueta">Nombre de tu negocio</span>
        <input name="negocio" required maxLength={120} value={negocio} onChange={(e) => setNegocio(e.target.value)} className="campo" />
      </label>
      <label className="block">
        <span className="etiqueta">Dirección de tu tienda</span>
        <div className="flex items-center gap-1 text-sm text-gray-500">
          <span className="shrink-0">tunegocioenlineahn.com/</span>
          <input
            name="slug"
            required
            maxLength={40}
            value={direccion}
            onChange={(e) => {
              setSlugTocado(true);
              setSlug(sugerirSlug(e.target.value) || e.target.value.toLowerCase());
            }}
            className="campo"
          />
        </div>
      </label>
      <label className="block">
        <span className="etiqueta">Tu nombre</span>
        <input name="contacto" defaultValue={v.contacto} required maxLength={120} autoComplete="name" className="campo" />
      </label>
      <div className="grid grid-cols-[110px_1fr] gap-2">
        <label className="block">
          <span className="etiqueta">País</span>
          <select name="codigo_pais" defaultValue={v.codigo_pais || "504"} className="campo">
            {PAISES.map((p) => (
              <option key={p.codigo} value={p.codigo}>
                {p.nombre} +{p.codigo}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="etiqueta">Celular (WhatsApp)</span>
          <input name="celular" defaultValue={v.celular} required inputMode="tel" autoComplete="tel-national" className="campo" />
        </label>
      </div>
      <label className="block">
        <span className="etiqueta">Correo (con este correo entras y pagas)</span>
        <input name="correo" type="email" defaultValue={v.correo} required maxLength={120} autoComplete="email" className="campo" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="etiqueta">Contraseña</span>
          <input name="clave" type="password" required minLength={8} autoComplete="new-password" className="campo" />
        </label>
        <label className="block">
          <span className="etiqueta">Repite la contraseña</span>
          <input name="clave2" type="password" required minLength={8} autoComplete="new-password" className="campo" />
        </label>
      </div>
      {/* Campo trampa para robots: las personas no lo ven */}
      <input name="sitio_web" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
      <label className="flex items-start gap-2 text-sm text-gray-600">
        <input type="checkbox" name="acepto" required className="mt-1" />
        <span>
          Acepto los <Link href="/terminos" className="underline">términos</Link> y la{" "}
          <Link href="/privacidad" className="underline">política de privacidad</Link>.
        </span>
      </label>
      {resultado && !resultado.ok && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{resultado.mensaje}</p>}
      <button type="submit" disabled={enviando} className="boton-primario w-full">
        {enviando ? "Creando tu tienda…" : "Crear mi tienda y elegir plan"}
      </button>
      <Link href="/" className="block text-center text-sm text-gray-500 hover:underline">
        Volver a la página principal
      </Link>
    </form>
  );
}
