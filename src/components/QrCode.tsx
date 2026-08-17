import QRCode from "qrcode";

interface QrCodeProps {
  /** Conteúdo codificado — nesta aplicação, sempre a URL pública de validação. */
  value: string;
  /** Tamanho renderizado em pixels (CSS). */
  size?: number;
  className?: string;
}

/**
 * QR Code REAL gerado no servidor com a biblioteca `qrcode`.
 * Renderiza um SVG vetorial (nítido em tela e na impressão) e é
 * legível por qualquer aplicativo de câmera / leitor de QR Code.
 */
export async function QrCode({ value, size = 240, className }: QrCodeProps) {
  const svg = await QRCode.toString(value, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 2,
    color: { dark: "#0f172a", light: "#ffffff" },
  });

  // Remove width/height fixos para o SVG escalar via CSS mantendo o viewBox.
  const responsiveSvg = svg
    .replace(/\swidth="[^"]*"/, "")
    .replace(/\sheight="[^"]*"/, "")
    .replace("<svg ", '<svg style="width:100%;height:100%;display:block" ');

  return (
    <div
      className={className}
      style={{ width: size, height: size }}
      role="img"
      aria-label="QR Code de validação do associado"
      dangerouslySetInnerHTML={{ __html: responsiveSvg }}
    />
  );
}
