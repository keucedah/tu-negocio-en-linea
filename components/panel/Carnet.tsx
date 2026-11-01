/* eslint-disable @next/next/no-img-element */
// Carnet del comisionista (3.2), tamaño de tarjeta de crédito: 85.6 × 54 mm, frente y reverso.
import { Simbolo } from "@/components/Marca";
import { formatearCelular } from "@/lib/telefono";
import type { Comisionista } from "@/lib/panel/types";

const MARINO = "#0b1d45";
const NARANJA = "#ea580c";

const tarjeta: React.CSSProperties = {
  width: "85.6mm",
  height: "54mm",
  borderRadius: "3mm",
  overflow: "hidden",
  background: "#fff",
  border: "0.2mm solid #d1d5db",
  position: "relative",
  fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif',
  color: "#111827",
  WebkitPrintColorAdjust: "exact",
  printColorAdjust: "exact",
  breakInside: "avoid",
  flexShrink: 0,
};

function Cabecera({ negocio, subtitulo }: { negocio: string; subtitulo: string }) {
  return (
    <div style={{ background: MARINO, color: "#fff", height: "11mm", display: "flex", alignItems: "center", gap: "2mm", padding: "0 3mm" }}>
      <span style={{ width: "7mm", height: "7mm", display: "block", flexShrink: 0 }}><Simbolo className="h-full w-full" /></span>
      <div style={{ minWidth: 0, lineHeight: 1.15 }}>
        <p style={{ fontSize: "2.9mm", fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{negocio}</p>
        <p style={{ fontSize: "1.9mm", fontWeight: 700, letterSpacing: "0.3mm", color: "#fdba74" }}>{subtitulo}</p>
      </div>
    </div>
  );
}

const Franja = () => <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: "2mm", background: NARANJA }} />;

export function CarnetFrente({ c, negocio }: { c: Comisionista; negocio: string }) {
  const fila = (etiqueta: string, valor: string) =>
    valor ? (
      <p style={{ fontSize: "2.2mm", lineHeight: 1.35 }}>
        <span style={{ color: "#6b7280" }}>{etiqueta} </span>
        <b>{valor}</b>
      </p>
    ) : null;
  return (
    <div style={tarjeta}>
      <Cabecera negocio={negocio} subtitulo="COMISIONISTA AUTORIZADO" />
      <div style={{ display: "flex", gap: "3mm", padding: "3mm 3mm 0 3mm" }}>
        <div style={{ width: "21mm", height: "27mm", borderRadius: "1.5mm", overflow: "hidden", background: "#f3f4f6", flexShrink: 0, border: `0.5mm solid ${NARANJA}` }}>
          {c.foto_url ? (
            <img src={c.foto_url} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
          ) : (
            <span style={{ display: "grid", placeItems: "center", height: "100%", fontSize: "9mm" }}>🙂</span>
          )}
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <p style={{ fontSize: "3.3mm", fontWeight: 800, lineHeight: 1.15, color: MARINO }}>{c.nombre}</p>
          <p style={{ marginTop: "1.2mm", display: "inline-block", background: NARANJA, color: "#fff", borderRadius: "1mm", padding: "0.4mm 1.6mm", fontSize: "3mm", fontWeight: 800 }}>
            {c.codigo}
          </p>
          <div style={{ marginTop: "1.2mm" }}>
            {fila("Identidad", c.identidad)}
            {fila("Celular", formatearCelular(c.codigo_pais, c.celular))}
            {fila("Zona", c.zona)}
          </div>
        </div>
      </div>
      <Franja />
    </div>
  );
}

export function CarnetReverso({
  c,
  negocio,
  qr,
  contacto,
  emitido,
}: {
  c: Comisionista;
  negocio: string;
  /** SVG del QR. */
  qr: string;
  contacto: string;
  emitido: string;
}) {
  return (
    <div style={tarjeta}>
      <Cabecera negocio={negocio} subtitulo="VERIFICA ESTE CARNET" />
      <div style={{ display: "flex", gap: "3mm", padding: "2.5mm 3mm 0 3mm" }}>
        <div style={{ width: "28mm", height: "28mm", flexShrink: 0 }} dangerouslySetInnerHTML={{ __html: qr.replace("<svg ", '<svg width="100%" height="100%" ') }} />
        <div style={{ minWidth: 0, flex: 1, fontSize: "2.1mm", lineHeight: 1.35 }}>
          <p style={{ fontSize: "2.6mm", fontWeight: 800, color: MARINO }}>Escanea el código con la cámara de tu celular</p>
          <p style={{ marginTop: "0.8mm" }}>Te dice si {c.codigo} está autorizado hoy.</p>
          <p style={{ marginTop: "0.8mm", fontWeight: 700 }}>El comisionista no recibe dinero. Los pagos se hacen solo a {negocio}.</p>
          {contacto && <p style={{ marginTop: "0.8mm", color: "#374151" }}>Dudas: WhatsApp {contacto}</p>}
        </div>
      </div>
      <p style={{ position: "absolute", left: "3mm", right: "3mm", bottom: "2.8mm", fontSize: "1.8mm", color: "#6b7280", display: "flex", justifyContent: "space-between" }}>
        <span>Personal e intransferible</span>
        <span>Emitido: {emitido}</span>
      </p>
      <Franja />
    </div>
  );
}
