"use client";

import BotonAccion from "./BotonAccion";
import { unirAldea } from "@/app/admin/acciones-aldeas";

/** "Dejar esta": une la otra con esta. */
export default function BotonUnirPareja({ de, a, nombre }: { de: number; a: number; nombre: string }) {
  return (
    <BotonAccion accion={unirAldea.bind(null, de, a)} confirmacion={`¿Son la misma aldea? Quedará “${nombre}”.`} className="text-sm font-medium text-marino-700 hover:underline">
      Dejar “{nombre}”
    </BotonAccion>
  );
}
