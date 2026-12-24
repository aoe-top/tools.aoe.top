// Submit sitemap URLs to IndexNow after a deployment. Prints a dry run unless --submit is given.
// Usage: node web/scripts/indexnow.mjs [--sitemap <url|file>] [--since YYYY-MM-DD] [--submit]
// Reads INDEXNOW_KEY and SITE_URL (or VITE_SITE_URL) from the environment.
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const endpoint = "https://api.indexnow.org/indexnow";
export const batchSize = 10000;
const keyPattern = /^[A-Za-z0-9-]{8,128}$/;
const buildDir = fileURLToPath(new URL("../build/client/", import.meta.url));
const usage = `Usage: node web/scripts/indexnow.mjs [--sitemap <url|file>] [--since YYYY-MM-DD] [--submit]
Without --sitemap, reads web/build/client/sitemap*.xml. Without --submit, only prints the requests.
Environment: INDEXNOW_KEY (required for --submit), SITE_URL or VITE_SITE_URL (default https://tools.aoe.top).`;

export function parseArgs(argv) {
  const options = { sitemap: "", since: "", submit: false, help: false };
  for (let i = 0; i < argv.length; i++) {
    const [name, inline] = argv[i].split(/=(.*)/s);
    if (name === "--submit" && inline === undefined) options.submit = true;
    else if ((name === "--help" || name === "-h") && inline === undefined)
      options.help = true;
    else if (name === "--sitemap" || name === "--since") {
      const value = inline ?? argv[++i];
      if (!value || value.startsWith("--"))
        throw Error(`${name} needs a value`);
      options[name.slice(2)] = value;
    } else throw Error(`Unknown argument: ${argv[i]}\n${usage}`);
  }
  if (options.since && !validDate(options.since))
    throw Error(
      `--since must be a calendar date like 2026-12-24, got ${options.since}`,
    );
  return options;
}

function validDate(value) {
  const date = new Date(`${value}T00:00:00Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(value)
  );
}

const entities = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (text) =>
  text.trim().replace(/&(amp|lt|gt|quot|apos);/g, (_, name) => entities[name]);

// shortcut: regex parsing covers the plain sitemaps seo.mjs writes; no CDATA or namespace prefixes.
export function parseSitemap(xml) {
  const blocks = (tag) =>
    [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map(
      (m) => m[1],
    );
  const field = (block, tag) =>
    decode(block.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1] ?? "");
  return {
    urls: blocks("url")
      .map((block) => ({
        loc: field(block, "loc"),
        lastmod: field(block, "lastmod"),
      }))
      .filter((entry) => entry.loc),
    sitemaps: blocks("sitemap")
      .map((block) => field(block, "loc"))
      .filter(Boolean),
  };
}

// Pages without lastmod cannot show that they changed, so --since leaves them out.
export function filterSince(entries, since) {
  if (!since) return entries;
  return entries.filter(
    (entry) =>
      /^\d{4}-\d{2}-\d{2}/.test(entry.lastmod) &&
      entry.lastmod.slice(0, 10) >= since,
  );
}

export function siteURL(env) {
  const site = new URL(
    env.SITE_URL || env.VITE_SITE_URL || "https://tools.aoe.top",
  );
  if (site.protocol !== "https:" && site.protocol !== "http:")
    throw Error(`SITE_URL must be http(s), got ${site.href}`);
  return site;
}

export function buildPayloads(urls, site, key) {
  const payloads = [];
  for (let i = 0; i < urls.length; i += batchSize)
    payloads.push({
      host: site.host,
      key,
      keyLocation: `${site.origin}/${key}.txt`,
      urlList: urls.slice(i, i + batchSize),
    });
  return payloads;
}

async function loadEntries(source, { fetch, dir }) {
  if (!source) {
    const names = (await readdir(dir).catch(() => []))
      .filter((name) => /^sitemap[^/]*\.xml$/.test(name))
      .sort();
    if (!names.length)
      throw Error(
        `No sitemap*.xml in ${dir}. Build the site first or pass --sitemap <url>.`,
      );
    // The local index points at the live site, so read the language sitemaps beside it instead.
    const entries = [];
    for (const name of names)
      entries.push(
        ...parseSitemap(await readFile(join(dir, name), "utf8")).urls,
      );
    return entries;
  }
  const download = async (url) => {
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw Error(`GET ${url}: HTTP ${response.status}`);
    return response.text();
  };
  const remote = /^https?:\/\//i.test(source);
  const top = parseSitemap(
    remote ? await download(source) : await readFile(source, "utf8"),
  );
  const entries = [...top.urls];
  for (const child of top.sitemaps) {
    if (!/^https?:\/\//i.test(child))
      throw Error(`Sitemap index entry is not an http(s) URL: ${child}`);
    entries.push(...parseSitemap(await download(child)).urls);
  }
  return entries;
}

export async function run(
  argv,
  {
    env = process.env,
    fetch = globalThis.fetch,
    log = console.log,
    dir = buildDir,
  } = {},
) {
  const options = parseArgs(argv);
  if (options.help) {
    log(usage);
    return { payloads: [], submitted: 0 };
  }
  const site = siteURL(env);
  const key = (env.INDEXNOW_KEY || "").trim();
  if (key && !keyPattern.test(key))
    throw Error("INDEXNOW_KEY must be 8-128 letters, digits or dashes");
  if (!key && options.submit)
    throw Error("Set INDEXNOW_KEY before using --submit");
  if (!key) log("INDEXNOW_KEY is not set; the dry run shows a placeholder.");
  const entries = await loadEntries(options.sitemap, { fetch, dir });
  const recent = filterSince(entries, options.since);
  if (options.since)
    log(
      `Kept ${recent.length} of ${entries.length} URLs with lastmod on or after ${options.since}.`,
    );
  const unique = [...new Set(recent.map((entry) => entry.loc))];
  const urls = unique.filter(
    (loc) => URL.canParse(loc) && new URL(loc).host === site.host,
  );
  if (urls.length < unique.length)
    log(`Skipped ${unique.length - urls.length} URLs outside ${site.host}.`);
  if (!urls.length) {
    log("No URLs to submit.");
    return { payloads: [], submitted: 0 };
  }
  const payloads = buildPayloads(urls, site, key || "<INDEXNOW_KEY>");
  if (!options.submit) {
    // The key is public at keyLocation once deployed, but stays out of terminal and CI logs.
    const shown = key
      ? `${key.slice(0, 4)}…(${key.length} chars)`
      : "<INDEXNOW_KEY>";
    for (const payload of payloads)
      log(
        `Dry run: POST ${endpoint} with ${payload.urlList.length} URLs\n${JSON.stringify(payload, null, 2).replaceAll(payload.key, shown)}`,
      );
    log("Nothing was sent. Add --submit to send these requests.");
    return { payloads, submitted: 0 };
  }
  let submitted = 0;
  for (const payload of payloads) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(30_000),
    });
    if (response.status !== 200 && response.status !== 202)
      throw Error(
        `IndexNow answered HTTP ${response.status}: ${(await response.text()).slice(0, 300)}`,
      );
    submitted += payload.urlList.length;
    log(`Submitted ${payload.urlList.length} URLs: HTTP ${response.status}`);
  }
  return { payloads, submitted };
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  run(process.argv.slice(2)).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
