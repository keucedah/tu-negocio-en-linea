import type { Metadata } from "next";
import FormularioRegistro from "./FormularioRegistro";
import { obtenerUbicaciones } from "@/lib/panel/ubicaciones";

export const metadata: Metadata = {
  title: "Registra tu negocio gratis",
  description: "Registra tu negocio en línea gratis, publica hasta 5 productos y aparece en la App de Tu Negocio en Línea.",
};

// La lista de departamentos y municipios se vuelve a leer cada 5 minutos
export const revalidate = 300;

export default async function Registro() {
  const ubicaciones = await obtenerUbicaciones();
  return (
    <div className="flex min-h-screen items-center justify-center bg-marino-900 px-4 py-10">
      <FormularioRegistro ubicaciones={ubicaciones} />
    </div>
  );
}
