/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { obtenerComisionistas } from "@/lib/panel/comisionistas";
import { formatearCelular } from "@/lib/telefono";

export default async function Comisionistas() {
  const lista = await obtenerComisionistas();

  if (lista === null) {
    return (
      <div className="tarjeta mx-auto max-w-xl text-center">
        <h1 className="text-xl font-bold">Comisionistas</h1>
        <p className="mt-2 text-gray-600">
          Para usar esta sección, ejecuta primero <b>actualizacion-3.2.sql</b> en Supabase (proyecto <b>tu-negocio-en-linea</b>) y recarga la página.
        </p>
      </div>
    );
  }

  const activos = lista.filter((c) => c.activo);
  const baja = lista.filter((c) => !c.activo);

  const Tarjeta = ({ c }: { c: (typeof lista)[number] }) => (
    <li className={`tarjeta flex items-center gap-3 ${c.activo ? "" : "opacity-70"}`}>
      <div className="h-16 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-100">
        {c.foto_url ? <img src={c.foto_url} alt="" className="h-full w-full object-cover" /> : <span className="grid h-full place-items-center text-2xl">🙂</span>}
      </div>
      <div className="min-w-0 flex-1">
        <Link href={`/admin/comisionistas/${c.id}`} className="font-bold hover:underline">{c.nombre}</Link>
        <p className="text-sm text-gray-600">{[c.codigo, formatearCelular(c.codigo_pais, c.celular), c.zona].filter(Boolean).join(" · ")}</p>
        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${c.activo ? "bg-green-100 text-green-800" : "bg-gray-200 text-gray-700"}`}>
          {c.activo ? "Activo · carnet válido" : "Dado de baja · carnet NO válido"}
        </span>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center">
        <Link href={`/admin/comisionistas/${c.id}/carnet`} className="boton-secundario text-sm">Carnet</Link>
        <Link href={`/admin/comisionistas/${c.id}`} className="text-sm font-medium text-gray-600 hover:underline">Ver ficha</Link>
      </div>
    </li>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Comisionistas</h1>
          <p className="text-sm text-gray-600">
            Vendedores que buscan tiendas para ti. Cada uno tiene su código y un carnet con QR: al escanearlo, cualquiera ve si está autorizado.
          </p>
        </div>
        <Link href="/admin/comisionistas/nuevo" className="boton-primario">+ Agregar comisionista</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:max-w-md">
        <div className="tarjeta"><p className="text-sm text-gray-500">Activos</p><p className="mt-1 text-2xl font-black text-green-700">{activos.length}</p></div>
        <div className="tarjeta"><p className="text-sm text-gray-500">Dados de baja</p><p className="mt-1 text-2xl font-black text-gray-600">{baja.length}</p></div>
      </div>

      {lista.length === 0 ? (
        <div className="tarjeta text-center text-gray-600">
          Aún no hay comisionistas. <Link href="/admin/comisionistas/nuevo" className="font-semibold text-marca-700 hover:underline">Agrega el primero</Link>.
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {[...activos, ...baja].map((c) => <Tarjeta key={c.id} c={c} />)}
        </ul>
      )}
    </div>
  );
}
