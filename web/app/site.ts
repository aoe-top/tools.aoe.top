import {
  aliases,
  audiences,
  categories,
  categoryOf,
  entryOf,
  groups,
  ids,
  languages,
  locale,
  sections,
} from "./registry.ts";
import { labels, type UI } from "./locales/ui.ts";
import { catalog } from "./locales/catalog.ts";
import { phonetics } from "./locales/pinyin.ts";
import { pageCopy } from "./locales/meta.ts";
import { siteProfile } from "./content/site-profile.ts";
import type { Faq } from "./content/types.ts";
import type { PageData } from "./content/load.ts";
// Vite inlines import.meta.env at build time; plain Node (scripts, tests) reads process.env.
export const origin = (
  (import.meta.env && import.meta.env.VITE_SITE_URL) ||
  globalThis.process?.env?.VITE_SITE_URL ||
  "https://tools.aoe.top"
).replace(/\/+$/, "");
export function resolvePage(path: string, data?: PageData | null) {
  const [, code, part = "", slug = "", sub = "", ...other] = path
    .replace(/\/+$/, "")
    .split("/");
  const lang = Object.hasOwn(languages, code) ? code : "en";
  const valid = lang === code && !other.length;
  const entry =
    valid && part === "tools" && sub ? entryOf(slug, sub) : undefined;
  const variant = entry?.langs.includes(lang) ? sub : "";
  const id =
    valid && part === "tools" && ids.includes(slug) && sub === variant
      ? slug
      : "";
  const cat = id
    ? categoryOf(id)
    : valid && part === "category" && !sub && categories.includes(slug)
      ? slug
      : "";
  const section = id
    ? "tools"
    : cat
      ? "category"
      : valid && !slug && (sections.includes(part) || !part)
        ? part || "home"
        : "404";
  const t = labels(lang),
    base = "/" + lang;
  const name = (key: string) => catalog[lang][ids.indexOf(key)][0];
  const desc = (key: string) => catalog[lang][ids.indexOf(key)][1];
  const label = (key: string) => t[key as keyof UI];
  const copy = pageCopy[lang] ?? {},
    catCopy = (cat && copy.categories?.[cat]) || {};
  // A long-form body overrides the catalog name and description on its own page only.
  const article = id ? data?.article : null;
  const home = section === "home";
  const title =
    article?.title ||
    (id
      ? name(id)
      : cat
        ? catCopy.title || label(cat)
        : (home && copy.homeTitle) || label(section));
  const heading =
    article?.h1 ||
    (id
      ? name(id)
      : cat
        ? label(cat)
        : home
          ? copy.homeH1 || `${t.brand} · ${t.home}`
          : title);
  const crumb = variant
    ? article?.name || article?.h1 || name(id)
    : id
      ? name(id)
      : cat
        ? label(cat)
        : title;
  const description =
    article?.metaDescription ||
    (id
      ? desc(id)
      : cat
        ? catCopy.description || groups[cat].map(name).join(" · ")
        : home
          ? copy.homeDescription || categories.map(label).join(" · ")
          : `${title} · ${t.brand}`);
  const intro = (cat ? catCopy.intro : home ? copy.homeIntro : "") || "";
  const suffix =
    section === "404" ? "/404" : path.slice(base.length).replace(/\/+$/, "");
  const privatePage = ["recent", "favorites", "404"].includes(section);
  const allowAds =
    section === "home" ||
    section === "category" ||
    (cat === "calculate" && id !== "storage");
  const found = id ? entryOf(id, variant) : undefined;
  return {
    lang,
    t,
    id,
    variant,
    cat,
    section,
    base,
    title,
    heading,
    crumb,
    description,
    intro,
    /** Languages this exact page exists in. */
    langs: variant ? entry!.langs : Object.keys(languages),
    /** Date of the last content change of a long-form page in this language. */
    updated: found?.langs.includes(lang) ? found.updated : "",
    preset: variant ? entry!.preset : undefined,
    name,
    desc,
    label,
    suffix,
    privatePage,
    allowAds,
  };
}
export type Page = ReturnType<typeof resolvePage>;
/** Same page in another language, or the parent tool when this page has no such translation. */
export function switchPath(p: Page, lang: string) {
  return "/" + lang + (p.langs.includes(lang) ? p.suffix : "/tools/" + p.id);
}
/** Questions shown in a long-form page's FAQ block. FAQPage JSON-LD uses this same list. */
export function faqList(p: Page, data?: PageData | null): Faq[] {
  const article = p.id ? data?.article : null;
  if (!article) return [];
  const list = [...article.faq];
  const g = data?.guide;
  if (g?.question && !list.some((f) => f.q === g.question))
    list.push({ q: g.question, a: g.answer });
  if (!list.some((f) => f.q === p.t.faq))
    list.push({
      q: p.t.faq,
      a: ["ip", "whois"].includes(p.id) ? p.t.online : p.t.local,
    });
  return list;
}
export function metadata(path: string, search: string, data?: PageData | null) {
  const p = resolvePage(path, data),
    {
      lang,
      t,
      cat,
      id,
      variant,
      base,
      title,
      description,
      section,
      privatePage,
      suffix,
      langs,
    } = p;
  const url = origin + base + suffix,
    full = `${title} · ${t.brand}`,
    image = origin + "/share.png";
  const indexable = !privatePage && !new URLSearchParams(search).has("q");
  const crumbs = [
    { name: t.home, url: origin + base },
    ...(id
      ? [{ name: p.label(cat), url: origin + base + "/category/" + cat }]
      : []),
    ...(variant
      ? [{ name: p.name(id), url: origin + base + "/tools/" + id }]
      : []),
    ...(suffix ? [{ name: p.crumb, url }] : []),
  ];
  const graph: object[] = [
    {
      "@type": "WebSite",
      name: t.brand,
      url: origin + base,
      inLanguage: locale(lang),
    },
  ];
  if (section === "home") {
    // One entity in every language: a fixed name, the localized brands as alternateName.
    const { name, sameAs } = siteProfile.organization;
    const [main, ...other] = [
      ...new Set([
        name,
        ...["en", ...Object.keys(languages)].map((l) => labels(l).brand),
      ]),
    ].filter(Boolean);
    graph.push({
      "@type": "Organization",
      "@id": origin + "/#organization",
      name: main,
      alternateName: other,
      url: origin,
      logo: origin + "/logo-mt.png",
      ...(sameAs.length ? { sameAs } : {}),
    });
  }
  if (id)
    graph.push({
      "@type": "WebApplication",
      name: variant ? p.heading : p.name(id),
      url,
      description,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    });
  if (crumbs.length > 1)
    graph.push({
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(({ name, url }, i) => ({
        "@type": "ListItem",
        name,
        item: url,
        position: i + 1,
      })),
    });
  const faq = faqList(p, data);
  if (faq.length)
    graph.push({
      "@type": "FAQPage",
      mainEntity: faq.map(({ q, a }) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  return [
    { title: full },
    { name: "description", content: description },
    { name: "robots", content: indexable ? "index,follow" : "noindex,follow" },
    { tagName: "link", rel: "canonical", href: url },
    // hreflang lists only the languages this page really exists in.
    ...langs.map((l) => ({
      tagName: "link",
      rel: "alternate",
      hrefLang: locale(l),
      href: origin + "/" + l + suffix,
    })),
    {
      tagName: "link",
      rel: "alternate",
      hrefLang: "x-default",
      href:
        origin +
        (section === "home"
          ? "/"
          : "/" + (langs.includes("en") ? "en" : langs[0]) + suffix),
    },
    ...Object.entries({
      title: full,
      description,
      image,
      url,
      type: "website",
      site_name: t.brand,
    }).map(([key, content]) => ({ property: "og:" + key, content })),
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: image },
    { "script:ld+json": { "@context": "https://schema.org", "@graph": graph } },
  ];
}
export const sceneKeys = ["work", "code", "study"];
const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\s_-]/g, "");
export function results(p: Page, query: string, scene: string) {
  const set = audiences[sceneKeys.indexOf(scene)]?.flatMap(
    (k) => groups[k] || [k],
  );
  const tokens = query.trim().split(/\s+/).map(normalize);
  return ids.filter(
    (id, i) =>
      (!set || set.includes(id)) &&
      tokens.every((q) =>
        [
          id,
          aliases[id] || "",
          phonetics[i],
          p.name(id),
          p.desc(id),
          catalog.zh[i][0],
          catalog.en[i][0],
          p.label(categoryOf(id)),
        ].some((text) => normalize(text).includes(q)),
      ),
  );
}
