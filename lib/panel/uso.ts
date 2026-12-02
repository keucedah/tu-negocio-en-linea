// Uso de espacio de Supabase para la alerta del panel (3.4.3). Solo servidor.
import { obtenerAdminPanel } from "../supabase/server";

// Límites del plan gratis de Supabase. Si pasas a Pro, cámbialos aquí (8 GB y 100 GB).
export const LIMITE_BASE_MB = 500;
export const LIMITE_ARCHIVOS_MB = 1024;
export const AVISO_PORCENTAJE = 80;

export type UsoPlataforma = { baseMb: number; archivosMb: number; archivos: number; basePct: number; archivosPct: number };

/** null si falta el SQL de la 3.4.3 o no es administrador. */
export async function usoPlataforma(): Promise<UsoPlataforma | null> {
  const { supabase, esAdmin } = await obtenerAdminPanel();
  if (!esAdmin) return null;
  const { data, error } = await supabase.rpc("uso_plataforma");
  const fila = Array.isArray(data) ? data[0] : data;
  if (error || !fila) return null;
  const mb = (b: unknown) => Math.round((Number(b) / 1024 / 1024) * 10) / 10;
  const baseMb = mb(fila.base_bytes);
  const archivosMb = mb(fila.archivos_bytes);
  return {
    baseMb,
    archivosMb,
    archivos: Number(fila.archivos) || 0,
    basePct: Math.round((baseMb / LIMITE_BASE_MB) * 100),
    archivosPct: Math.round((archivosMb / LIMITE_ARCHIVOS_MB) * 100),
  };
}
