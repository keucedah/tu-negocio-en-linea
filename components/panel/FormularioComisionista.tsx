"use client";
/* eslint-disable @next/next/no-img-element */

import { startTransition, useActionState, useState } from "react";
import { guardarComisionista } from "@/app/admin/acciones-comisionistas";
import { paisesParaElegir } from "@/lib/telefono";
import { optimizarImagen } from "@/lib/optimizarImagen";
import type { Comisionista } from "@/lib/panel/types";

type Foto = { archivo: File | null; vista: string | null; quitar: boolean };

export default function FormularioComisionista({ comisionista: c }: { comisionista?: Comisionista }) {
  const [resultado, enviar, enviando] = useActionState(guardarComisionista, null);
  const [foto, setFoto] = useState<Foto>({ archivo: null, vista: c?.foto_url ?? null, quitar: false });
  const [preparando, setPreparando] = useState(false);
  const vista = foto.quitar ? null : foto.vista;

  return (
    <form
      // Se envía a mano para que el formulario no se borre si hay un error
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget);
        if (foto.archivo) datos.set("foto", foto.archivo);
        if (foto.quitar) datos.set("quitar_foto", "on");
        startTransition(() => enviar(datos));
      }}
      className="space-y-4"
    >
      {c && <input type="hidden" name="id" value={c.id} />}

      <div className="flex items-center gap-3">
        <div className="grid h-24 w-20 shrink-0 place-items-center overflow-hidden rounded-xl bg-gray-100 text-3xl">
          {vista ? <img src={vista} alt="" className="h-full w-full object-cover" /> : "🙂"}
        </div>
        <div className="min-w-0 flex-1 space-y-1">
          <span className="etiqueta">Foto para el carnet</span>
          <input
            type="file"
            accept="image/*"
            aria-label="Foto para el carnet"
            onChange={async (e) => {
              const elegido = e.target.files?.[0];
              if (!elegido) return;
              setPreparando(true);
              const listo = await optimizarImagen(elegido, 900);
              setPreparando(false);
              setFoto({ archivo: listo, vista: URL.createObjectURL(listo), quitar: false });
            }}
            className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-marca-50 file:px-3 file:py-2 file:font-semibold file:text-marca-700"
          />
          <p className="text-xs text-gray-500">{preparando ? "Preparando foto…" : "De frente, con fondo claro, que se vea bien la cara."}</p>
          {c?.foto_url && !foto.archivo && (
            <label className="flex items-center gap-2 text-xs text-gray-600">
              <input type="checkbox" checked={foto.quitar} onChange={(e) => setFoto({ ...foto, quitar: e.target.checked })} />
              Quitar esta foto
            </label>
          )}
        </div>
      </div>

      <label className="block">
        <span className="etiqueta">Nombre completo *</span>
        <input name="nombre" required maxLength={80} defaultValue={c?.nombre} className="campo" placeholder="Como aparece en su identidad" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="etiqueta">Número de identidad</span>
          <input name="identidad" maxLength={30} defaultValue={c?.identidad} className="campo" placeholder="0000-0000-00000" />
        </label>
        <label className="block">
          <span className="etiqueta">Zona de trabajo</span>
          <input name="zona" maxLength={80} defaultValue={c?.zona} className="campo" placeholder="Langue, Nacaome…" />
        </label>
      </div>
      <div>
        <span className="etiqueta">Celular / WhatsApp *</span>
        <div className="flex gap-2">
          <select name="codigo_pais" defaultValue={c?.codigo_pais ?? "504"} className="campo w-40 shrink-0" aria-label="País">
            {paisesParaElegir(c?.codigo_pais).map((p) => (
              <option key={p.codigo} value={p.codigo}>{p.nombre} (+{p.codigo})</option>
            ))}
          </select>
          <input name="celular" required inputMode="tel" defaultValue={c?.celular} className="campo" placeholder="9999 9999" aria-label="Celular" />
        </div>
      </div>
      <label className="block">
        <span className="etiqueta">Dirección</span>
        <input name="direccion" maxLength={200} defaultValue={c?.direccion} className="campo" placeholder="Barrio, colonia, municipio" />
      </label>
      <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
        La identidad, la dirección y el celular son privados. Quien escanea el carnet solo ve la foto, el nombre, el código, la zona y si está autorizado.
      </p>

      {c && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="activo" defaultChecked={c.activo} className="h-4 w-4" />
          Activo (desmárcalo para darlo de baja: su carnet sale como NO válido al escanearlo)
        </label>
      )}

      <label className="block">
        <span className="etiqueta">Notas</span>
        <textarea name="notas" rows={2} maxLength={1000} defaultValue={c?.notas} className="campo" placeholder="Solo para ti" />
      </label>

      <button type="submit" disabled={enviando} className="boton-primario w-full">
        {enviando ? "Guardando…" : c ? "Guardar cambios" : "Agregar comisionista"}
      </button>
      {resultado && (
        <p className={`rounded-lg px-3 py-2 text-sm ${resultado.ok ? "bg-green-50 text-green-800" : "bg-red-50 text-red-700"}`}>{resultado.mensaje}</p>
      )}
    </form>
  );
}
