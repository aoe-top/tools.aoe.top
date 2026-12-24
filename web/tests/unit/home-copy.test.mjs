import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { pageCopy } from "../../app/locales/meta.ts";
import { catalog } from "../../app/locales/catalog.ts";
import { labels } from "../../app/locales/ui.ts";
import { related, relatedTo } from "../../app/related.ts";
import { categories, ids, paths } from "../../app/registry.ts";
import { metadata, resolvePage } from "../../app/site.ts";
import { pageData } from "../../app/content/load.ts";

const en = pageCopy.en;
const t = labels("en");
const name = (id) => catalog.en[ids.indexOf(id)][0];
// The 14 priority pages of docs/seo/keyword-map.md section 1.
const priority = [
  "pdf-merge",
  "pdf-split",
  "pdf-pages",
  "pdf-image",
  "image-pdf",
  "excel-csv",
  "image-compressor",
  "image-converter",
  "image-resize",
  "qr-generator",
  "percent",
  "date",
  "units",
  "json-formatter",
];

test("English home and category copy is complete and fits search result limits", () => {
  for (const [k, v] of [
    [
      "home",
      {
        title: en.homeTitle,
        description: en.homeDescription,
        intro: en.homeIntro,
      },
    ],
    ...categories.map((c) => [c, en.categories?.[c] ?? {}]),
  ]) {
    assert.ok(v.title && v.description && v.intro, k);
    assert.ok(`${v.title} · ${t.brand}`.length <= 60, `${k} title`);
    assert.ok(!v.title.includes(t.brand), `${k} title has no brand`);
    assert.ok(
      v.description.length >= 50 && v.description.length <= 160,
      `${k} description`,
    );
  }
});

test("the hidden home H1 only repeats text the header shows", () => {
  // Visible in the header of every page: the brand link and the "All tools" nav link.
  const header = [t.brand, t.home];
  assert.ok(
    en.homeH1.split(" · ").every((part) => header.includes(part)),
    en.homeH1,
  );
  assert.equal(resolvePage("/en").heading, en.homeH1);
});

test("home copy does not claim every tool is local and names the two that use the server", () => {
  const copy = [en.homeTitle, en.homeDescription, en.homeIntro].join(" ");
  assert.doesNotMatch(
    copy,
    /\b(all|every|each)( of our| \d+)? tools? (run|work|stay)/i,
  );
  assert.ok(en.categories.network.intro.includes(name("ip")));
  assert.ok(en.categories.network.intro.includes(name("whois")));
});

test("the two tool counts in the home intro are worked out from the registry", async () => {
  const [, total, local] =
    /\b(\d+) tools\b.*?\b(\d+) of them run entirely in your browser/.exec(en.homeIntro) ?? [];
  // The tools the intro says send input to the server, found by their catalog names.
  const named = /Only (.+?) send what you enter/.exec(en.homeIntro)?.[1] ?? "";
  const server = ids.filter((id) => named.includes(name(id)));
  assert.deepEqual(server, ["ip", "whois"]);
  assert.equal(Number(total), ids.length);
  assert.equal(Number(local), ids.length - server.length);
  // Only the network tools' file calls the site's API, so no other tool is missing from that list.
  const root = new URL("../../app/tools/", import.meta.url);
  const callers = [];
  for (const file of await readdir(root, { recursive: true }))
    if (/\.tsx?$/.test(file) && (await readFile(new URL(file, root), "utf8")).includes("/api/v1/"))
      callers.push(file);
  assert.deepEqual(callers, ["network/index.tsx"]);
});

test("each priority page links to at least three related tools from its own row", () => {
  for (const id of priority) {
    assert.ok(related[id], `${id} has a row`);
    assert.ok(relatedTo(id).length >= 3, id);
  }
  // Rows hold only real, distinct tools other than the page itself, so nothing is dropped silently.
  for (const [id, row] of Object.entries(related)) {
    assert.ok(ids.includes(id), id);
    assert.deepEqual(relatedTo(id), [...row], id);
  }
});

test("English indexable pages have unique titles and descriptions", async () => {
  const titles = new Map(),
    descriptions = new Map();
  for (const path of paths.filter((p) => p === "/en" || p.startsWith("/en/"))) {
    // Pass the loader data so long-form and variant pages use their own title, as in the build.
    const tags = metadata(path, "", await pageData(resolvePage(path)));
    if (tags.find((m) => m.name === "robots").content !== "index,follow")
      continue;
    const title = tags[0].title,
      description = tags.find((m) => m.name === "description").content;
    assert.ok(!titles.has(title), `${path} title = ${titles.get(title)}`);
    assert.ok(
      !descriptions.has(description),
      `${path} description = ${descriptions.get(description)}`,
    );
    titles.set(title, path);
    descriptions.set(description, path);
  }
  assert.ok(titles.size > 60);
});
