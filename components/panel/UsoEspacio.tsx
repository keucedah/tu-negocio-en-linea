import { AVISO_PORCENTAJE, LIMITE_ARCHIVOS_MB, LIMITE_BASE_MB, type UsoPlataforma } from "@/lib/panel/uso";

function Barra({ titulo, usado, limite, pct }: { titulo: string; usado: number; limite: number; pct: number }) {
  const alerta = pct >= AVISO_PORCENTAJE;
  const color = pct >= 95 ? "bg-red-600" : alerta ? "bg-amber-500" : "bg-green-600";
  const fmt = (mb: number) => (mb >= 1024 ? `${(mb / 1024).toFixed(2)} GB` : `${mb.toLocaleString("es-HN")} MB`);
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span className="font-semibold">{titulo}</span>
        <span className={alerta ? "font-bold text-amber-700" : "text-gray-600"}>{fmt(usado)} de {fmt(limite)} ({pct} %)</span>
      </div>
      <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-gray-200">
        <div className={`h-full ${color}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
    </div>
  );
}

/** Espacio usado en Supabase, con aviso al pasar del 80 % (3.4.3). */
export default function UsoEspacio({ uso }: { uso: UsoPlataforma | null }) {
  if (!uso) {
    return (
      <p className="tarjeta text-sm text-gray-600">
        Espacio usado: falta ejecutar <b>supabase/actualizacion-3.4.3-uso.sql</b> en Supabase para verlo.
      </p>
    );
  }
  const alerta = uso.basePct >= AVISO_PORCENTAJE || uso.archivosPct >= AVISO_PORCENTAJE;
  return (
    <section className={`tarjeta space-y-3 ${alerta ? "border-2 border-amber-400 bg-amber-50" : ""}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold">Espacio en Supabase (plan gratis)</h2>
        <span className="text-xs text-gray-500">{uso.archivos.toLocaleString("es-HN")} imágenes guardadas</span>
      </div>
      <Barra titulo="Base de datos" usado={uso.baseMb} limite={LIMITE_BASE_MB} pct={uso.basePct} />
      <Barra titulo="Imágenes" usado={uso.archivosMb} limite={LIMITE_ARCHIVOS_MB} pct={uso.archivosPct} />
      {alerta && (
        <p className="text-sm font-semibold text-amber-900">
          ⚠ Pasaste el {AVISO_PORCENTAJE} %. Borra residuos en “Registros sueltos” o pasa a Supabase Pro antes de que se llene: al llenarse, no se podrán subir fotos nuevas.
        </p>
      )}
    </section>
  );
}
