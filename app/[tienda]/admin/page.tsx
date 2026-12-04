import Link from "next/link";
import { notFound } from "next/navigation";
import ImagenProducto from "@/components/tienda/ImagenProducto";
import { lempiras } from "@/lib/precio";
import FormularioProducto from "@/components/tienda/admin/FormularioProducto";
import FormularioCategoria from "@/components/tienda/admin/FormularioCategoria";
import FormularioTienda from "@/components/tienda/admin/FormularioTienda";
import FormularioApariencia from "@/components/tienda/admin/FormularioApariencia";
import BotonEliminar from "@/components/tienda/admin/BotonEliminar";
import BotonDestacado from "@/components/tienda/admin/BotonDestacado";
import {
  cambiarDestacado,
  crearCategoria,
  crearProducto,
  eliminarCategoria,
  eliminarProducto,
  guardarApariencia,
  guardarConfiguracion,
  moverDestacado,
} from "@/app/acciones-tienda";
import { cerrarSesion } from "@/app/acciones-entrar-tienda";
import CierreInactividad from "@/components/CierreInactividad";
import { obtenerAdminTienda } from "@/lib/supabase/server";
import { POR_PAGINA_PANEL, aTienda, obtenerBase, obtenerFilaTienda, obtenerMedidasUsadas, obtenerPanelProductos } from "@/lib/tienda/datos";
import { FREEMIUS_PLAN_INSTALACION, FREEMIUS_PRODUCT_ID, FREEMIUS_PUBLIC_KEY, PRECIOS_USD, freemiusConfigurado, servicioConfigurado, supabaseConfigurado } from "@/lib/config";
import SeccionPlan, { type EstadoPlan, type PlanEnLinea } from "@/components/tienda/admin/SeccionPlan";
import { crearClienteServicio } from "@/lib/supabase/servicio";
import { paramsSandbox } from "@/lib/freemius";
import { enlaceWhatsApp, fechaCorta } from "@/lib/negocio";
import type { Cliente, Plan } from "@/lib/panel/types";
import { PRODUCTOS_GRATIS } from "@/lib/prueba";

// Página privada: no debe salir en Google
export const metadata = { robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

const SECCIONES = [
  { id: "productos", nombre: "Productos" },
  { id: "destacados", nombre: "Lo más vendido" },
  { id: "apariencia", nombre: "Apariencia" },
  { id: "tienda", nombre: "Datos y categorías" },
  { id: "plan", nombre: "Mi plan" },
] as const;
type Seccion = (typeof SECCIONES)[number]["id"];

function Aviso({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="text-xl font-bold">{titulo}</h1>
      <div className="mt-2 text-gray-600">{children}</div>
    </div>
  );
}

const tarjeta = "rounded-2xl border bg-white p-5 shadow-sm";

/** Datos de "Mi plan" (3.4). Se leen con la clave de servicio DESPUÉS de comprobar que es el dueño. */
async function datosPlan(tiendaId: number) {
  const sb = crearClienteServicio();
  const [{ data: cliente }, { data: planes }, { data: ajustes }] = await Promise.all([
    sb.from("clientes").select("*").eq("tienda_id", tiendaId).maybeSingle<Cliente>(),
    sb.from("planes").select("*").eq("visible", true).not("fs_plan_id", "is", null).order("orden").returns<Plan[]>(),
    sb.from("ajustes_negocio").select("codigo_pais, celular").eq("id", 1).maybeSingle<{ codigo_pais: string; celular: string }>(),
  ]);
  const enLinea: PlanEnLinea[] = (planes ?? [])
    .filter((p) => p.fs_plan_id && PRECIOS_USD[p.fs_plan_id])
    .map((p) => ({
      id: p.id,
      nombre: p.nombre,
      limite: p.limite_productos,
      fsPlanId: p.fs_plan_id!,
      mensualUsd: PRECIOS_USD[p.fs_plan_id!].mensual,
      anualUsd: PRECIOS_USD[p.fs_plan_id!].anual,
    }));
  const plan = (planes ?? []).find((p) => p.id === cliente?.plan_id);
  const estado: EstadoPlan = {
    planId: cliente?.plan_id ?? null,
    nombrePlan: plan?.nombre ?? "",
    activo: cliente?.estado === "activo" || cliente?.estado === "prueba",
    vence: cliente?.fs_vence ? fechaCorta(cliente.fs_vence.slice(0, 10)) : cliente?.proximo_pago ? fechaCorta(cliente.proximo_pago) : null,
    cancelada: Boolean(cliente?.fs_cancelada),
    reembolsada: Boolean(cliente?.fs_reembolsada),
    anual: Boolean(cliente?.pago_anual),
    // 3.5: si dejó de pagar pasa a Gratis (sin plan): vuelve a contratar con un pago nuevo
    conSuscripcion: Boolean(cliente?.fs_license_id && cliente.plan_id),
    instalacionPagada: Boolean(cliente?.instalacion_pagada),
    // 3.5: plan Gratis sin vencimiento (registrada sola, sin plan pagado)
    gratis: cliente && !cliente.plan_id && cliente.estado === "activo" ? { productos: cliente.limite_personalizado ?? PRODUCTOS_GRATIS } : null,
  };
  const texto = `Hola, tengo la tienda ${cliente?.negocio ?? ""} y me interesa el servicio "Te la terminamos".`;
  const whatsapp = ajustes ? enlaceWhatsApp(ajustes.codigo_pais, ajustes.celular, texto) : "";
  return { cliente, enLinea, estado, whatsapp };
}

export default async function Admin({
  params,
  searchParams,
}: {
  params: Promise<{ tienda: string }>;
  searchParams: Promise<{ s?: string; q?: string; pagina?: string }>;
}) {
  if (!supabaseConfigurado) {
    return (
      <Aviso titulo="Panel no disponible en modo demostración">
        Conecta Supabase siguiendo el manual para poder iniciar sesión y subir productos.
      </Aviso>
    );
  }

  const fila = await obtenerFilaTienda((await params).tienda);
  if (!fila) notFound();
  const sp = await searchParams;
  const pedido = sp.s;
  const seccion: Seccion = SECCIONES.some((x) => x.id === pedido) ? (pedido as Seccion) : "productos";
  const q = (sp.q ?? "").slice(0, 60);
  const tienda = aTienda(fila);
  // Permiso y productos al mismo tiempo (3.2). Las reglas de la base de datos protegen los datos igual;
  // si no tiene permiso, lo leído no se muestra.
  const [{ user, esAdmin }, [{ categorias, conteo, total, top, productos, encontrados, pagina }, base, usadas]] = await Promise.all([
    obtenerAdminTienda(fila.id),
    Promise.all([
      obtenerPanelProductos(fila.id, q, Math.floor(Number(sp.pagina)) || 1),
      obtenerBase(),
      seccion === "productos" ? obtenerMedidasUsadas(fila.id, tienda.gruposMedidas.flatMap((g) => g.tallas)) : Promise.resolve([]),
    ]),
  ]);
  if (!user || !esAdmin) {
    return (
      <Aviso titulo="Sin permisos de administrador">
        <p>Tu cuenta no tiene permiso para administrar esta tienda.</p>
        <form action={cerrarSesion} className="mt-4">
          <button className="boton-secundario">Cerrar sesión</button>
        </form>
      </Aviso>
    );
  }

  // 3.5: límite del plan, para avisar si hay productos ocultos
  const { data: limiteFila } = servicioConfigurado
    ? await crearClienteServicio()
        .from("tiendas")
        .select("limite_productos, nombre_plan")
        .eq("id", fila.id)
        .maybeSingle<{ limite_productos: number; nombre_plan: string }>()
    : { data: null };
  const limite = limiteFila?.limite_productos ?? Infinity;
  const nombrePlan = limiteFila?.nombre_plan ?? "";

  const nombreCat = new Map(categorias.map((c) => [c.id, c.nombre]));
  const paginas = Math.max(1, Math.ceil(encontrados / POR_PAGINA_PANEL));
  const enlacePagina = (n: number) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (n > 1) p.set("pagina", String(n));
    const qs = p.toString();
    return `${base}/admin${qs ? `?${qs}` : ""}`;
  };
  const tipo = fila.tipo_negocio_otro || fila.tipo?.nombre;

  const destacar = cambiarDestacado.bind(null, fila.id);
  const mover = moverDestacado.bind(null, fila.id);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <CierreInactividad accion={cerrarSesion} />
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Panel de tu tienda</h1>
          <p className="text-sm text-gray-500">
            {user.email}
            {tipo ? ` · ${tipo}` : ""}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={base || "/"} className="boton-secundario">Ver catálogo</Link>
          <form action={cerrarSesion}>
            <button className="boton-secundario">Cerrar sesión</button>
          </form>
        </div>
      </div>

      {!fila.activa && (
        <p className="mb-4 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-900">
          Tu tienda no es pública: los visitantes no ven el catálogo hasta que tu plan esté pagado.{" "}
          {freemiusConfigurado ? (
            <Link href={`${base}/admin?s=plan`} className="font-semibold underline">Activa o renueva tu plan aquí</Link>
          ) : (
            "Comunícate con tu proveedor para reactivarla."
          )}
        </p>
      )}

      {/* 3.5: en un plan con menos productos (por ejemplo Gratis), los que pasan del límite no se ven en público */}
      {total > limite && (
        <p className="mb-4 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-900">
          Tienes {total} productos y tu plan {nombrePlan ? `(${nombrePlan}) ` : ""}permite {limite}. Los visitantes y la App
          solo ven los {limite} más nuevos; los demás están ocultos, no borrados.{" "}
          {freemiusConfigurado && <Link href={`${base}/admin?s=plan`} className="font-semibold underline">Elige un plan para mostrarlos todos</Link>}
        </p>
      )}

      <nav className="-mx-4 mb-6 flex gap-1 overflow-x-auto border-b px-4" aria-label="Secciones del panel">
        {SECCIONES.map((x) => (
          <Link
            key={x.id}
            href={`${base}/admin${x.id === "productos" ? "" : `?s=${x.id}`}`}
            aria-current={seccion === x.id ? "page" : undefined}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-semibold ${
              seccion === x.id ? "border-marca-600 text-marca-700" : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            {x.nombre}
            {x.id === "destacados" && top.length > 0 && <span className="ml-1 text-xs text-gray-400">({top.length})</span>}
          </Link>
        ))}
      </nav>

      {seccion === "productos" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
          <section className={`${tarjeta} lg:self-start`}>
            <h2 className="mb-4 text-lg font-bold">Agregar producto</h2>
            {categorias.length === 0 ? (
              <p className="text-sm text-gray-600">
                Primero crea al menos una categoría en{" "}
                <Link href={`${base}/admin?s=tienda`} className="font-semibold text-marca-700 hover:underline">Datos y categorías</Link>.
              </p>
            ) : (
              <FormularioProducto categorias={categorias} accion={crearProducto.bind(null, fila.id)} medidas={{ palabra: tienda.palabraMedida, grupos: tienda.gruposMedidas, usadas }} />
            )}
          </section>

          <section className={tarjeta}>
            <h2 className="mb-1 text-lg font-bold">Productos ({total})</h2>
            <p className="mb-3 text-xs text-gray-500">Toca la estrella para poner un producto en “Lo más vendido”.</p>
            {total > POR_PAGINA_PANEL && (
              <form action={`${base}/admin`} className="mb-3 flex gap-2">
                <input type="search" name="q" defaultValue={q} placeholder="Buscar por nombre…" aria-label="Buscar producto" className="campo flex-1 py-2" />
                <button className="boton-secundario">Buscar</button>
              </form>
            )}
            {q && (
              <p className="mb-2 text-sm text-gray-600">
                {encontrados} {encontrados === 1 ? "resultado" : "resultados"} para “{q}” ·{" "}
                <Link href={`${base}/admin`} className="font-medium text-marca-600 hover:underline">Ver todos</Link>
              </p>
            )}
            {productos.length === 0 ? (
              <p className="text-sm text-gray-600">{q ? "No hay productos con ese nombre." : "Aún no hay productos. Agrega el primero con el formulario."}</p>
            ) : (
              <ul className="divide-y">
                {productos.map((p) => (
                  <li key={p.id} className="flex items-center gap-2 py-3 sm:gap-3">
                    <ImagenProducto src={p.imagen_mini_url || p.imagen_url} alt={p.nombre} className="h-14 w-14 shrink-0 rounded-lg sm:h-16 sm:w-16" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{p.nombre}</p>
                      <p className="text-xs text-gray-500">
                        {p.categoria_id ? nombreCat.get(p.categoria_id) : "Sin categoría"}
                        {p.precio != null && <span className="font-semibold text-gray-700"> · {lempiras(p.precio)}</span>}
                      </p>
                      <div className="mt-1 flex gap-4 sm:hidden">
                        <Link href={`${base}/admin/producto/${p.id}`} className="text-sm font-medium text-marca-600 hover:underline">Editar</Link>
                        <BotonEliminar id={p.id} accion={eliminarProducto.bind(null, fila.id)} confirmacion={`¿Eliminar “${p.nombre}”?`} />
                      </div>
                    </div>
                    <BotonDestacado id={p.id} nombre={p.nombre} destacado={Boolean(p.destacado)} accion={destacar} />
                    <div className="hidden items-center gap-3 sm:flex">
                      <Link href={`${base}/admin/producto/${p.id}`} className="text-sm font-medium text-marca-600 hover:underline">Editar</Link>
                      <BotonEliminar id={p.id} accion={eliminarProducto.bind(null, fila.id)} confirmacion={`¿Eliminar “${p.nombre}”?`} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {paginas > 1 && (
              <nav className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm" aria-label="Páginas de productos">
                {pagina > 1 && <Link href={enlacePagina(pagina - 1)} className="boton-secundario">‹ Anterior</Link>}
                <span className="px-1 text-gray-600">Página {pagina} de {paginas}</span>
                {pagina < paginas && <Link href={enlacePagina(pagina + 1)} className="boton-secundario">Siguiente ›</Link>}
              </nav>
            )}
          </section>
        </div>
      )}

      {seccion === "destacados" && (
        <section className={`${tarjeta} max-w-3xl`}>
          <h2 className="text-lg font-bold">Lo más vendido</h2>
          <p className="mb-4 mt-1 text-sm text-gray-600">
            Estos productos salen en el carrusel de arriba de tu catálogo, en este orden. Puedes tener hasta 12. Para agregar más, toca la estrella
            de un producto en la pestaña <Link href={`${base}/admin`} className="font-semibold text-marca-700 hover:underline">Productos</Link>.
          </p>
          {top.length === 0 ? (
            <p className="rounded-lg bg-gray-50 px-3 py-6 text-center text-sm text-gray-600">
              Todavía no marcaste ninguno. Mientras no haya, el carrusel no se muestra.
            </p>
          ) : (
            <ol className="divide-y">
              {top.map((p, i) => (
                <li key={p.id} className="flex items-center gap-2 py-3 sm:gap-3">
                  <span className="w-5 shrink-0 text-center text-sm font-bold text-gray-400">{i + 1}</span>
                  <ImagenProducto src={p.imagen_mini_url || p.imagen_url} alt={p.nombre} className="h-10 w-10 shrink-0 rounded-lg sm:h-14 sm:w-14" />
                  <p className="min-w-0 flex-1 truncate font-medium">{p.nombre}</p>
                  <form action={mover}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="dir" value="arriba" />
                    <button disabled={i === 0} className="boton-secundario h-9 w-9 p-0" aria-label={`Subir ${p.nombre}`}>↑</button>
                  </form>
                  <form action={mover}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="dir" value="abajo" />
                    <button disabled={i === top.length - 1} className="boton-secundario h-9 w-9 p-0" aria-label={`Bajar ${p.nombre}`}>↓</button>
                  </form>
                  <BotonDestacado id={p.id} nombre={p.nombre} destacado accion={destacar} conTexto />
                </li>
              ))}
            </ol>
          )}
        </section>
      )}

      {seccion === "apariencia" && (
        <section className={tarjeta}>
          <h2 className="mb-1 text-lg font-bold">Apariencia de tu tienda</h2>
          <p className="mb-5 text-sm text-gray-600">Elige tus colores, el banner y los textos de la portada. El logo se cambia en “Datos y categorías”.</p>
          <FormularioApariencia
            tienda={fila}
            sugeridos={{ titulo: tienda.tituloPortada, texto: tienda.textoPortada, buscador: tienda.textoBuscador }}
            accion={guardarApariencia.bind(null, fila.id)}
          />
        </section>
      )}

      {seccion === "plan" &&
        (!freemiusConfigurado ? (
          <section className={`${tarjeta} max-w-3xl text-sm text-gray-600`}>El pago en línea todavía no está disponible. Escríbenos por WhatsApp.</section>
        ) : (
          await (async () => {
            const d = await datosPlan(fila.id);
            if (!d.cliente) {
              return <section className={`${tarjeta} max-w-3xl text-sm text-gray-600`}>Tu tienda no tiene un plan asignado. Escríbenos por WhatsApp.</section>;
            }
            return (
              <SeccionPlan
                tiendaId={fila.id}
                correo={user.email ?? d.cliente.correo}
                planes={d.enLinea}
                estado={d.estado}
                checkout={{ productId: FREEMIUS_PRODUCT_ID, publicKey: FREEMIUS_PUBLIC_KEY, sandbox: paramsSandbox() }}
                instalacion={{ fsPlanId: Number(FREEMIUS_PLAN_INSTALACION), usd: PRECIOS_USD[Number(FREEMIUS_PLAN_INSTALACION)]?.unico ?? 0, whatsapp: d.whatsapp }}
              />
            );
          })()
        ))}

      {seccion === "tienda" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className={`${tarjeta} lg:self-start`}>
            <h2 className="mb-4 text-lg font-bold">Datos de la tienda</h2>
            <FormularioTienda config={fila} accion={guardarConfiguracion.bind(null, fila.id)} />
          </section>
          <section className={`${tarjeta} lg:self-start`}>
            <h2 className="mb-3 text-lg font-bold">Categorías</h2>
            <FormularioCategoria accion={crearCategoria.bind(null, fila.id)} />
            <ul className="mt-4 divide-y text-sm">
              {categorias.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2">
                  <span>
                    {c.nombre} <span className="text-gray-400">({conteo[c.id] ?? 0})</span>
                  </span>
                  <BotonEliminar
                    id={c.id}
                    accion={eliminarCategoria.bind(null, fila.id)}
                    confirmacion={`¿Eliminar la categoría “${c.nombre}”? Sus productos quedarán sin categoría.`}
                  />
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
