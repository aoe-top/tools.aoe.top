// Build-time loader: page.tsx's loader is the only browser-side caller, and React Router drops
// it from the client bundle, so page bodies reach each page as loader data instead of JS.
// Plain Node (tests, scripts) can import this file too.
import { entryOf, groups, ids, variants } from "../registry.ts";
import { guide } from "../locales/guides.ts";
import { isFixture } from "./index.ts";
import type { Article } from "./types.ts";

export type Guide = ReturnType<typeof guide>;
/** A link to a variant page, labelled in the page's language. */
export type VariantLink = { tool: string; href: string; name: string };
export type PageData = {
  /** Short 10-language guide of a tool page; null on variant pages. */
  guide: Guide | null;
  /** Long-form body of this exact page in this language, if one exists. */
  article: Article | null;
  /** Variant pages to list: of this tool, this category, or (on /sitemap) every tool. */
  links: VariantLink[];
};

export async function loadArticle(lang: string, tool: string, variant = "") {
  const e = entryOf(tool, variant);
  if (!e?.langs.includes(lang)) return null;
  const file = tool + (variant ? "--" + variant : "");
  const mod: { default: Article } = isFixture(e)
    ? await import(`./fixture/${lang}/${file}.ts`)
    : await import(`./pages/${lang}/${file}.ts`);
  return mod.default;
}

async function linksTo(lang: string, tools: string[], skip = "") {
  const list = variants.filter(
    (e) =>
      tools.includes(e.tool) && e.langs.includes(lang) && e.variant !== skip,
  );
  return Promise.all(
    list.map(async (e) => {
      const a = await loadArticle(lang, e.tool, e.variant);
      return {
        tool: e.tool,
        href: `/${lang}/tools/${e.tool}/${e.variant}`,
        name: a?.name || a?.h1 || e.variant!,
      };
    }),
  );
}

export async function pageData(p: {
  lang: string;
  id: string;
  variant: string;
  cat: string;
  section: string;
}): Promise<PageData | null> {
  const { lang, id, variant, cat, section } = p;
  if (id)
    return {
      guide: variant ? null : guide(id, lang),
      article: await loadArticle(lang, id, variant),
      links: await linksTo(lang, [id], variant),
    };
  if (section === "category" || section === "sitemap")
    return {
      guide: null,
      article: null,
      links: await linksTo(lang, section === "sitemap" ? ids : groups[cat]),
    };
  return null;
}
