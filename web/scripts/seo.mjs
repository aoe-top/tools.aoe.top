import { readFile, writeFile } from "node:fs/promises";
import { languages, paths } from "../app/registry.ts";
const base = new URL(process.env.VITE_SITE_URL || "https://tools.aoe.top")
  .origin;
const out = "build/client",
  xml = '<?xml version="1.0" encoding="UTF-8"?>\n',
  ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
const maps = [];
for (const lang of Object.keys(languages)) {
  const name = `sitemap-${lang}.xml`,
    urls = [];
  for (const path of paths.filter((s) => s.split("/")[1] === lang)) {
    const html = await readFile(`${out}${path}/index.html`, "utf8");
    if (
      !html.includes(`${base}${path}"`) ||
      !html.includes("<h1") ||
      !html.includes("application/ld+json") ||
      (html.match(/hreflang=/gi) || []).length !== 11
    )
      throw Error("Incomplete SEO: " + path);
    if (!/\/(404|recent|favorites)$/.test(path))
      urls.push(`<url><loc>${base}${path}</loc></url>`);
  }
  await writeFile(
    `${out}/${name}`,
    `${xml}<urlset xmlns="${ns}">\n${urls.join("\n")}\n</urlset>`,
  );
  maps.push(`<sitemap><loc>${base}/${name}</loc></sitemap>`);
}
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
const { readdir } = await import("node:fs/promises");
const { gzipSync } = await import("node:zlib");
for (const file of await readdir(out, { recursive: true })) {
  if (!/\.(html|css|js|mjs|xml|svg|wasm)$/.test(file)) continue;
  const data = await readFile(`${out}/${file}`);
  if (data.length > 1024) await writeFile(`${out}/${file}.gz`, gzipSync(data));
}
