// Webhook de Freemius (3.4): https://TU-SITIO/api/freemius/webhook
// 1) Revisa la firma secreta  2) guarda el evento  3) vuelve a consultar la licencia en Freemius
// 4) actualiza plan, vencimiento, cancelación y reembolso del cliente (y su tienda).
import { NextResponse } from "next/server";
import { firmaValida, sincronizarLicencia } from "@/lib/freemius";
import { freemiusConfigurado, servicioConfigurado } from "@/lib/config";
import { crearClienteServicio } from "@/lib/supabase/servicio";
import { refrescarCache } from "@/lib/cache";
import { guardarPagoFreemius, type PagoFreemius } from "@/lib/pagos-freemius";

export const dynamic = "force-dynamic";

type Evento = {
  id?: string | number;
  type?: string;
  plugin_id?: string | number;
  data?: Record<string, unknown> | null;
  objects?: {
    license?: { id?: string | number } | null;
    payment?: (PagoFreemius & { license_id?: string | number }) | null;
    subscription?: { license_id?: string | number } | null;
  } | null;
};

/** La licencia del evento, venga donde venga (licencia, pago o suscripción). */
function licenciaDelEvento(e: Evento): number | null {
  const d = (e.data ?? {}) as Record<string, unknown>;
  const candidatos = [e.objects?.license?.id, e.objects?.payment?.license_id, e.objects?.subscription?.license_id, d.license_id];
  for (const c of candidatos) {
    const n = Number(c);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

/** Al abrirla en el navegador: confirma que la dirección existe (no muestra datos). */
export async function GET() {
  return NextResponse.json({ ok: true, mensaje: "Webhook de Freemius activo. Solo acepta avisos de Freemius (POST)." });
}

export async function POST(request: Request) {
  if (!freemiusConfigurado || !servicioConfigurado) {
    return NextResponse.json({ ok: false, mensaje: "Freemius no está configurado" }, { status: 503 });
  }
  const cuerpo = await request.text(); // el texto exacto: la firma se calcula sobre él
  const valida = firmaValida(cuerpo, request.headers.get("x-signature"));
  const sb = crearClienteServicio();

  let evento: Evento = {};
  try {
    evento = JSON.parse(cuerpo) as Evento;
  } catch {
    // cuerpo inválido: se guarda igual para revisarlo
  }
  const licencia = licenciaDelEvento(evento);
  const fila = {
    evento_id: evento.id != null ? String(evento.id) : null,
    tipo: String(evento.type ?? "").slice(0, 80),
    license_id: licencia,
    firma_valida: valida,
    datos: valida ? evento : {}, // de un aviso falso no se guarda el contenido
    resultado: "",
  };

  if (!valida) {
    await sb.from("freemius_eventos").insert({ ...fila, resultado: "Firma inválida: ignorado" });
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  // 3.4.2: cada pago (cobro, reembolso, disputa) se guarda para "Pagos en línea" y los informes
  let notaPago = "";
  if (evento.objects?.payment?.id) {
    const e = await guardarPagoFreemius(evento.objects.payment);
    notaPago = e ? ` · Pago no guardado: ${e}` : " · Pago guardado";
  }

  let resultado = "Sin licencia: nada que actualizar";
  let status = 200;
  if (licencia && evento.type !== "license.deleted") {
    try {
      const r = await sincronizarLicencia(licencia);
      resultado = r.mensaje;
      if (r.ok) refrescarCache();
    } catch (e) {
      // Error al consultar Freemius: se responde 500 para que Freemius lo vuelva a intentar
      resultado = "Error: " + (e instanceof Error ? e.message : "desconocido");
      status = 500;
    }
  } else if (licencia) {
    // Licencia borrada en Freemius: se quita el acceso al cliente que la tenía
    const { data: c } = await sb
      .from("clientes")
      .update({ estado: "suspendido", fs_cancelada: true, fs_actualizado: new Date().toISOString() })
      .eq("fs_license_id", licencia)
      .select("id, tienda_id")
      .maybeSingle();
    if (c?.tienda_id) await sb.from("tiendas").update({ activa: false }).eq("id", c.tienda_id);
    refrescarCache();
    resultado = c ? "Licencia borrada: tienda suspendida" : "Licencia borrada (sin cliente)";
  }

  await sb.from("freemius_eventos").insert({ ...fila, resultado: (resultado + notaPago).slice(0, 500) });
  return NextResponse.json({ ok: status === 200 }, { status });
}
