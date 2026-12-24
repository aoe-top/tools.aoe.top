import { readFile, readdir, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import {
  fixture,
  languages,
  pageLangs,
  paths,
  updatedAt,
} from "../app/registry.ts";

export function sitemapUrl(base, path, updated = "") {
  return `<url><loc>${base}${path}</loc>${updated ? `<lastmod>${updated}</lastmod>` : ""}</url>`;
}
const entities = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  "#39": "'",
  "#x27": "'",
};
/** Text a reader sees in <body>: scripts, comments and tags removed, entities decoded. */
export function visibleText(html) {
  return html
    .slice(html.indexOf("<body"))
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&(amp|lt|gt|quot|apos|#39|#x27);/g, (_, e) => entities[e])
    .replace(/\s+/g, " ");
}
export function jsonLd(html) {
  return [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ].flatMap(([, json]) => JSON.parse(json)["@graph"] ?? []);
}
/** Throws unless every FAQPage question and answer is also visible on the page, word for word. */
export function checkFaq(html, path) {
  const text = visibleText(html),
    clean = (s) => s.replace(/\s+/g, " ");
  for (const node of jsonLd(html).filter((n) => n["@type"] === "FAQPage"))
    for (const q of node.mainEntity)
      for (const s of [q.name, q.acceptedAnswer.text])
        if (!text.includes(clean(s)))
          throw Error(`FAQ not visible on ${path}: ${s}`);
}
/** Checks one prerendered page and returns whether it belongs in the sitemap. */
export function checkPage(html, path, base, known) {
  const langs = pageLangs(path);
  const alternates = [...html.matchAll(/hrefLang="([^"]+)" href="([^"]+)"/g)];
  if (
    !html.includes(`rel="canonical" href="${base}${path}"`) ||
    !html.includes("<h1") ||
    !html.includes("application/ld+json") ||
    (html.match(/hreflang=/gi) || []).length !== langs.length + 1 ||
    alternates.length !== langs.length + 1 ||
    alternates.some(([, , href]) => {
      const target = href.slice(base.length);
      return target !== "/" && !known.has(target);
    }) ||
    /aggregateRating|"@type":"Review"/.test(html)
  )
    throw Error("Incomplete SEO: " + path);
  checkFaq(html, path);
  return html.includes('<meta name="robots" content="index,follow"/>');
}

const field = (html, re) => html.match(re)?.[1] ?? "";
// shortcut: the de category "Rechner" and the de tool "Rechner" shared this title before the
// check existed. Remove the pair once locales/meta.ts gives the de category its own title.
const knownDuplicates = [["/de/category/calculate", "/de/tools/calculator"]];
/** Throws when two indexable pages of one language share a <title> or a meta description. */
export function checkUnique(pages, allowed = knownDuplicates) {
  for (const [name, re] of [
    ["title", /<title>(.*?)<\/title>/],
    ["description", /<meta name="description" content="([^"]*)"/],
  ]) {
    const seen = new Map();
    for (const { path, html } of pages) {
      const value = field(html, re),
        other = seen.get(value);
      if (
        other &&
        !allowed.some((pair) => pair.includes(other) && pair.includes(path))
      )
        throw Error(`Duplicate ${name} on ${other} and ${path}: ${value}`);
      seen.set(value, path);
    }
  }
}
export const pageIds = (html) =>
  [...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
/** Throws when a same-site link with #id points to a page that has no element with that id. */
export function checkAnchors(pages, base) {
  const ids = new Map(
    pages.map(({ path, html }) => [path, new Set(pageIds(html))]),
  );
  for (const { path, html } of pages) {
    const own = pageIds(html);
    const dup = own.find((id, i) => own.indexOf(id) !== i);
    if (dup) throw Error(`Duplicate id "${dup}" on ${path}`);
    const body = html.slice(html.indexOf("<body"));
    for (const [, href] of body.matchAll(/\shref="([^"]*#[^"]*)"/g)) {
      const local = href.startsWith(base + "/")
        ? href.slice(base.length)
        : href;
      if (!local.startsWith("/") && !local.startsWith("#")) continue;
      const [target, id] = local.split("#");
      const page = target ? target.replace(/\/+$/, "") : path;
      if (!ids.get(page)?.has(id))
        throw Error(
          `Broken anchor on ${path}: ${href} (no id "${id}" on ${page})`,
        );
    }
  }
}

async function main() {
  const base = new URL(process.env.VITE_SITE_URL || "https://tools.aoe.top")
    .origin;
  const out = fixture ? "build/seo-fixture/client" : "build/client",
    xml = '<?xml version="1.0" encoding="UTF-8"?>\n',
    ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
  if (!fixture && paths.some((p) => p.includes("seo-fixture")))
    throw Error("Fixture pages in a production build");
  const known = new Set(paths),
    maps = [],
    all = [];
  for (const lang of Object.keys(languages)) {
    const name = `sitemap-${lang}.xml`,
      urls = [],
      indexable = [];
    for (const path of paths.filter((s) => s.split("/")[1] === lang)) {
      const html = await readFile(`${out}${path}/index.html`, "utf8");
      // Only indexable pages with their own canonical URL go in; lastmod only when on record.
      all.push({ path, html });
      if (checkPage(html, path, base, known)) {
        urls.push(sitemapUrl(base, path, updatedAt(path)));
        indexable.push({ path, html });
      }
    }
    checkUnique(indexable);
    await writeFile(
      `${out}/${name}`,
      `${xml}<urlset xmlns="${ns}">\n${urls.join("\n")}\n</urlset>`,
    );
    maps.push(`<sitemap><loc>${base}/${name}</loc></sitemap>`);
  }
  checkAnchors(all, base);
  await writeFile(
    `${out}/sitemap.xml`,
    `${xml}<sitemapindex xmlns="${ns}">\n${maps.join("\n")}\n</sitemapindex>`,
  );
  await writeFile(
    `${out}/robots.txt`,
    `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${base}/sitemap.xml\n`,
  );
  console.log(
    `Verified ${paths.length} HTML pages. Wrote ${maps.length} sitemaps.`,
  );

  // Serve static gzip siblings with the same cache policy as the original files.
  for (const file of await readdir(out, { recursive: true })) {
    if (!/\.(html|css|js|mjs|xml|svg|wasm)$/.test(file)) continue;
    const data = await readFile(`${out}/${file}`);
    if (data.length > 1024)
      await writeFile(`${out}/${file}.gz`, gzipSync(data));
  }
}
if (import.meta.main) await main();
