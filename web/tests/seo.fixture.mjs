// End-to-end SEO chain on the fixture build. Run with `yarn test:seo`, which first builds
// build/seo-fixture with VITE_SEO_FIXTURE=1. Checks the built HTML, not the source.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { jsonLd, visibleText } from "../scripts/seo.mjs";
import {
  entries,
  fixture,
  groups,
  ids,
  languages,
  paths,
  variantPaths,
} from "../app/registry.ts";
import { fixtures } from "../app/content/fixture/index.ts";
import { loadArticle } from "../app/content/load.ts";
import { guide } from "../app/locales/guides.ts";
import parent from "../app/content/fixture/en/json-formatter.ts";
import body from "../app/content/fixture/en/json-formatter--seo-fixture.ts";

const out = "build/seo-fixture/client",
  site = "https://tools.aoe.top",
  variant = "/en/tools/json-formatter/seo-fixture";
const html = (path) => readFileSync(`${out}${path}/index.html`, "utf8");
const hreflang = (h) =>
  [...h.matchAll(/hrefLang="([^"]+)" href="([^"]+)"/g)].map(([, l, u]) => [
    l,
    u,
  ]);
const types = (h) => jsonLd(h).map((n) => n["@type"]);
// Expected variant links and dates come from the manifest rows (fixture rows included).
const listed = (lang, tools, skip = "") =>
  entries
    .filter(
      (e) =>
        e.variant &&
        tools.includes(e.tool) &&
        e.langs.includes(lang) &&
        e.variant !== skip,
    )
    .map((e) => `/${lang}/tools/${e.tool}/${e.variant}`);
const updated = (path) => {
  const [, lang, part, tool = "", slug = ""] = path.split("/");
  const row =
    part === "tools" &&
    entries.find(
      (e) =>
        e.tool === tool && (e.variant ?? "") === slug && e.langs.includes(lang),
    );
  return (row && row.updated) || "";
};
const variantHrefs = (h) => [
  ...new Set(
    [...h.matchAll(/href="(\/[a-z]{2}\/tools\/[^/"#?]+\/[^/"#?]+)"/g)].map(
      (m) => m[1],
    ),
  ),
];
const escape = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const unescape = (s) =>
  s.replace(
    /&(amp|lt|gt|quot);/g,
    (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"' })[e],
  );

test("fixture build is separate from build/client", () => {
  assert.equal(fixture, true);
  assert.ok(paths.includes(variant));
  assert.ok(!existsSync(`build/client${variant}/index.html`));
});

test("variant page source has its own title, description, canonical, hreflang and JSON-LD", () => {
  const h = html(variant);
  assert.equal(
    h.match(/<title>(.*?)<\/title>/)[1],
    `${body.title} · XiaoMo Toolbox`,
  );
  assert.equal(
    unescape(h.match(/<meta name="description" content="([^"]*)"/)[1]),
    body.metaDescription,
  );
  assert.ok(h.includes(`<link rel="canonical" href="${site}${variant}"/>`));
  assert.ok(h.includes('<meta name="robots" content="index,follow"/>'));
  assert.deepEqual(hreflang(h), [
    ["en", site + variant],
    ["x-default", site + variant],
  ]);
  assert.deepEqual(types(h), [
    "WebSite",
    "WebApplication",
    "BreadcrumbList",
    "FAQPage",
  ]);
  assert.equal((h.match(/<h1\b/g) || []).length, 1);
  assert.ok(h.includes(`<h1>${body.h1}</h1>`));
  const text = visibleText(h);
  for (const s of [
    body.intro,
    ...body.steps,
    ...body.limits,
    body.sections[0].body[0],
  ])
    assert.ok(text.includes(s), s);
  const faq = jsonLd(h).find((n) => n["@type"] === "FAQPage").mainEntity;
  assert.ok(faq.length >= body.faq.length);
  for (const q of faq)
    assert.ok(text.includes(q.name) && text.includes(q.acceptedAnswer.text));
  assert.equal(text.split("How to use").length - 1, 1);
  // Breadcrumb Home > category > tool > variant, visible and in JSON-LD.
  assert.match(
    h,
    /<nav class="crumb">.*href="\/en\/category\/developer".*href="\/en\/tools\/json-formatter".*<span>Fixture variant<\/span><\/nav>/,
  );
  assert.ok(
    !existsSync(`${out}/de/tools/json-formatter/seo-fixture/index.html`),
  );
});

test("parent tool page keeps 10 languages and merges the long-form body with the short guide", () => {
  const en = html("/en/tools/json-formatter"),
    zh = html("/zh/tools/json-formatter");
  assert.equal(hreflang(en).length, 11);
  assert.equal(hreflang(zh).length, 11);
  assert.ok(types(en).includes("FAQPage"));
  assert.ok(!types(zh).includes("FAQPage"));
  const text = visibleText(en);
  assert.equal(text.split("How to use").length - 1, 1);
  assert.ok(text.includes(parent.intro) && text.includes(parent.steps[0]));
  const short = guide("json-formatter", "en");
  assert.ok(
    text.includes(short.question) && text.includes(short.answer),
    "short guide Q&A kept",
  );
  assert.ok(
    !text.includes(short.steps),
    "short guide steps replaced by the long-form steps",
  );
  assert.ok(en.includes(`href="${variant}"`), "parent lists its variant");
  assert.ok(
    !zh.includes("seo-fixture"),
    "en-only variant is not linked from zh",
  );
});

test("tool, category and sitemap pages link exactly their variants, in their own language only", async () => {
  for (const path of paths) {
    const [, lang, part, tool = "", slug = ""] = path.split("/");
    const found = variantHrefs(html(path));
    for (const h of found) {
      assert.ok(h.startsWith(`/${lang}/`), `${path} links ${h}`);
      assert.ok(variantPaths.includes(h), `${path} links ${h}`);
    }
    let want =
      part === "tools"
        ? listed(lang, [tool], slug)
        : part === "category"
          ? listed(lang, groups[tool])
          : part === "sitemap"
            ? listed(lang, ids)
            : null;
    if (!want) continue;
    // A body may also link a variant from one of its sections.
    if (part === "tools")
      for (const sec of (await loadArticle(lang, tool, slug))?.sections ?? [])
        for (const l of sec.links ?? [])
          if (variantPaths.includes(l.href)) want.push(l.href);
    assert.deepEqual(found.sort(), [...new Set(want)].sort(), path);
  }
  assert.ok(html("/en/category/developer").includes(`href="${variant}"`));
  assert.ok(html("/en/sitemap").includes(`href="${variant}"`));
  assert.ok(!html("/zh/sitemap").includes("seo-fixture"));
  assert.ok(!html("/en/category/office").includes("seo-fixture"));
});

test("fixture sections render their h2 anchors, column-header tables and same-site links", async () => {
  assert.ok(
    body.sections.some((sec) => sec.id && sec.table && sec.links?.length),
    "the fixture covers ids, tables and links",
  );
  for (const e of fixtures)
    for (const lang of e.langs) {
      const path = `/${lang}/tools/${e.tool}${e.variant ? "/" + e.variant : ""}`;
      const h = html(path);
      for (const sec of (await loadArticle(lang, e.tool, e.variant)).sections ??
        []) {
        if (sec.id) {
          assert.ok(
            h.includes(`<h2 id="${sec.id}">${escape(sec.heading)}</h2>`),
            `${path} #${sec.id}`,
          );
          assert.equal(h.split(`id="${sec.id}"`).length - 1, 1, sec.id);
        }
        if (sec.table) {
          const head = sec.table.head
            .map((c) => `<th scope="col">${escape(c)}</th>`)
            .join("");
          const rows = sec.table.rows
            .map(
              (r) =>
                `<tr>${r.map((c) => `<td>${escape(c)}</td>`).join("")}</tr>`,
            )
            .join("");
          assert.ok(h.includes(`<thead><tr>${head}</tr></thead>`), path);
          assert.ok(h.includes(`<tbody>${rows}</tbody>`), path);
        }
        for (const l of sec.links ?? []) {
          assert.ok(
            h.includes(`href="${l.href}">${escape(l.text)}</a>`),
            `${path} ${l.href}`,
          );
          const [target, anchor] = l.href.split("#");
          assert.ok(paths.includes(target), l.href);
          if (anchor)
            assert.ok(html(target).includes(`id="${anchor}"`), l.href);
        }
      }
    }
});

test("sitemaps list indexable pages with real lastmod values only", () => {
  const en = readFileSync(`${out}/sitemap-en.xml`, "utf8"),
    zh = readFileSync(`${out}/sitemap-zh.xml`, "utf8");
  assert.ok(
    en.includes(
      `<url><loc>${site}${variant}</loc><lastmod>2026-12-23</lastmod></url>`,
    ),
  );
  assert.ok(
    en.includes(
      `<url><loc>${site}/en/tools/json-formatter</loc><lastmod>2026-12-24</lastmod></url>`,
    ),
  );
  assert.ok(
    zh.includes(`<url><loc>${site}/zh/tools/json-formatter</loc></url>`),
  );
  for (const lang of Object.keys(languages)) {
    const map = readFileSync(`${out}/sitemap-${lang}.xml`, "utf8");
    const urls = [
      ...map.matchAll(
        /<url><loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g,
      ),
    ].map(([, loc, lastmod = ""]) => [loc.slice(site.length), lastmod]);
    assert.equal(urls.length, (map.match(/<url>/g) || []).length, lang);
    // Every variant page of this language, and no other.
    assert.deepEqual(
      urls.map(([p]) => p).filter((p) => p.split("/").length === 5),
      variantPaths.filter((p) => p.startsWith(`/${lang}/`)),
      lang,
    );
    // A lastmod only where a manifest row of that exact page and language has a date.
    for (const [path, lastmod] of urls)
      assert.equal(lastmod, updated(path), path);
    assert.equal(
      (map.match(/<lastmod>/g) || []).length,
      entries.filter((e) => e.updated && e.langs.includes(lang)).length,
      lang,
    );
  }
  for (const map of [en, zh])
    assert.doesNotMatch(map, /\/(404|recent|favorites)</);
  assert.equal(
    readFileSync(`${out}/robots.txt`, "utf8"),
    `User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${site}/sitemap.xml\n`,
  );
});

test("home has Organization and long-form text never ships in JavaScript", () => {
  assert.ok(types(html("/en")).includes("Organization"));
  assert.ok(!types(html("/en/tools/password")).includes("Organization"));
  for (const file of readdirSync(`${out}/assets`).filter((f) =>
    f.endsWith(".js"),
  ))
    assert.ok(
      !readFileSync(`${out}/assets/${file}`, "utf8").includes(body.intro),
      file,
    );
});
