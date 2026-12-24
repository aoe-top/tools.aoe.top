import type { Config } from "@react-router/dev/config";
import { fixture, paths } from "./app/registry.ts";
export default {
  ssr: false,
  // `yarn test:seo` (VITE_SEO_FIXTURE=1) builds test pages elsewhere, so build/client never has them.
  buildDirectory: fixture ? "build/seo-fixture" : "build",
  prerender: { paths, concurrency: 4 },
  routeDiscovery: { mode: "initial" },
} satisfies Config;
