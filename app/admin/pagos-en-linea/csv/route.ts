// Descarga del informe de pagos en línea en CSV (se abre con Excel). Solo para el administrador (3.4.2).
import { NextResponse, type NextRequest } from "next/server";
import { CICLO, fechaHn, leerFiltrosInforme, pagosDelInforme } from "@/lib/panel/informe-freemius";
import { NOMBRE_TIPO, TIPOS_DEVOLUCION } from "@/lib/pagos-freemius";
import { obtenerClientes, obtenerPlanes } from "@/lib/panel/datos";
import { FREEMIUS_PLAN_INSTALACION } from "@/lib/config";

export const dynamic = "force-dynamic";

const celda = (v: string | number) => {
  const s = String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(request: NextRequest) {
  const f = leerFiltrosInforme(Object.fromEntries(request.nextUrl.searchParams));
  const datos = await pagosDelInforme(f);
  if (!datos) return NextResponse.json({ ok: false }, { status: 401 });
  const [clientes, planes] = await Promise.all([obtenerClientes(), obtenerPlanes()]);
  const cliente = new Map(clientes.map((c) => [c.id, c.negocio]));

  const filas = [
    ["Fecha (Honduras)", "Cliente", "Correo", "Plan", "Forma de pago", "Renovación", "Tipo", "Monto USD", "Prueba", "Licencia", "ID pago"],
    ...datos.pagos.map((p) => [
      fechaHn(p.fecha),
      p.cliente_id ? cliente.get(p.cliente_id) ?? "" : "",
      p.correo,
      String(p.fs_plan_id) === FREEMIUS_PLAN_INSTALACION
        ? "Te la terminamos"
        : planes.find((x) => x.fs_plan_id === p.fs_plan_id)?.nombre ?? p.plan_nombre,
      CICLO[String(p.ciclo)] ?? "",
      p.renovacion ? "Sí" : "No",
      NOMBRE_TIPO[p.tipo] ?? p.tipo,
      (TIPOS_DEVOLUCION.has(p.tipo) ? -p.monto : p.monto).toFixed(2),
      p.sandbox ? "Sí" : "No",
      p.license_id ?? "",
      p.id,
    ]),
  ];
  // BOM + punto y coma: Excel en español lo abre con columnas y tildes correctas
  const csv = "﻿" + filas.map((f) => f.map(celda).join(";")).join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pagos-en-linea_${f.desde}_${f.hasta}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
