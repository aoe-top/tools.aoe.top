import type { Config } from "@react-router/dev/config";
import { paths } from "./app/registry";
export default {
  ssr: false,
  prerender: { paths, concurrency: 4 },
  routeDiscovery: { mode: "initial" },
} satisfies Config;
