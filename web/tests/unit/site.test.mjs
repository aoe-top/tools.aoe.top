import assert from "node:assert/strict";
import test from "node:test";

// Each test file runs in its own process, so the fixture rows stay inside this file.
process.env.VITE_SEO_FIXTURE = "1";
const { resolvePage, metadata, switchPath, faqList } =
  await import("../../app/site.ts");
const {
  categories,
  categoryOf,
  entries,
  entryOf,
  groups,
  ids,
  languages,
  pageLangs,
  paths,
  updatedAt,
  variantPaths,
} = await import("../../app/registry.ts");
const { pageData } = await import("../../app/content/load.ts");
const { labels } = await import("../../app/locales/ui.ts");
const { catalog } = await import("../../app/locales/catalog.ts");
const fixtureArticle = (
  await import("../../app/content/fixture/en/json-formatter--seo-fixture.ts")
).default;

const variant = "/en/tools/json-formatter/seo-fixture";
const all = Object.keys(languages);
// Expected variant pages come straight from the manifest rows (fixture rows included), so real
// content rows from any group need no test edits.
const rows = entries.filter((e) => e.variant);
const href = (lang, e) => `/${lang}/tools/${e.tool}/${e.variant}`;
const manifestVariants = rows.flatMap((e) => e.langs.map((l) => href(l, e)));
async function head(path) {
  const data = await pageData(resolvePage(path));
  const tags = metadata(path, "", data);
  return {
    data,
    tags,
    title: tags.find((t) => t.title)?.title,
    description: tags.find((t) => t.name === "description")?.content,
    alternates: tags.filter((t) => t.rel === "alternate"),
    graph: tags.find((t) => t["script:ld+json"])["script:ld+json"]["@graph"],
  };
}

test("variant URLs resolve to their parent tool and unknown ones are 404", async () => {
  const p = resolvePage(variant, await pageData(resolvePage(variant)));
  assert.equal(p.section, "tools");
  assert.equal(p.id, "json-formatter");
  assert.equal(p.variant, "seo-fixture");
  assert.equal(p.cat, "developer");
  assert.deepEqual(p.langs, ["en"]);
  assert.deepEqual(p.preset, { indent: "4" });
  assert.equal(p.heading, fixtureArticle.h1);
  assert.equal(p.crumb, fixtureArticle.name);
  assert.equal(p.updated, "2026-12-23");
  assert.ok(!ids.includes("seo-fixture"));
  for (const path of [
    "/de/tools/json-formatter/seo-fixture",
    "/en/tools/json-formatter/unknown",
    "/en/tools/json-formatter/seo-fixture/extra",
    "/en/tools/not-a-tool/seo-fixture",
    "/en/tools/password/seo-fixture",
    "/en/category/developer/seo-fixture",
    "/en/about/seo-fixture",
    "/xx/tools/json-formatter/seo-fixture",
    "/zh/not-a-tool",
  ])
    assert.equal(resolvePage(path).section, "404", path);
  for (const [path, section] of [
    ["/zh", "home"],
    ["/en/tools/password", "tools"],
    ["/jp/category/office", "category"],
    ["/ko/sitemap", "sitemap"],
    ["/en/tools/json-formatter/", "tools"],
  ])
    assert.equal(resolvePage(path).section, section, path);
});

test("language switch keeps translated pages and falls back to the parent tool", () => {
  const p = resolvePage(variant);
  assert.equal(switchPath(p, "en"), variant);
  assert.equal(switchPath(p, "de"), "/de/tools/json-formatter");
  assert.equal(
    switchPath(resolvePage("/zh/tools/units"), "de"),
    "/de/tools/units",
  );
  assert.equal(
    switchPath(resolvePage("/zh/category/office"), "it"),
    "/it/category/office",
  );
  assert.equal(switchPath(resolvePage("/zh"), "fr"), "/fr");
});

test("hreflang lists exactly the languages each page exists in", async () => {
  const known = new Set(paths);
  let old = 0;
  for (const path of paths) {
    const { alternates } = await head(path);
    const langs = pageLangs(path);
    assert.equal(alternates.length, langs.length + 1, path);
    assert.deepEqual(
      alternates
        .slice(0, -1)
        .map((a) => a.href.replace(/^https?:\/\/[^/]+/, "")),
      langs.map((l) => "/" + l + path.replace(/^\/[^/]+/, "")),
      path,
    );
    const xDefault = alternates.at(-1);
    assert.equal(xDefault.hrefLang, "x-default");
    const target = xDefault.href.replace(/^https?:\/\/[^/]+/, "");
    assert.ok(target === "/" || known.has(target), path);
    if (variantPaths.includes(path)) {
      const [, , , tool, slug] = path.split("/");
      assert.deepEqual(langs, entryOf(tool, slug).langs, path);
    } else if (langs.length === all.length) old++;
  }
  assert.equal(old, paths.length - manifestVariants.length);
  const { alternates } = await head(variant);
  assert.deepEqual(
    alternates.map((a) => [a.hrefLang, a.href]),
    [
      ["en", "https://tools.aoe.top" + variant],
      ["x-default", "https://tools.aoe.top" + variant],
    ],
  );
  assert.equal((await head("/zh/tools/password")).alternates.length, 11);
});

test("structured data matches the page type and the visible FAQ list", async () => {
  for (const path of paths) {
    const { graph, data } = await head(path);
    const types = graph.map((n) => n["@type"]);
    const p = resolvePage(path, data);
    assert.equal(types.includes("Organization"), p.section === "home", path);
    assert.equal(types.includes("WebApplication"), !!p.id, path);
    assert.equal(types.includes("FAQPage"), !!data?.article, path);
    assert.doesNotMatch(
      JSON.stringify(graph),
      /aggregateRating|"Review"|ratingValue|HowTo/,
      path,
    );
    const faq = graph.find((n) => n["@type"] === "FAQPage");
    if (faq)
      assert.deepEqual(
        faq.mainEntity.map((q) => ({ q: q.name, a: q.acceptedAnswer.text })),
        faqList(p, data),
        path,
      );
  }
  const { graph, title, description } = await head(variant);
  assert.equal(title, `${fixtureArticle.title} · XiaoMo Toolbox`);
  assert.equal(description, fixtureArticle.metaDescription);
  assert.deepEqual(
    graph
      .find((n) => n["@type"] === "BreadcrumbList")
      .itemListElement.map((i) => i.name),
    ["All tools", "Developer tools", "JSON Formatter", fixtureArticle.name],
  );
  assert.deepEqual(
    faqList(resolvePage(variant), {
      article: fixtureArticle,
      guide: null,
      links: [],
    }).slice(0, 2),
    fixtureArticle.faq,
  );
});

test("a long-form body overrides only its own page and merges the short guide into the FAQ", async () => {
  const en = await head("/en/tools/json-formatter");
  assert.equal(en.title, "Fixture JSON Formatter Guide · XiaoMo Toolbox");
  assert.equal(en.alternates.length, 11);
  const p = resolvePage("/en/tools/json-formatter", en.data);
  assert.equal(p.heading, "Fixture JSON Formatter");
  const qs = faqList(p, en.data).map((f) => f.q);
  assert.deepEqual(qs, [
    "Fixture parent question?",
    en.data.guide.question,
    labels("en").faq,
  ]);
  const zh = await head("/zh/tools/json-formatter");
  assert.equal(zh.data.article, null);
  assert.ok(!zh.graph.some((n) => n["@type"] === "FAQPage"));
  assert.equal(
    zh.title,
    `${catalog.zh[ids.indexOf("json-formatter")][0]} · 小莫工具箱`,
  );
});

test("lastmod dates come from the manifest and variant pages are linked, never orphaned", async () => {
  assert.deepEqual(variantPaths, manifestVariants);
  assert.deepEqual(
    paths.filter((p) => p.split("/").length === 5),
    manifestVariants,
  );
  assert.equal(new Set(manifestVariants).size, manifestVariants.length);
  assert.equal(updatedAt(variant), "2026-12-23");
  assert.equal(updatedAt("/en/tools/json-formatter"), "2026-12-24");
  assert.equal(updatedAt("/zh/tools/json-formatter"), "");
  assert.equal(updatedAt("/en/tools/password"), "");
  assert.equal(updatedAt("/en"), "");
  assert.ok(paths.includes(variant));
  assert.ok(!paths.includes("/zh/tools/json-formatter/seo-fixture"));
  // A date only on the exact page and language of a manifest row; every other page has none.
  for (const path of paths) {
    const [, lang, part, tool = "", slug = ""] = path.split("/");
    const row =
      part === "tools" &&
      entries.find(
        (e) =>
          e.tool === tool &&
          (e.variant ?? "") === slug &&
          e.langs.includes(lang),
      );
    assert.equal(updatedAt(path), (row && row.updated) || "", path);
  }
  // Tool pages list their own variants, category pages those of their tools, /sitemap all of
  // them, and a variant page its siblings, always in the page's own language.
  const listed = (lang, tools, skip = "") =>
    rows
      .filter(
        (e) =>
          tools.includes(e.tool) &&
          e.langs.includes(lang) &&
          e.variant !== skip,
      )
      .map((e) => href(lang, e));
  const linked = new Map();
  for (const path of paths) {
    const p = resolvePage(path);
    const got = (await pageData(p))?.links.map((l) => l.href) ?? [];
    const want = p.id
      ? listed(p.lang, [p.id], p.variant)
      : p.section === "sitemap"
        ? listed(p.lang, ids)
        : p.section === "category"
          ? listed(p.lang, groups[p.cat])
          : [];
    assert.deepEqual(got, want, path);
    for (const h of got) {
      assert.ok(h.startsWith(`/${p.lang}/`), `${path} links ${h}`);
      assert.ok(manifestVariants.includes(h), `${path} links ${h}`);
      if (p.section === "category")
        assert.equal(categoryOf(h.split("/")[3]), p.cat, `${path} links ${h}`);
    }
    linked.set(path, got);
  }
  for (const lang of all)
    assert.deepEqual(
      [...linked.get(`/${lang}/sitemap`)].sort(),
      manifestVariants.filter((v) => v.startsWith(`/${lang}/`)).sort(),
      lang,
    );
  for (const v of manifestVariants) {
    const [, lang, , tool] = v.split("/");
    for (const from of [
      `/${lang}/tools/${tool}`,
      `/${lang}/category/${categoryOf(tool)}`,
      `/${lang}/sitemap`,
    ])
      assert.ok(linked.get(from).includes(v), `${from} misses ${v}`);
  }
  for (const path of [
    "/en/tools/json-formatter",
    "/en/category/developer",
    "/en/sitemap",
  ])
    assert.ok(linked.get(path).includes(variant), path);
  for (const path of ["/zh/tools/json-formatter", "/zh/sitemap", variant])
    assert.ok(!linked.get(path).includes(variant), path);
  // A category whose tools have no variant in that language links none (English first).
  const bare = ["en", ...all.filter((l) => l !== "en")]
    .flatMap((l) => categories.map((c) => `/${l}/category/${c}`))
    .find(
      (path) => !listed(path.split("/")[1], groups[path.split("/")[3]]).length,
    );
  assert.ok(bare, "some category page has no variants");
  assert.deepEqual(linked.get(bare), [], bare);
});

test("home and category copy overrides apply per language and keep defaults when empty", async () => {
  const { pageCopy } = await import("../../app/locales/meta.ts");
  // Start from empty English copy, then put the real copy back afterwards.
  const saved = { ...pageCopy.en };
  for (const k of Object.keys(saved)) delete pageCopy.en[k];
  const before = resolvePage("/en"),
    cat = resolvePage("/en/category/image");
  assert.equal(before.title, "All tools");
  assert.equal(before.heading, "XiaoMo Toolbox · All tools");
  assert.equal(before.intro, "");
  pageCopy.en.homeTitle = "Free online tools";
  pageCopy.en.homeH1 = "Online tools that run in your browser";
  pageCopy.en.homeIntro = "Intro.";
  pageCopy.en.categories = {
    image: { title: "Image tools", intro: "Cat intro." },
  };
  try {
    const home = resolvePage("/en"),
      image = resolvePage("/en/category/image");
    assert.equal(
      metadata("/en", "")[0].title,
      "Free online tools · XiaoMo Toolbox",
    );
    assert.equal(home.heading, "Online tools that run in your browser");
    assert.equal(home.description, before.description);
    assert.equal(home.intro, "Intro.");
    assert.equal(image.title, "Image tools");
    assert.equal(image.heading, cat.heading);
    assert.equal(image.crumb, cat.crumb);
    assert.equal(image.intro, "Cat intro.");
    assert.equal(resolvePage("/de").title, resolvePage("/de").label("home"));
  } finally {
    for (const k of ["homeTitle", "homeH1", "homeIntro", "categories"])
      delete pageCopy.en[k];
    Object.assign(pageCopy.en, saved);
  }
});

test("every UI label has all ten languages", async () => {
  for (const lang of all)
    for (const [k, v] of Object.entries(labels(lang)))
      assert.ok(v, `${lang} ${k}`);
});
