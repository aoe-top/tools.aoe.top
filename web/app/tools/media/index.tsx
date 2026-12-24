import type { Preset } from "../../content/types";
import { imageTranslate } from "./image-messages";
import { CropTool, TransformTool, WatermarkTool } from "./image-transform";
import { ColorTool, QRGenerator, QRReader } from "./image-utility";
import "./image.css";

// Variant pages pass `preset`; presets.ts lists the keys the transform tools read.
export default function ImageWorkspace({ id, lang, preset }: { id: string; lang: string; preset?: Preset }) {
  const props = { t: imageTranslate(lang), lang };
  switch (id) {
    case "image-converter":
    case "image-compressor":
    case "image-resize":
      return <TransformTool key={id} {...props} id={id} preset={preset} />;
    case "image-crop": return <CropTool key={id} {...props} />;
    case "image-watermark": return <WatermarkTool key={id} {...props} />;
    case "color-picker": return <ColorTool key={id} {...props} />;
    case "qr-generator": return <QRGenerator key={id} {...props} />;
    case "qr-reader": return <QRReader key={id} {...props} />;
    default: return null;
  }
}
