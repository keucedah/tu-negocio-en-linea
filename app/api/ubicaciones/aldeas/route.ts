import { NextResponse } from "next/server";
import { crearClientePublico } from "@/lib/supabase/publico";
import { supabaseConfigurado } from "@/lib/config";

/** Aldeas de un municipio (3.6), para sugerirlas mientras se escribe. Públicas y en caché 5 minutos. */
export async function GET(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("municipio"));
  if (!supabaseConfigurado || !Number.isInteger(id) || id <= 0) return NextResponse.json({ aldeas: [] });
  const { data, error } = await crearClientePublico()
    .from("aldeas")
    .select("nombre")
    .eq("municipio_id", id)
    .order("usos", { ascending: false })
    .order("nombre")
    .range(0, 4999);
  return NextResponse.json(
    { aldeas: error ? [] : (data ?? []).map((a) => a.nombre as string) },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=3600" } },
  );
}
