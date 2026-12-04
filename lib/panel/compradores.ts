import { crearClienteServicio } from "@/lib/supabase/servicio";
import { servicioConfigurado } from "@/lib/config";
import { fechaCorta } from "@/lib/negocio";

/** Honduras no cambia de horario: las fechas del filtro se cuentan en hora de Honduras (UTC-6). */
const ZONA = "-06:00";

export type TipoFiltro = "todos" | "anio" | "mes" | "fecha" | "rango";

export type FiltroCompradores = {
  tipo: TipoFiltro;
  anio?: string; // 2026
  mes?: string; // 2026-12
  fecha?: string; // 2026-12-04
  desde?: string;
  hasta?: string;
};

export type Comprador = {
  user_id: string;
  correo: string;
  nombres: string;
  apellidos: string;
  codigo_pais: string;
  celular: string;
  pais: string;
  region: string;
  ciudad: string;
  aldea: string;
  direccion: string;
  referencia: string;
  creado_en: string;
};

const esFecha = (v?: string) => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);
const esMes = (v?: string) => !!v && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);
const esAnio = (v?: string) => !!v && /^\d{4}$/.test(v);

function diaSiguiente(fecha: string) {
  const d = new Date(`${fecha}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/** Lee el filtro de la dirección (?tipo=mes&mes=2026-12). Lo que no sea válido se ignora. */
export function leerFiltro(p: Record<string, string | undefined>): FiltroCompradores {
  const tipo = (["todos", "anio", "mes", "fecha", "rango"] as const).find((t) => t === p.tipo) ?? "todos";
  return { tipo, anio: p.anio, mes: p.mes, fecha: p.fecha, desde: p.desde, hasta: p.hasta };
}

/**
 * Rango [desde, hasta) en ISO para el filtro, o un error si faltan datos.
 * null en desde/hasta = sin límite por ese lado.
 */
export function rangoDe(f: FiltroCompradores): { desde: string | null; hasta: string | null; texto: string } | { error: string } {
  switch (f.tipo) {
    case "todos":
      return { desde: null, hasta: null, texto: "Todos" };
    case "anio":
      if (!esAnio(f.anio)) return { error: "Elige el año." };
      return { desde: `${f.anio}-01-01T00:00:00${ZONA}`, hasta: `${Number(f.anio) + 1}-01-01T00:00:00${ZONA}`, texto: `Año ${f.anio}` };
    case "mes": {
      if (!esMes(f.mes)) return { error: "Elige el mes." };
      const [a, m] = f.mes!.split("-").map(Number);
      const sig = m === 12 ? `${a + 1}-01` : `${a}-${String(m + 1).padStart(2, "0")}`;
      return { desde: `${f.mes}-01T00:00:00${ZONA}`, hasta: `${sig}-01T00:00:00${ZONA}`, texto: `${MESES[m - 1]} ${a}` };
    }
    case "fecha":
      if (!esFecha(f.fecha)) return { error: "Elige la fecha." };
      return { desde: `${f.fecha}T00:00:00${ZONA}`, hasta: `${diaSiguiente(f.fecha!)}T00:00:00${ZONA}`, texto: fechaCorta(f.fecha) };
    case "rango": {
      if (!esFecha(f.desde) && !esFecha(f.hasta)) return { error: "Elige al menos una de las dos fechas del rango." };
      if (esFecha(f.desde) && esFecha(f.hasta) && f.desde! > f.hasta!) return { error: "La fecha «Desde» es después de «Hasta»." };
      return {
        desde: esFecha(f.desde) ? `${f.desde}T00:00:00${ZONA}` : null,
        hasta: esFecha(f.hasta) ? `${diaSiguiente(f.hasta!)}T00:00:00${ZONA}` : null,
        texto: `Del ${esFecha(f.desde) ? fechaCorta(f.desde) : "inicio"} al ${esFecha(f.hasta) ? fechaCorta(f.hasta) : "hoy"}`,
      };
    }
  }
}

export const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** Correos de las cuentas (están en Auth, no en la tabla). */
async function correos(ids: Set<string>): Promise<Map<string, string>> {
  const s = crearClienteServicio();
  const mapa = new Map<string, string>();
  if (ids.size === 0) return mapa;
  // Pocos compradores: uno por uno. Muchos: se recorre la lista de usuarios por páginas.
  if (ids.size <= 30) {
    await Promise.all(
      [...ids].map(async (id) => {
        const { data } = await s.auth.admin.getUserById(id);
        if (data.user?.email) mapa.set(id, data.user.email);
      }),
    );
    return mapa;
  }
  for (let pagina = 1; pagina <= 100; pagina++) {
    const { data, error } = await s.auth.admin.listUsers({ page: pagina, perPage: 1000 });
    if (error || !data) break;
    for (const u of data.users) if (ids.has(u.id) && u.email) mapa.set(u.id, u.email);
    if (data.users.length < 1000 || mapa.size === ids.size) break;
  }
  return mapa;
}

/**
 * Compradores registrados en la App, del más nuevo al más viejo.
 * null = falta la base 3.5 (no existe la tabla) o la clave de servicio.
 */
export async function obtenerCompradores(desde: string | null, hasta: string | null): Promise<Comprador[] | null> {
  if (!servicioConfigurado) return null;
  const s = crearClienteServicio();
  let q = s
    .from("compradores")
    .select("user_id, nombres, apellidos, codigo_pais, celular, pais, region, ciudad, aldea, direccion, referencia, creado_en")
    .order("creado_en", { ascending: false })
    .limit(5000);
  if (desde) q = q.gte("creado_en", desde);
  if (hasta) q = q.lt("creado_en", hasta);
  const { data, error } = await q;
  if (error) return null;
  const filas = (data ?? []) as Omit<Comprador, "correo">[];
  const mapa = await correos(new Set(filas.map((f) => f.user_id)));
  return filas.map((f) => ({ ...f, correo: mapa.get(f.user_id) ?? "" }));
}
