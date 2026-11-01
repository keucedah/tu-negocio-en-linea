"use client";

export default function BotonImprimir({ texto = "Imprimir", className = "boton-primario" }: { texto?: string; className?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={className}>
      {texto}
    </button>
  );
}
