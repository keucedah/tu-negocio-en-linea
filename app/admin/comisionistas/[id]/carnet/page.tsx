import Link from "next/link";
import { notFound } from "next/navigation";
import BotonImprimir from "@/components/panel/BotonImprimir";
import { CarnetFrente, CarnetReverso } from "@/components/panel/Carnet";
import { enlaceVerificar, obtenerComisionista } from "@/lib/panel/comisionistas";
import { obtenerAjustes } from "@/lib/panel/datos";
import { fechaCorta, hoy } from "@/lib/negocio";
import { formatearCelular } from "@/lib/telefono";
import { urlSitio } from "@/lib/url";
import { qrSvg } from "@/lib/qr";

export const metadata = { title: "Carnet del comisionista" };

export default async function ImprimirCarnet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [c, ajustes, sitio] = await Promise.all([obtenerComisionista(Number(id)), obtenerAjustes(), urlSitio()]);
  if (!c) notFound();
  const qr = await qrSvg(enlaceVerificar(sitio, c.token));
  const negocio = ajustes.nombre_negocio;

  return (
    <div className="space-y-5">
      {/* Al imprimir, solo sale el carnet a tamaño real (85.6 × 54 mm) */}
      <style>{"@page { size: auto; margin: 12mm; } @media print { body { background: #fff !important; } }"}</style>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <Link href={`/admin/comisionistas/${c.id}`} className="text-sm text-gray-500 hover:underline">← Volver a la ficha</Link>
          <h1 className="mt-1 text-2xl font-bold">Carnet de {c.nombre}</h1>
          <p className="text-sm text-gray-600">
            Sale a tamaño de tarjeta (85.6 × 54 mm). Al imprimir, elige <b>Escala 100 %</b> (o “Tamaño real”). Recorta por la línea, dobla al centro y plastifícalo.
          </p>
          {!c.activo && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">Está dado de baja: si escanean este carnet dirá que NO está autorizado.</p>}
        </div>
        <BotonImprimir texto="Imprimir carnet" />
      </div>

      <div className="flex justify-center print:block">
        {/* Frente y reverso juntos: se doblan por la línea del centro */}
        <div className="inline-flex border border-dashed border-gray-400 bg-white" style={{ breakInside: "avoid" }}>
          <CarnetFrente c={c} negocio={negocio} />
          <div className="border-l border-dashed border-gray-400" />
          <CarnetReverso c={c} negocio={negocio} qr={qr} contacto={formatearCelular(ajustes.codigo_pais, ajustes.celular)} emitido={fechaCorta(hoy())} />
        </div>
      </div>
    </div>
  );
}
