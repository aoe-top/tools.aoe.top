import type { Entry } from "./types.ts";

// Image group (image-*, color-picker, qr-*). Rows only; bodies live in pages/{lang}/.
// Preset keys are read by tools/media/presets.ts.
export const media: readonly Entry[] = [
  { tool: "image-compressor", langs: ["en"], updated: "2026-12-24" },
  {
    tool: "image-compressor",
    variant: "target-size",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { sizeMode: "target", targetValue: "100", targetUnit: "KB" },
  },
  { tool: "image-converter", langs: ["en"], updated: "2026-12-24" },
  {
    tool: "image-converter",
    variant: "png-to-jpg",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { format: "image/jpeg" },
  },
  {
    tool: "image-converter",
    variant: "webp-to-png",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { format: "image/png" },
  },
  { tool: "image-resize", langs: ["en"], updated: "2026-12-24" },
  { tool: "qr-generator", langs: ["en"], updated: "2026-12-24" },
];
