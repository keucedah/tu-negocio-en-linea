import Link from "next/link";
import FormularioComisionista from "@/components/panel/FormularioComisionista";

export default function NuevoComisionista() {
  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/admin/comisionistas" className="text-sm text-gray-500 hover:underline">← Volver a comisionistas</Link>
      <h1 className="mb-4 mt-2 text-2xl font-bold">Agregar comisionista</h1>
      <div className="tarjeta">
        <FormularioComisionista />
      </div>
    </div>
  );
}
