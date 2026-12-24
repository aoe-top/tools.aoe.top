import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { batchSize, buildPayloads, endpoint, filterSince, parseArgs, parseSitemap, run, siteURL } from "../../scripts/indexnow.mjs";

// Any request that is not stubbed fails the test instead of leaving the machine.
globalThis.fetch = () => {
  throw Error("network disabled in tests");
};

const key = "0123456789abcdef-KEY";
const env = { SITE_URL: "https://tools.aoe.top", INDEXNOW_KEY: key };
const urlset = (...entries) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>`;

function capture() {
  const lines = [];
  return { lines, log: (line) => lines.push(line) };
}

test("arguments default to a dry run and reject bad dates or flags", () => {
  assert.deepEqual(parseArgs([]), { sitemap: "", since: "", submit: false, help: false });
  assert.deepEqual(parseArgs(["--sitemap", "https://tools.aoe.top/sitemap.xml", "--since=2026-12-01", "--submit"]), {
    sitemap: "https://tools.aoe.top/sitemap.xml",
    since: "2026-12-01",
    submit: true,
    help: false,
  });
  for (const bad of [["--since", "2026-02-30"], ["--since", "2026-1-2"], ["--since"], ["--sitemap", "--submit"], ["--force"], ["--submit=yes"]])
    assert.throws(() => parseArgs(bad), Error, bad.join(" "));
});

test("sitemaps yield URLs with lastmod, and indexes yield child sitemaps", () => {
  const parsed = parseSitemap(
    urlset(
      "<url><loc>https://tools.aoe.top/en</loc></url>",
      "<url>\n  <loc> https://tools.aoe.top/en/tools/hash?a=1&amp;b=2 </loc>\n  <lastmod>2026-12-20T08:00:00+08:00</lastmod>\n</url>",
      "<url><lastmod>2026-12-20</lastmod></url>",
    ),
  );
  assert.deepEqual(parsed, {
    urls: [
      { loc: "https://tools.aoe.top/en", lastmod: "" },
      { loc: "https://tools.aoe.top/en/tools/hash?a=1&b=2", lastmod: "2026-12-20T08:00:00+08:00" },
    ],
    sitemaps: [],
  });
  const index = parseSitemap('<sitemapindex xmlns="x">\n<sitemap><loc>https://tools.aoe.top/sitemap-en.xml</loc></sitemap>\n</sitemapindex>');
  assert.deepEqual(index, { urls: [], sitemaps: ["https://tools.aoe.top/sitemap-en.xml"] });
});

test("--since keeps pages changed on or after the date and drops pages without lastmod", () => {
  const entries = [
    { loc: "a", lastmod: "2026-12-01" },
    { loc: "b", lastmod: "2026-11-30T23:59:59Z" },
    { loc: "c", lastmod: "2026-12-24T01:00:00+08:00" },
    { loc: "d", lastmod: "" },
    { loc: "e", lastmod: "yesterday" },
  ];
  assert.deepEqual(filterSince(entries, ""), entries);
  assert.deepEqual(filterSince(entries, "2026-12-01").map((entry) => entry.loc), ["a", "c"]);
});

test("payloads follow the IndexNow JSON shape in batches of at most 10000 URLs", () => {
  const site = siteURL({ VITE_SITE_URL: "https://tools.aoe.top/zh?x=1" });
  const urls = Array.from({ length: batchSize + 1 }, (_, i) => `https://tools.aoe.top/en/${i}`);
  const payloads = buildPayloads(urls, site, key);
  assert.equal(payloads.length, 2);
  assert.deepEqual(Object.keys(payloads[0]), ["host", "key", "keyLocation", "urlList"]);
  assert.equal(payloads[0].host, "tools.aoe.top");
  assert.equal(payloads[0].keyLocation, `https://tools.aoe.top/${key}.txt`);
  assert.equal(payloads[0].urlList.length, batchSize);
  assert.deepEqual(payloads[1].urlList, [urls.at(-1)]);
  assert.equal(siteURL({ SITE_URL: "http://127.0.0.1:18082", VITE_SITE_URL: "https://x.test" }).host, "127.0.0.1:18082");
  assert.equal(siteURL({}).origin, "https://tools.aoe.top");
  assert.throws(() => siteURL({ SITE_URL: "ftp://tools.aoe.top" }));
});

test("a dry run over the build output prints the request and sends nothing", async () => {
  const dir = await mkdtemp(join(tmpdir(), "indexnow-"));
  await writeFile(join(dir, "sitemap.xml"), '<sitemapindex><sitemap><loc>https://tools.aoe.top/sitemap-en.xml</loc></sitemap></sitemapindex>');
  await writeFile(
    join(dir, "sitemap-en.xml"),
    urlset(
      "<url><loc>https://tools.aoe.top/en</loc></url>",
      "<url><loc>https://tools.aoe.top/en/tools/hash/sha256</loc><lastmod>2026-12-24</lastmod></url>",
      "<url><loc>https://elsewhere.test/en</loc><lastmod>2026-12-24</lastmod></url>",
    ),
  );
  await writeFile(join(dir, "sitemap-zh.xml"), urlset("<url><loc>https://tools.aoe.top/en</loc></url>", "<url><loc>https://tools.aoe.top/zh</loc></url>"));
  await writeFile(join(dir, "sitemap-zh.xml.gz"), "not read");
  const out = capture();
  const result = await run([], { env, dir, log: out.log });
  assert.equal(result.submitted, 0);
  assert.deepEqual(result.payloads[0].urlList, ["https://tools.aoe.top/en", "https://tools.aoe.top/en/tools/hash/sha256", "https://tools.aoe.top/zh"]);
  const text = out.lines.join("\n");
  assert.match(text, /Skipped 1 URLs outside tools\.aoe\.top/);
  assert.match(text, new RegExp(`Dry run: POST ${endpoint} with 3 URLs`));
  assert.match(text, /"keyLocation": "https:\/\/tools\.aoe\.top\/0123…\(20 chars\)\.txt"/);
  assert.match(text, /Nothing was sent/);
  assert.ok(!text.includes(key), "the full key must not be printed");

  const recent = capture();
  const since = await run(["--since", "2026-12-24"], { env, dir, log: recent.log });
  assert.deepEqual(since.payloads[0].urlList, ["https://tools.aoe.top/en/tools/hash/sha256"]);
  assert.match(recent.lines[0], /Kept 2 of 5 URLs with lastmod on or after 2026-12-24/);

  const none = capture();
  assert.deepEqual((await run(["--since", "2027-01-01"], { env, dir, log: none.log })).payloads, []);
  assert.match(none.lines.join("\n"), /No URLs to submit/);

  const placeholder = capture();
  const unset = await run([], { env: { SITE_URL: env.SITE_URL }, dir, log: placeholder.log });
  assert.equal(unset.payloads[0].key, "<INDEXNOW_KEY>");
  assert.match(placeholder.lines[0], /INDEXNOW_KEY is not set/);
});

test("a remote sitemap index is followed with GET requests only during a dry run", async () => {
  const requests = [];
  const pages = {
    "https://tools.aoe.top/sitemap.xml": '<sitemapindex><sitemap><loc>https://tools.aoe.top/sitemap-en.xml</loc></sitemap></sitemapindex>',
    "https://tools.aoe.top/sitemap-en.xml": urlset("<url><loc>https://tools.aoe.top/en</loc></url>"),
  };
  const fetch = async (url, init = {}) => {
    requests.push(`${init.method ?? "GET"} ${url}`);
    return pages[url] ? new Response(pages[url]) : new Response("missing", { status: 404 });
  };
  const out = capture();
  const result = await run(["--sitemap", "https://tools.aoe.top/sitemap.xml"], { env, fetch, log: out.log, dir: "/nonexistent" });
  assert.deepEqual(result.payloads[0].urlList, ["https://tools.aoe.top/en"]);
  assert.deepEqual(requests, ["GET https://tools.aoe.top/sitemap.xml", "GET https://tools.aoe.top/sitemap-en.xml"]);
  await assert.rejects(run(["--sitemap", "https://tools.aoe.top/missing.xml"], { env, fetch, log() {} }), /HTTP 404/);
});

test("--submit needs a valid key and the build output must exist", async () => {
  const log = () => {};
  await assert.rejects(run(["--submit"], { env: { SITE_URL: env.SITE_URL }, log }), /Set INDEXNOW_KEY/);
  await assert.rejects(run([], { env: { ...env, INDEXNOW_KEY: "short" }, log }), /8-128/);
  await assert.rejects(run([], { env: { ...env, INDEXNOW_KEY: "../../etc/passwd" }, log }), /8-128/);
  await assert.rejects(run([], { env, log, dir: "/nonexistent" }), /No sitemap\*\.xml/);
  const help = capture();
  await run(["--help"], { env: {}, log: help.log });
  assert.match(help.lines[0], /^Usage:/);
});
