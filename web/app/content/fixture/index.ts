import type { Entry } from "../types.ts";

// Test-only rows. index.ts includes them only when VITE_SEO_FIXTURE=1 (yarn test:seo), which also
// moves the build to build/seo-fixture, so build/client and its sitemaps never contain them.
// Bodies live in fixture/{lang}/, not pages/, so they never collide with real pages.
export const fixtures: readonly Entry[] = [
  { tool: "json-formatter", langs: ["en"], updated: "2026-12-24" },
  {
    tool: "json-formatter",
    variant: "seo-fixture",
    langs: ["en"],
    updated: "2026-12-23",
    preset: { indent: "4" },
  },
];
