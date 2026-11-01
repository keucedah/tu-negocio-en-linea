// Comisionistas en tu panel (3.2): lectura y datos de ejemplo para el modo demostración.
import { supabaseConfigurado } from "../config";
import { crearClienteServidor } from "../supabase/server";
import type { Comisionista } from "./types";

const COLUMNAS = "id, codigo, nombre, identidad, direccion, codigo_pais, celular, zona, foto_url, foto_path, activo, notas, token, creado_en";

export const comisionistasDemo: Comisionista[] = [
  {
    id: 1, codigo: "V01", nombre: "María José Hernández", identidad: "1701-1995-00123", direccion: "Barrio El Centro, Langue, Valle",
    codigo_pais: "504", celular: "98765432", zona: "Langue y Nacaome", foto_url: null, foto_path: null, activo: true, notas: "",
    token: "0b6f3c1e-8a4d-4c3b-9f2e-1d5a7c9e0b11", creado_en: "2026-10-15T15:00:00Z",
  },
  {
    id: 2, codigo: "V02", nombre: "Carlos Alberto Martínez", identidad: "0601-1990-04567", direccion: "Colonia Las Palmas, Choluteca",
    codigo_pais: "504", celular: "33445566", zona: "Choluteca", foto_url: null, foto_path: null, activo: false, notas: "Dejó de trabajar con nosotros.",
    token: "7c2a9e4b-1f3d-4e6a-8b5c-2a9d4f6e8c22", creado_en: "2026-10-20T15:00:00Z",
  },
];

const aComisionista = (c: Comisionista): Comisionista => ({ ...c, id: Number(c.id) });

/** null = falta ejecutar el SQL de la 3.2. */
export async function obtenerComisionistas(): Promise<Comisionista[] | null> {
  if (!supabaseConfigurado) return comisionistasDemo;
  const supabase = await crearClienteServidor();
  const { data, error } = await supabase.from("comisionistas").select(COLUMNAS).order("id");
  if (error) return null;
  return (data as unknown as Comisionista[]).map(aComisionista);
}

export async function obtenerComisionista(id: number): Promise<Comisionista | null> {
  if (!Number.isInteger(id)) return null;
  if (!supabaseConfigurado) return comisionistasDemo.find((c) => c.id === id) ?? null;
  const supabase = await crearClienteServidor();
  const { data } = await supabase.from("comisionistas").select(COLUMNAS).eq("id", id).maybeSingle();
  return data ? aComisionista(data as unknown as Comisionista) : null;
}

/** Dirección que abre el QR del carnet. */
export const enlaceVerificar = (sitio: string, token: string) => `${sitio}/verificar/${token}`;
