// Shapes shared by the content manifests and page bodies. See docs/seo/content-contract.md.
// Everything under app/content must stay importable by plain Node: relative imports end in
// `.ts`, only erasable TypeScript syntax, and no imports of site.ts or locales/ui.ts.

/** Simple settings a tool applies when it opens on a variant page. */
export type Preset = Readonly<Record<string, string | number | boolean>>;

/** One row of a group manifest (office.ts, media.ts, calc.ts). Rows carry no prose. */
export type Entry = {
  /** Parent tool id from registry.ts `groups`. */
  readonly tool: string;
  /** Slug of /{lang}/tools/{tool}/{variant}. Omit it to add long-form text to the tool page itself. */
  readonly variant?: string;
  /** Languages with a real, written body file in pages/{lang}/. */
  readonly langs: readonly string[];
  /** YYYY-MM-DD of the last real content change. It becomes the sitemap <lastmod>. */
  readonly updated: string;
  /** Variant pages only: settings handed to the tool module as its `preset` prop. */
  readonly preset?: Preset;
};

export type Faq = { readonly q: string; readonly a: string };

/** Body of one long-form page, the default export of pages/{lang}/{tool}[--{variant}].ts. Plain text only. */
export type Article = {
  /** <title> without the brand; the site appends " · {brand}". */
  readonly title: string;
  readonly metaDescription: string;
  readonly h1: string;
  /** Short link and breadcrumb text for variant pages. Defaults to h1. */
  readonly name?: string;
  readonly intro: string;
  readonly steps: readonly string[];
  /** At least one of useCases and examples must be non-empty. */
  readonly useCases?: readonly string[];
  readonly examples?: readonly string[];
  readonly limits: readonly string[];
  readonly faq: readonly Faq[];
  readonly sections?: readonly {
    readonly heading: string;
    readonly body: readonly string[];
  }[];
};
