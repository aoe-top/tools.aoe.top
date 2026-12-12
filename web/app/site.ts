import {
  aliases,
  audiences,
  categories,
  categoryOf,
  groups,
  ids,
  languages,
  locale,
  sections,
} from "./registry";
import { labels, type UI } from "./locales/ui";
import { catalog } from "./locales/catalog";
import { phonetics } from "./locales/pinyin";
export const origin = (
  import.meta.env.VITE_SITE_URL || "https://tools.aoe.top"
).replace(/\/+$/, "");
export function resolvePage(path: string) {
  const [, code, part = "", slug = "", ...other] = path
    .replace(/\/+$/, "")
    .split("/");
  const lang = Object.hasOwn(languages, code) ? code : "en";
  const valid = lang === code && !other.length;
  const id = valid && part === "tools" && ids.includes(slug) ? slug : "";
  const cat = id
    ? categoryOf(id)
    : valid && part === "category" && categories.includes(slug)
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
  const title = id ? name(id) : cat ? label(cat) : label(section);
  const description = id
    ? desc(id)
    : cat
      ? groups[cat].map(name).join(" · ")
      : section === "home"
        ? categories.map(label).join(" · ")
        : `${title} · ${t.brand}`;
  const suffix =
    section === "404" ? "/404" : path.slice(base.length).replace(/\/+$/, "");
  const privatePage = ["recent", "favorites", "404"].includes(section);
  const allowAds =
    section === "home" ||
    section === "category" ||
    (cat === "calculate" && id !== "storage");
  return {
    lang,
    t,
    id,
    cat,
    section,
    base,
    title,
    description,
    name,
    desc,
    label,
    suffix,
    privatePage,
    allowAds,
  };
}
export type Page = ReturnType<typeof resolvePage>;
export function metadata(path: string, search: string) {
  const p = resolvePage(path),
    {
      lang,
      t,
      cat,
      id,
      base,
      title,
      description,
      section,
      privatePage,
      suffix,
    } = p;
  const url = origin + base + suffix,
    full = `${title} · ${t.brand}`,
    image = origin + "/share.png";
  const indexable = !privatePage && !new URLSearchParams(search).has("q");
  const crumbs = [
    { name: t.home, url: origin + base },
    ...(cat && id
      ? [{ name: p.label(cat), url: origin + base + "/category/" + cat }]
      : []),
    ...(suffix ? [{ name: title, url }] : []),
  ];
  const graph: object[] = [
    {
      "@type": "WebSite",
      name: t.brand,
      url: origin + base,
      inLanguage: locale(lang),
    },
  ];
  if (id)
    graph.push({
      "@type": "WebApplication",
      name: title,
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
  return [
    { title: full },
    { name: "description", content: description },
    { name: "robots", content: indexable ? "index,follow" : "noindex,follow" },
    { tagName: "link", rel: "canonical", href: url },
    ...Object.keys(languages).map((l) => ({
      tagName: "link",
      rel: "alternate",
      hrefLang: locale(l),
      href: origin + "/" + l + suffix,
    })),
    {
      tagName: "link",
      rel: "alternate",
      hrefLang: "x-default",
      href: origin + (section === "home" ? "/" : "/en" + suffix),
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
