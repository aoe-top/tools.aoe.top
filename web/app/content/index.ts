import type { Entry } from "./types.ts";
import { office } from "./office.ts";
import { media } from "./media.ts";
import { calc } from "./calc.ts";
import { developer } from "./developer.ts";
import { fixtures } from "./fixture/index.ts";
export type { Article, Entry, Faq, Preset } from "./types.ts";

// Vite inlines import.meta.env at build time; plain Node (scripts, tests) reads process.env.
const env =
  (import.meta.env && import.meta.env.VITE_SEO_FIXTURE) ||
  globalThis.process?.env?.VITE_SEO_FIXTURE;
/** True only for `yarn test:seo`, which builds the test fixture pages into build/seo-fixture. */
export const fixture = env === "1";

const key = (e: Entry) => e.tool + "/" + (e.variant ?? "");
/** Every content row. In the fixture build, fixture rows replace real rows with the same page. */
export const entries: readonly Entry[] = fixture
  ? [
      ...fixtures,
      ...[...office, ...media, ...calc, ...developer].filter(
        (e) => !fixtures.some((f) => key(f) === key(e)),
      ),
    ]
  : [...office, ...media, ...calc, ...developer];
export const isFixture = (e: Entry) => fixtures.includes(e);
