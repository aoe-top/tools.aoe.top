import type { Entry } from "./types.ts";

// Calculators group (calculator, units, percent, date, ...). Rows only; bodies live in pages/{lang}/.
// Preset keys are documented in tools/local/presets.ts.
export const calc: readonly Entry[] = [
  { tool: "percent", langs: ["en"], updated: "2026-12-24" },
  {
    tool: "percent",
    variant: "percentage-change",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { mode: "change" },
  },
  {
    tool: "percent",
    variant: "percent-off",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { mode: "decrease" },
  },
  { tool: "date", langs: ["en"], updated: "2026-12-24" },
  {
    tool: "date",
    variant: "add-days",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { mode: "dateShift", period: "days" },
  },
  { tool: "units", langs: ["en"], updated: "2026-12-24" },
  {
    tool: "units",
    variant: "fahrenheit-to-celsius",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { category: "temperature", from: "°F", to: "°C", value: 68 },
  },
  {
    tool: "units",
    variant: "gallons-to-liters",
    langs: ["en"],
    updated: "2026-12-24",
    preset: { category: "volume", from: "gal (US)", to: "L", value: 1 },
  },
];
