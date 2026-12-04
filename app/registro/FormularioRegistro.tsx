"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { registrarse } from "./acciones";
import { Simbolo } from "@/components/Marca";
import { PAISES } from "@/lib/telefono";
import { sugerirSlug } from "@/lib/slug";
import type { Ubicaciones } from "@/lib/panel/types";

const HONDURAS = "504";

export default function FormularioRegistro({ ubicaciones }: { ubicaciones: Ubicaciones }) {
  const [resultado, accion, enviando] = useActionState(registrarse, null);
  const [negocio, setNegocio] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTocado, setSlugTocado] = useState(false);
  const direccion = slugTocado ? slug : sugerirSlug(negocio);
  // Si hubo un error, lo que ya escribió vuelve a aparecer (menos las contraseñas)
  const v = resultado?.valores ?? {};
  const [pais, setPais] = useState(v.codigo_pais || HONDURAS);
  const [depto, setDepto] = useState(v.departamento_id || "");
  const [logo, setLogo] = useState<string | null>(null);
  useEffect(() => () => { if (logo) URL.revokeObjectURL(logo); }, [logo]);
  // Si hubo un error el formulario se vuelve a dibujar y el archivo del logo se pierde: se quita la vista previa
  useEffect(() => setLogo(null), [resultado]);
  const enHonduras = pais === HONDURAS && ubicaciones.departamentos.length > 0;
  const municipios = ubicaciones.municipios.filter((m) => String(m.departamento_id) === depto);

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
          <h1 className="text-xl font-bold">Registra tu negocio gratis</h1>
          <p className="text-sm text-gray-500">Publica hasta 5 productos gratis y sin fecha de vencimiento. Cuando quieras, eliges un plan para cargar más.</p>
        </div>
      </div>

      <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <p className="font-semibold">Este formulario es para registrar tu negocio en línea.</p>
        <p className="mt-1">
          Con estos datos creamos tu tienda en línea y tu negocio aparece en la <b>App de Tu Negocio en Línea</b>, donde los compradores buscan
          productos y servicios cerca de ellos. Si solo quieres comprar, no necesitas este formulario.
        </p>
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
      <label className="block">
        <span className="etiqueta">País</span>
        <select name="codigo_pais" value={pais} onChange={(e) => setPais(e.target.value)} className="campo">
          {PAISES.map((p) => (
            <option key={p.codigo} value={p.codigo}>
              {p.nombre}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 items-end gap-2">
        {enHonduras ? (
          <label className="block">
            <span className="etiqueta">Departamento</span>
            <select name="departamento_id" required value={depto} onChange={(e) => setDepto(e.target.value)} className="campo">
              <option value="">Elige…</option>
              {ubicaciones.departamentos.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nombre}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <label className="block">
            <span className="etiqueta">Departamento o provincia</span>
            <input name="region" defaultValue={v.region} required maxLength={60} autoComplete="address-level1" className="campo" />
          </label>
        )}
        <label className="block">
          <span className="etiqueta">Municipio o ciudad</span>
          <input
            name="ciudad"
            defaultValue={v.ciudad}
            required
            maxLength={60}
            list={enHonduras ? "lista-municipios" : undefined}
            autoComplete="address-level2"
            className="campo"
          />
          {enHonduras && (
            <datalist id="lista-municipios">
              {municipios.map((m) => (
                <option key={m.id} value={m.nombre} />
              ))}
            </datalist>
          )}
        </label>
      </div>
      <label className="block">
        <span className="etiqueta">
          Aldea, colonia o barrio <span className="font-normal text-gray-400">(opcional)</span>
        </span>
        <input name="aldea" defaultValue={v.aldea} maxLength={80} className="campo" />
      </label>
      <label className="block">
        <span className="etiqueta">Celular (WhatsApp)</span>
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-sm text-gray-500">+{pais}</span>
          <input name="celular" defaultValue={v.celular} required inputMode="tel" autoComplete="tel-national" className="campo" />
        </div>
      </label>
      <div className="flex items-center gap-3">
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-gray-50 text-xs text-gray-400">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {logo ? <img src={logo} alt="Logo" className="h-full w-full object-contain" /> : "Logo"}
        </div>
        <label className="block flex-1">
          <span className="etiqueta">
            Logo de tu negocio <span className="font-normal text-gray-400">(opcional, puedes subirlo después)</span>
          </span>
          <input
            name="logo"
            type="file"
            accept="image/*"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setLogo(f ? URL.createObjectURL(f) : null);
            }}
            className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-lg file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-semibold"
          />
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
        {enviando ? "Creando tu tienda…" : "Registrar mi negocio gratis"}
      </button>
      <Link href="/" className="block text-center text-sm text-gray-500 hover:underline">
        Volver a la página principal
      </Link>
    </form>
  );
}
