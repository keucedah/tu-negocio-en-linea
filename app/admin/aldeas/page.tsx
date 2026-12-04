import Link from "next/link";
import ElegirMunicipioAldeas from "@/components/panel/ElegirMunicipioAldeas";
import FilaAldea, { type AldeaFila } from "@/components/panel/FilaAldea";
import BotonUnirPareja from "@/components/panel/BotonUnirPareja";
import Formulario from "@/components/panel/Formulario";
import { agregarAldea } from "../acciones-aldeas";
import { nombreMunicipio, obtenerUbicaciones } from "@/lib/panel/ubicaciones";
import { obtenerAdminPanel } from "@/lib/supabase/server";
import { supabaseConfigurado } from "@/lib/config";
import { sugerencias } from "@/lib/ubicaciones/parecido";

type Fila = { id: number; municipio_id: number; nombre: string; origen: string; usos: number; revisada: boolean };
type Pareja = { municipio_id: number; id_a: number; nombre_a: string; usos_a: number; id_b: number; nombre_b: string; usos_b: number; parecido: number };

const VISTAS = [
  { id: "nuevas", texto: "Nuevas por revisar" },
  { id: "parecidas", texto: "Posibles repetidas" },
  { id: "municipio", texto: "Por municipio" },
] as const;

/**
 * Aldeas (3.6). La lista se forma sola: cada aldea que alguien escribe al registrarse se guarda y se le
 * sugiere a los siguientes. Aquí se revisan las nuevas, se corrigen, se unen las repetidas y se agregan.
 */
export default async function Aldeas({ searchParams }: { searchParams: Promise<{ vista?: string; municipio?: string }> }) {
  const sp = await searchParams;
  const vista = VISTAS.find((v) => v.id === sp.vista)?.id ?? "nuevas";
  const municipioId = Number(sp.municipio) || null;
  const ubicaciones = await obtenerUbicaciones();

  if (!supabaseConfigurado) return <p className="tarjeta text-gray-600">Modo demostración: conecta Supabase para ver las aldeas.</p>;
  const { supabase } = await obtenerAdminPanel();

  // Para "Unir con…": las aldeas del mismo municipio que más se parecen
  const delMunicipio = new Map<number, Fila[]>();
  async function aldeasDe(ids: number[]) {
    const faltan = [...new Set(ids)].filter((id) => !delMunicipio.has(id));
    if (!faltan.length) return;
    const { data } = await supabase.from("aldeas").select("id, municipio_id, nombre, origen, usos, revisada").in("municipio_id", faltan).range(0, 19999);
    for (const id of faltan) delMunicipio.set(id, []);
    for (const a of (data ?? []) as Fila[]) delMunicipio.get(a.municipio_id)!.push(a);
  }
  const parecidasA = (a: Fila) =>
    sugerencias((delMunicipio.get(a.municipio_id) ?? []).filter((x) => x.id !== a.id), a.nombre, (x) => x.nombre, 8, 0.5).map((x) => ({ id: x.id, nombre: x.nombre }));
  const fila = (a: Fila, conLugar: boolean): AldeaFila => ({ ...a, lugar: conLugar ? nombreMunicipio(a.municipio_id, ubicaciones) : undefined });

  let contenido: React.ReactNode = null;
  let falta = false;

  if (vista === "nuevas") {
    const { data, error } = await supabase
      .from("aldeas")
      .select("id, municipio_id, nombre, origen, usos, revisada")
      .eq("origen", "usuario")
      .eq("revisada", false)
      .order("creado_en", { ascending: false })
      .limit(200);
    falta = !!error;
    const lista = (data ?? []) as Fila[];
    await aldeasDe(lista.map((a) => a.municipio_id));
    contenido = lista.length ? (
      <ul className="divide-y">
        {lista.map((a) => (
          <FilaAldea key={a.id} aldea={fila(a, true)} parecidas={parecidasA(a)} />
        ))}
      </ul>
    ) : (
      <p className="text-gray-600">No hay aldeas nuevas por revisar.</p>
    );
  } else if (vista === "parecidas") {
    const { data, error } = await supabase.rpc("aldeas_parecidas", { p_municipio: null, p_limite: 200 });
    falta = !!error;
    const pares = (data ?? []) as Pareja[];
    contenido = pares.length ? (
      <ul className="divide-y text-sm">
        {pares.map((p) => (
          <li key={`${p.id_a}-${p.id_b}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <p>
                <b>{p.nombre_a}</b> <span className="text-gray-400">({p.usos_a})</span> y <b>{p.nombre_b}</b> <span className="text-gray-400">({p.usos_b})</span>
              </p>
              <p className="text-xs text-gray-500">{nombreMunicipio(p.municipio_id, ubicaciones)}</p>
            </div>
            <span className="flex flex-wrap gap-3">
              <BotonUnirPareja de={p.id_b} a={p.id_a} nombre={p.nombre_a} />
              <BotonUnirPareja de={p.id_a} a={p.id_b} nombre={p.nombre_b} />
              <Link href={`/admin/aldeas?vista=municipio&municipio=${p.municipio_id}`} className="text-sm text-gray-500 hover:underline">
                Ver municipio
              </Link>
            </span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-gray-600">No hay aldeas que se parezcan entre sí en las que escribió la gente.</p>
    );
  } else {
    let lista: Fila[] = [];
    if (municipioId) {
      await aldeasDe([municipioId]);
      lista = (delMunicipio.get(municipioId) ?? []).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    }
    contenido = (
      <div className="space-y-4">
        <ElegirMunicipioAldeas ubicaciones={ubicaciones} municipioId={municipioId} />
        {municipioId && (
          <>
            <Formulario accion={agregarAldea} boton="+ Agregar" limpiar className="flex flex-wrap items-start gap-2" claseBoton="boton-primario">
              <input type="hidden" name="municipio_id" value={municipioId} />
              <input name="nombre" maxLength={80} className="campo min-w-[200px] flex-1" placeholder={`Aldea nueva en ${nombreMunicipio(municipioId, ubicaciones)}`} aria-label="Aldea nueva" />
            </Formulario>
            <p className="text-sm text-gray-600">
              {lista.length} {lista.length === 1 ? "aldea" : "aldeas"} en {nombreMunicipio(municipioId, ubicaciones)}
            </p>
            <ul className="divide-y">
              {lista.map((a) => (
                <FilaAldea key={a.id} aldea={fila(a, false)} parecidas={parecidasA(a)} />
              ))}
            </ul>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Aldeas</h1>
        <p className="text-sm text-gray-600">
          La lista se forma sola: cada aldea que alguien escribe al registrarse se guarda y se le sugiere a los siguientes. Aquí corriges las mal
          escritas y unes las repetidas; al corregir o unir, también se corrige en clientes, tiendas y compradores.
        </p>
      </div>
      <nav className="flex flex-wrap gap-2">
        {VISTAS.map((v) => (
          <Link
            key={v.id}
            href={`/admin/aldeas?vista=${v.id}${v.id === "municipio" && municipioId ? `&municipio=${municipioId}` : ""}`}
            className={`rounded-full px-4 py-1.5 text-sm font-semibold ${vista === v.id ? "bg-marino-900 text-white" : "bg-white text-gray-700 shadow-sm hover:bg-gray-100"}`}
          >
            {v.texto}
          </Link>
        ))}
      </nav>
      <section className="tarjeta">
        {falta ? (
          <p className="text-gray-600">
            Para usar esta sección, ejecuta primero <b>actualizacion-3.6.sql</b> y <b>actualizacion-3.6-aldeas.sql</b> en Supabase y recarga la página.
          </p>
        ) : (
          contenido
        )}
      </section>
    </div>
  );
}
