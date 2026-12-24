import type { Entry } from "./types.ts";

// Office group (excel-csv, csv-json, docx, pdf-*, image-pdf). Rows only; bodies live in pages/{lang}/.
// Preset keys are documented in tools/office/preset.ts.
export const office: readonly Entry[] = [
  { tool: "pdf-merge", langs: ["en"], updated: "2026-12-24" },
  { tool: "pdf-split", langs: ["en"], updated: "2026-12-24" },
  { tool: "pdf-pages", langs: ["en"], updated: "2026-12-24" },
  { tool: "pdf-image", langs: ["en"], updated: "2026-12-24" },
  {
    tool: "pdf-image",
    variant: "pdf-to-jpg",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { imageFormat: "image/jpeg" },
  },
  { tool: "image-pdf", langs: ["en"], updated: "2026-12-24" },
  { tool: "excel-csv", langs: ["en"], updated: "2026-12-24" },
  {
    tool: "excel-csv",
    variant: "csv-to-excel",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { reverse: true },
  },
];
