import type { Preset } from "../../content/types";

// Preset keys the office tools read on variant pages (rows in app/content/office.ts):
// - reverse: true opens excel-csv as CSV → Excel and csv-json as JSON → CSV.
// - imageFormat: "image/jpeg" opens pdf-image with JPEG output; anything else keeps PNG.
// Presets only set the first state; the user can still change it. Unknown keys and values are ignored.
export function officePreset(id: string, preset?: Preset) {
  return {
    reverse: (id === "excel-csv" || id === "csv-json") && preset?.reverse === true,
    imageFormat: id === "pdf-image" && preset?.imageFormat === "image/jpeg" ? "image/jpeg" as const : "image/png" as const,
  };
}
