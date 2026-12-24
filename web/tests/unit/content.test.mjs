import assert from "node:assert/strict";
import test from "node:test";
import { office } from "../../app/content/office.ts";
import { media } from "../../app/content/media.ts";
import { calc } from "../../app/content/calc.ts";
import { developer } from "../../app/content/developer.ts";
import { entries, fixture } from "../../app/content/index.ts";
import { fixtures } from "../../app/content/fixture/index.ts";
import { loadArticle } from "../../app/content/load.ts";
import body from "../../app/content/fixture/en/json-formatter--seo-fixture.ts";
import {
  categoryOf,
  groups,
  ids,
  languages,
  paths,
} from "../../app/registry.ts";

const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const rowKeys = ["tool", "variant", "langs", "updated", "preset"];
const bodyKeys = [
  "title",
  "metaDescription",
  "h1",
  "name",
  "intro",
  "steps",
  "useCases",
  "examples",
  "limits",
  "faq",
  "sections",
];
const sectionKeys = ["heading", "id", "body", "table", "links"];
const brand = /xiaomo\s*toolbox|小莫工具箱/i;
// Ids the site renders itself in a slug shape (tool cards, Radix menus).
const reservedId = /^(card|radix)-/;
const known = new Set(paths);
const pagePath = (lang, e) =>
  `/${lang}/tools/${e.tool}${e.variant ? "/" + e.variant : ""}`;
const text = (v) => typeof v === "string" && v.trim() === v && v.length > 0;
const texts = (v) => Array.isArray(v) && v.every(text);

function checkRows(list, where) {
  const seen = new Set();
  for (const e of list) {
    const at = `${where}: ${e.tool}/${e.variant ?? ""}`;
    assert.deepEqual(
      Object.keys(e).filter((k) => !rowKeys.includes(k)),
      [],
      at,
    );
    assert.ok(ids.includes(e.tool), `${at} unknown tool`);
    assert.ok(
      e.variant === undefined || slug.test(e.variant),
      `${at} bad slug`,
    );
    assert.ok(e.langs.length && new Set(e.langs).size === e.langs.length, at);
    for (const l of e.langs)
      assert.ok(Object.hasOwn(languages, l), `${at} ${l}`);
    assert.match(e.updated, /^\d{4}-\d{2}-\d{2}$/, at);
    const day = Date.parse(e.updated + "T00:00:00Z");
    assert.ok(new Date(day).toISOString().startsWith(e.updated), `${at} date`);
    assert.ok(day <= Date.now() + 86400000, `${at} updated is in the future`);
    if (e.preset !== undefined) {
      assert.ok(e.variant, `${at} preset needs a variant`);
      for (const v of Object.values(e.preset))
        assert.ok(["string", "number", "boolean"].includes(typeof v), at);
    }
    const key = e.tool + "/" + (e.variant ?? "");
    assert.ok(!seen.has(key), `${at} duplicate row`);
    seen.add(key);
  }
}
function checkBody(a, at) {
  assert.ok(a && typeof a === "object", `${at} has no default export`);
  assert.deepEqual(
    Object.keys(a).filter((k) => !bodyKeys.includes(k)),
    [],
    at,
  );
  for (const k of ["title", "metaDescription", "h1", "intro"])
    assert.ok(text(a[k]), `${at} ${k}`);
  assert.ok(!brand.test(a.title), `${at} title must not contain the brand`);
  assert.ok(a.title.length <= 43, `${at} title over 43 characters`);
  assert.ok(
    a.metaDescription.length >= 50 && a.metaDescription.length <= 160,
    `${at} metaDescription must be 50-160 characters`,
  );
  assert.ok(a.name === undefined || text(a.name), `${at} name`);
  for (const k of ["steps", "limits"])
    assert.ok(texts(a[k]) && a[k].length, `${at} ${k}`);
  for (const k of ["useCases", "examples"])
    assert.ok(a[k] === undefined || texts(a[k]), `${at} ${k}`);
  assert.ok(
    a.useCases?.length || a.examples?.length,
    `${at} needs useCases or examples`,
  );
  assert.ok(
    a.faq.length && a.faq.every((f) => text(f.q) && text(f.a)),
    `${at} faq`,
  );
  assert.equal(
    new Set(a.faq.map((f) => f.q)).size,
    a.faq.length,
    `${at} repeated question`,
  );
  checkSections(a, at);
}
function checkSections(a, at) {
  const seen = new Set();
  for (const s of a.sections ?? []) {
    const where = `${at} section "${s.heading}"`;
    const extra = (o, keys) => Object.keys(o).filter((k) => !keys.includes(k));
    assert.deepEqual(extra(s, sectionKeys), [], where);
    assert.ok(text(s.heading) && texts(s.body) && s.body.length, where);
    if (s.id !== undefined) {
      assert.ok(slug.test(s.id), `${where} id must be a lowercase slug`);
      assert.ok(
        !reservedId.test(s.id),
        `${where} id ${s.id} is used by the site`,
      );
      assert.ok(!seen.has(s.id), `${where} repeats id ${s.id}`);
      seen.add(s.id);
    }
    if (s.table !== undefined) {
      const { head, rows } = s.table;
      assert.deepEqual(extra(s.table, ["head", "rows"]), [], where);
      assert.ok(texts(head) && head.length, `${where} table head`);
      assert.ok(Array.isArray(rows) && rows.length, `${where} table rows`);
      for (const row of rows) {
        assert.ok(texts(row), `${where} table cells must be plain text`);
        assert.equal(row.length, head.length, `${where} row width`);
      }
    }
    if (s.links !== undefined) {
      assert.ok(Array.isArray(s.links) && s.links.length, `${where} links`);
      for (const l of s.links) {
        assert.deepEqual(extra(l, ["href", "text"]), [], where);
        assert.ok(text(l.text), `${where} link text`);
      }
    }
  }
}
/** Checks every section link against registry paths and the ids of the target bodies. */
function checkLinks(pages) {
  const idsOf = new Map(
    pages.map(({ path, a }) => [
      path,
      new Set((a.sections ?? []).map((s) => s.id).filter(Boolean)),
    ]),
  );
  for (const { path, a, tool } of pages)
    for (const s of a.sections ?? [])
      for (const { href } of s.links ?? []) {
        const where = `${path} section "${s.heading}" link ${href}`;
        const m = href.match(/^(\/[^#?\s]*)(?:#(.*))?$/);
        assert.ok(m && known.has(m[1]), `${where}: unknown path`);
        assert.equal(
          m[1].split("/")[1],
          path.split("/")[1],
          `${where}: other language`,
        );
        if (m[2] === undefined) continue;
        assert.ok(slug.test(m[2]), `${where}: anchor must be a lowercase slug`);
        const [, , part, target] = m[1].split("/");
        assert.ok(
          part === "tools" && categoryOf(target) === categoryOf(tool),
          `${where}: anchors may only target pages of the same group`,
        );
        assert.ok(
          idsOf.get(m[1])?.has(m[2]),
          `${where}: no such id on the target page`,
        );
      }
}

test("manifests import in plain Node and the fixture stays out of normal builds", () => {
  assert.equal(fixture, false);
  assert.deepEqual(entries, [...office, ...media, ...calc, ...developer]);
  assert.ok(!paths.some((p) => p.includes("seo-fixture")));
});

test("every manifest row is valid and belongs to its group file", () => {
  checkRows([...office, ...media, ...calc, ...developer], "all");
  for (const [list, group] of [
    [office, "office"],
    [media, "image"],
    [calc, "calculate"],
    [developer, "developer"],
  ])
    for (const e of list)
      assert.ok(groups[group].includes(e.tool), `${e.tool} is not in ${group}`);
});

test("every row has a complete body in each listed language, with unique titles", async () => {
  const titles = new Set(),
    pages = [];
  for (const e of entries)
    for (const lang of e.langs) {
      const at = `pages/${lang}/${e.tool}${e.variant ? "--" + e.variant : ""}.ts`;
      const a = await loadArticle(lang, e.tool, e.variant);
      checkBody(a, at);
      pages.push({ path: pagePath(lang, e), a, tool: e.tool });
      for (const t of [`${lang} ${a.title}`, `${lang} h1 ${a.h1}`]) {
        assert.ok(!titles.has(t), `${at} repeats ${t}`);
        titles.add(t);
      }
    }
  checkLinks(pages);
});

test("fixture rows and bodies follow the same contract", async () => {
  checkRows(fixtures, "fixture");
  const pages = [];
  for (const e of fixtures)
    for (const lang of e.langs) {
      const file = e.tool + (e.variant ? "--" + e.variant : "");
      const mod = await import(`../../app/content/fixture/${lang}/${file}.ts`);
      checkBody(mod.default, `fixture/${lang}/${file}.ts`);
      pages.push({ path: pagePath(lang, e), a: mod.default, tool: e.tool });
    }
  checkLinks(pages);
});

test("section ids, links and tables reject bad input; titles stay short and unbranded", () => {
  const parent = {
    path: "/en/tools/json-formatter",
    tool: "json-formatter",
    a: { sections: [{ heading: "P", id: "dpi", body: ["p"] }] },
  };
  const page = (section, path = "/en/tools/json-formatter/x") => ({
    path,
    tool: "json-formatter",
    a: { ...body, sections: [{ heading: "S", body: ["b"], ...section }] },
  });
  const ok = (section) => {
    const p = page(section);
    checkBody(p.a, "case");
    checkLinks([parent, p]);
  };
  ok({
    id: "fine-id",
    links: [{ href: "/en/tools/json-formatter#dpi", text: "t" }],
  });
  ok({
    links: [
      { href: "/en/tools/word-count", text: "cross-group path without anchor" },
    ],
  });
  ok({ table: { head: ["a", "b"], rows: [["1", "2"]] } });
  for (const [section, error] of [
    [{ id: "Bad_Id" }, /lowercase slug/],
    [{ id: "card-pdf-merge" }, /used by the site/],
    [{ table: { head: ["a", "b"], rows: [["1"]] } }, /row width/],
    [{ table: { head: ["a"], rows: [[1]] } }, /plain text/],
    [{ extra: 1 }, /section/],
    [{ links: [{ href: "/en/tools/nope", text: "t" }] }, /unknown path/],
    [{ links: [{ href: "https://example.com/", text: "t" }] }, /unknown path/],
    [
      { links: [{ href: "/en/tools/json-formatter/", text: "t" }] },
      /unknown path/,
    ],
    [
      { links: [{ href: "/zh/tools/json-formatter", text: "t" }] },
      /other language/,
    ],
    [
      { links: [{ href: "/en/tools/json-formatter#Bad", text: "t" }] },
      /lowercase slug/,
    ],
    [
      { links: [{ href: "/en/tools/json-formatter#", text: "t" }] },
      /lowercase slug/,
    ],
    [
      { links: [{ href: "/en/tools/json-formatter#nope", text: "t" }] },
      /no such id/,
    ],
    [
      { links: [{ href: "/en/tools/word-count#dpi", text: "t" }] },
      /same group/,
    ],
    [
      { links: [{ href: "/en/category/developer#dpi", text: "t" }] },
      /same group/,
    ],
  ])
    assert.throws(() => ok(section), error, JSON.stringify(section));
  assert.throws(
    () =>
      checkBody(
        {
          ...body,
          sections: [
            { heading: "A", id: "x", body: ["b"] },
            { heading: "B", id: "x", body: ["b"] },
          ],
        },
        "dup",
      ),
    /repeats id/,
  );
  assert.throws(
    () => checkBody({ ...body, title: "Fixture · XiaoMo Toolbox" }, "brand"),
    /brand/,
  );
  assert.throws(
    () => checkBody({ ...body, title: "小莫工具箱 测试" }, "brand"),
    /brand/,
  );
  assert.throws(
    () => checkBody({ ...body, title: "x".repeat(44) }, "long"),
    /43/,
  );
  checkBody({ ...body, title: "x".repeat(43) }, "43 is fine");
});
