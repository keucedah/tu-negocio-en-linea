import type { Metadata } from "next";
import FormularioRegistro from "./FormularioRegistro";

export const metadata: Metadata = {
  title: "Crea tu tienda en línea",
  description: "Regístrate, elige tu plan y empieza a vender por WhatsApp hoy mismo.",
};

export default function Registro() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-marino-900 px-4 py-10">
      <FormularioRegistro />
    </div>
  );
}
