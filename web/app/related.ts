import { categoryOf, groups, ids } from "./registry.ts";

// Ordered related tools per tool id, shown in the "Related tools" block of each tool page and its
// variant pages. Tools missing here keep the default: the first five other tools of the category.
// Each row follows what people usually do before or after the tool, not the category order.
export const related: Readonly<Record<string, readonly string[]>> = {
  // PDF chain: combine, cut, tidy pages, and move between PDF pages and images.
  "pdf-merge": ["pdf-pages", "pdf-split", "image-pdf", "pdf-image"],
  "pdf-split": ["pdf-merge", "pdf-pages", "pdf-image", "image-pdf"],
  "pdf-pages": ["pdf-merge", "pdf-split", "pdf-image", "image-pdf"],
  "pdf-image": [
    "image-pdf",
    "pdf-split",
    "image-compressor",
    "image-converter",
    "image-crop",
  ],
  "image-pdf": [
    "pdf-image",
    "pdf-merge",
    "pdf-pages",
    "image-compressor",
    "image-resize",
  ],
  // Spreadsheet data: Excel to CSV, then CSV to JSON, cleanup and comparison.
  "excel-csv": ["csv-json", "deduplicate", "diff", "json-formatter"],
  "csv-json": ["excel-csv", "json-formatter", "json-yaml"],
  docx: ["word-count", "diff", "html-formatter", "markdown"],
  // Image chain: size and format first, then crop, mark or put the images in a PDF.
  "image-compressor": [
    "image-resize",
    "image-converter",
    "image-crop",
    "image-pdf",
  ],
  "image-converter": [
    "image-compressor",
    "image-resize",
    "image-pdf",
    "pdf-image",
  ],
  "image-resize": [
    "image-compressor",
    "image-crop",
    "image-converter",
    "image-watermark",
  ],
  "image-crop": [
    "image-resize",
    "image-compressor",
    "image-converter",
    "image-watermark",
  ],
  "image-watermark": [
    "image-resize",
    "image-compressor",
    "image-crop",
    "qr-generator",
  ],
  "color-picker": ["color-converter", "css-formatter", "image-crop"],
  // QR codes: encode the link, check the result, then place the PNG on an image or in a PDF.
  "qr-generator": ["qr-reader", "url", "image-watermark", "image-pdf"],
  "qr-reader": ["qr-generator", "url", "image-crop"],
  // Everyday math.
  percent: ["calculator", "units", "date"],
  date: ["timestamp", "units", "calculator"],
  units: ["storage", "calculator", "percent", "base-converter"],
  timestamp: ["date", "units", "json-formatter"],
  // JSON payloads: convert, compare and decode what they carry.
  "json-formatter": ["json-yaml", "csv-json", "diff", "base64"],
};

export function relatedTo(id: string): string[] {
  const list = [...new Set(related[id] ?? [])].filter(
    (k) => k !== id && ids.includes(k),
  );
  return list.length
    ? list
    : groups[categoryOf(id)].filter((k) => k !== id).slice(0, 5);
}
