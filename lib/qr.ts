// Código QR en SVG, hecho en el servidor (3.2: carnet de comisionistas).
import QRCode from "qrcode";

export async function qrSvg(texto: string, color = "#0b1d45"): Promise<string> {
  return QRCode.toString(texto, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: color, light: "#ffffff" } });
}
