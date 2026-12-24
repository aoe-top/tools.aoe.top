import assert from "node:assert/strict";
import test from "node:test";
import { media } from "../../app/content/media.ts";
import { loadArticle } from "../../app/content/load.ts";
import { guide } from "../../app/locales/guides.ts";
import { transformPreset } from "../../app/tools/media/presets.ts";

const pages = await Promise.all(media.flatMap((e) => e.langs.map(async (lang) => ({
  e, lang, at: `${lang}/${e.tool}${e.variant ? "--" + e.variant : ""}`, a: await loadArticle(lang, e.tool, e.variant),
}))));

test("media titles are short, brand-free and unique; descriptions and h1s are unique", () => {
  const seen = { title: new Set(), metaDescription: new Set(), h1: new Set() };
  for (const { at, a, lang } of pages) {
    assert.ok(a.title.length <= 43, `${at} title has ${a.title.length} characters`);
    assert.doesNotMatch(a.title, /XiaoMo|小莫|Toolbox/i, at);
    for (const key of Object.keys(seen)) {
      assert.ok(!seen[key].has(lang + a[key]), `${at} repeats its ${key}`);
      seen[key].add(lang + a[key]);
    }
  }
});

test("FAQs do not repeat the questions the page adds on its own", () => {
  for (const { e, lang, at, a } of pages) {
    const added = ["where is my data processed?"];
    if (!e.variant) added.push(guide(e.tool, lang).question.toLowerCase());
    for (const { q } of a.faq) assert.ok(!added.includes(q.toLowerCase()), `${at}: ${q}`);
  }
});

test("variant presets are read in full by the image tools", () => {
  for (const e of media.filter((row) => row.preset)) {
    const read = transformPreset(e.tool, e.preset);
    assert.deepEqual(Object.keys(read).sort(), Object.keys(e.preset).sort(), `${e.tool}/${e.variant}`);
    for (const [key, value] of Object.entries(e.preset)) assert.equal(String(read[key]), String(value), `${e.variant} ${key}`);
  }
});

test("bodies avoid promises the tools cannot keep", () => {
  // Formats and features the image tools do not support must only appear as limits, never as steps.
  for (const { at, a } of pages) {
    for (const step of a.steps) {
      assert.doesNotMatch(step, /\b(HEIC|AVIF|GIF|SVG|TIFF|BMP|logo|watermark|vCard)\b/i, `${at} step: ${step}`);
    }
    for (const text of [a.title, a.metaDescription, a.h1, a.intro]) {
      assert.doesNotMatch(text, /\b(best|#1|fastest|unlimited|lossless compression of JPE?G)\b/i, `${at}: ${text}`);
    }
  }
});
