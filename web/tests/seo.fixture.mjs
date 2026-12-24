// End-to-end SEO chain on the fixture build. Run with `yarn test:seo`, which first builds
// build/seo-fixture with VITE_SEO_FIXTURE=1. Checks the built HTML, not the source.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { jsonLd, visibleText } from "../scripts/seo.mjs";
import { fixture, paths } from "../app/registry.ts";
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

test("category and sitemap pages link the variant in its language only", () => {
  assert.ok(html("/en/category/developer").includes(`href="${variant}"`));
  assert.ok(html("/en/sitemap").includes(`href="${variant}"`));
  assert.ok(!html("/zh/sitemap").includes("seo-fixture"));
  assert.ok(!html("/en/category/office").includes("seo-fixture"));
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
  assert.equal((en.match(/<lastmod>/g) || []).length, 2);
  assert.ok(!zh.includes("<lastmod>"));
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
