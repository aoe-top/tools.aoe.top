import assert from "node:assert/strict";
import test from "node:test";
import { office } from "../../app/content/office.ts";
import { media } from "../../app/content/media.ts";
import { calc } from "../../app/content/calc.ts";
import { developer } from "../../app/content/developer.ts";
import { entries, fixture } from "../../app/content/index.ts";
import { fixtures } from "../../app/content/fixture/index.ts";
import { loadArticle } from "../../app/content/load.ts";
import { groups, ids, languages, paths } from "../../app/registry.ts";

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
  assert.ok(a.title.length <= 65, `${at} title over 65 characters`);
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
  for (const s of a.sections ?? [])
    assert.ok(
      text(s.heading) && texts(s.body) && s.body.length,
      `${at} section`,
    );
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
  const titles = new Set();
  for (const e of entries)
    for (const lang of e.langs) {
      const at = `pages/${lang}/${e.tool}${e.variant ? "--" + e.variant : ""}.ts`;
      const a = await loadArticle(lang, e.tool, e.variant);
      checkBody(a, at);
      for (const t of [`${lang} ${a.title}`, `${lang} h1 ${a.h1}`]) {
        assert.ok(!titles.has(t), `${at} repeats ${t}`);
        titles.add(t);
      }
    }
});

test("fixture rows and bodies follow the same contract", async () => {
  checkRows(fixtures, "fixture");
  for (const e of fixtures)
    for (const lang of e.langs) {
      const file = e.tool + (e.variant ? "--" + e.variant : "");
      const mod = await import(`../../app/content/fixture/${lang}/${file}.ts`);
      checkBody(mod.default, `fixture/${lang}/${file}.ts`);
    }
});
