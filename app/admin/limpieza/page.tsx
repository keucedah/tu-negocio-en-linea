import Link from "next/link";
import BotonAccion from "@/components/panel/BotonAccion";
import { borrarCarpetaSuelta, borrarCuentaSuelta, borrarTiendaSuelta } from "@/app/admin/acciones";
import { carpetasSueltas, clientesSinTienda, cuentasSueltas, tiendasSinCliente } from "@/lib/panel/tiendas";
import { fechaCorta } from "@/lib/negocio";

export const dynamic = "force-dynamic";

function Bloque({ titulo, nota, vacio, children, n }: { titulo: string; nota: string; vacio: string; n: number; children: React.ReactNode }) {
  return (
    <section className="tarjeta">
      <h2 className="text-lg font-bold">{titulo} ({n})</h2>
      <p className="text-sm text-gray-500">{nota}</p>
      {n === 0 ? <p className="mt-2 text-sm text-green-700">✔ {vacio}</p> : <ul className="mt-2 divide-y text-sm">{children}</ul>}
    </section>
  );
}

/** Registros sueltos (3.4.3): residuos de tiendas y cuentas borradas, para eliminarlos. */
export default async function Limpieza() {
  const [tiendas, cuentas, carpetas, fichas] = await Promise.all([tiendasSinCliente(), cuentasSueltas(), carpetasSueltas(), clientesSinTienda()]);
  const total = tiendas.length + cuentas.length + carpetas.length + fichas.length;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Registros sueltos</h1>
        <p className="text-sm text-gray-600">
          {total === 0 ? "Todo limpio: no hay residuos." : `${total} registro(s) sin dueño. Borrar no se puede deshacer.`} Los pagos en línea nunca se borran aquí.
        </p>
      </div>

      <Bloque titulo="Tiendas sin cliente" n={tiendas.length} vacio="Ninguna." nota="Tiendas cuya ficha de cliente ya no existe. Ocupan su dirección. Al borrarlas se van sus productos, imágenes y la cuenta del dueño.">
        {tiendas.map((t) => (
          <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span><b>{t.nombre_tienda || "(sin nombre)"}</b> · /{t.slug} · {t.productos} productos</span>
            <BotonAccion accion={borrarTiendaSuelta.bind(null, t.id)} confirmacion={`¿Borrar la tienda “${t.nombre_tienda}” (/${t.slug}) con todo? No se puede deshacer.`}>Borrar tienda</BotonAccion>
          </li>
        ))}
      </Bloque>

      <Bloque titulo="Cuentas sin tienda" n={cuentas.length} vacio="Ninguna." nota="Correos registrados que no son dueños de ninguna tienda ni administradores. Al borrarlas, ese correo se puede volver a registrar.">
        {cuentas.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span><b>{c.correo}</b> · creada el {fechaCorta(c.creada.slice(0, 10))}{c.confirmada ? "" : " · sin confirmar"}</span>
            <BotonAccion accion={borrarCuentaSuelta.bind(null, c.id)} confirmacion={`¿Borrar la cuenta ${c.correo}? No se puede deshacer.`}>Borrar cuenta</BotonAccion>
          </li>
        ))}
      </Bloque>

      <Bloque titulo="Imágenes de tiendas borradas" n={carpetas.length} vacio="Ninguna." nota="Carpetas de fotos de tiendas que ya no existen. Ocupan espacio en Supabase.">
        {carpetas.map((c) => (
          <li key={c.carpeta} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>Carpeta <b>{c.carpeta}/</b> · {c.archivos} archivo(s)</span>
            <BotonAccion accion={borrarCarpetaSuelta.bind(null, c.carpeta)} confirmacion={`¿Borrar las ${c.archivos} imágenes de la carpeta ${c.carpeta}/? No se puede deshacer.`}>Borrar imágenes</BotonAccion>
          </li>
        ))}
      </Bloque>

      <Bloque titulo="Clientes registrados sin tienda" n={fichas.length} vacio="Ninguno." nota="Personas que se registraron pero su tienda no se creó. Ábrelas y elimínalas desde su ficha si no sirven.">
        {fichas.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span><b>{f.negocio}</b> · {fechaCorta(f.creado_en.slice(0, 10))}</span>
            <Link href={`/admin/clientes/${f.id}`} className="text-sm font-semibold text-marca-700 hover:underline">Abrir ficha</Link>
          </li>
        ))}
      </Bloque>
    </div>
  );
}
