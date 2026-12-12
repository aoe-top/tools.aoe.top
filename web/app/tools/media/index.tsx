import { imageTranslate } from "./image-messages";
import { CropTool, TransformTool, WatermarkTool } from "./image-transform";
import { ColorTool, QRGenerator, QRReader } from "./image-utility";
import "./image.css";

export default function ImageWorkspace({ id, lang }: { id: string; lang: string }) {
  const props = { t: imageTranslate(lang), lang };
  switch (id) {
    case "image-converter":
    case "image-compressor":
    case "image-resize":
      return <TransformTool key={id} {...props} id={id} />;
    case "image-crop": return <CropTool key={id} {...props} />;
    case "image-watermark": return <WatermarkTool key={id} {...props} />;
    case "color-picker": return <ColorTool key={id} {...props} />;
    case "qr-generator": return <QRGenerator key={id} {...props} />;
    case "qr-reader": return <QRReader key={id} {...props} />;
    default: return null;
  }
}
