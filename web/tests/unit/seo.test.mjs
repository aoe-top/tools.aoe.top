import assert from "node:assert/strict";
import test from "node:test";
import {
  checkFaq,
  checkPage,
  jsonLd,
  sitemapUrl,
  visibleText,
} from "../../scripts/seo.mjs";
import { languages, locale, paths } from "../../app/registry.ts";

const base = "https://tools.aoe.top";
function page(
  path,
  {
    langs = Object.keys(languages),
    robots = "index,follow",
    faq,
    body = "",
  } = {},
) {
  const suffix = path.replace(/^\/[^/]+/, "");
  const graph = [{ "@type": "WebSite" }];
  if (faq)
    graph.push({
      "@type": "FAQPage",
      mainEntity: faq.map(([q, a]) => ({
        "@type": "Question",
        name: q,
        acceptedAnswer: { "@type": "Answer", text: a },
      })),
    });
  return `<html><head><meta name="robots" content="${robots}"/><link rel="canonical" href="${base}${path}"/>${langs
    .map(
      (l) =>
        `<link rel="alternate" hrefLang="${locale(l)}" href="${base}/${l}${suffix}"/>`,
    )
    .join(
      "",
    )}<link rel="alternate" hrefLang="x-default" href="${base}/en${suffix}"/><script type="application/ld+json">${JSON.stringify(
    { "@context": "https://schema.org", "@graph": graph },
  )
    .replaceAll("&", "\\u0026")
    .replaceAll(
      "<",
      "\\u003c",
    )}</script></head><body><h1>T</h1>${body}<script>window.x=${JSON.stringify(
    faq ?? [],
  )}</script></body></html>`;
}

test("sitemap rows carry lastmod only when a real date is on record", () => {
  assert.equal(
    sitemapUrl(base, "/en/tools/password"),
    `<url><loc>${base}/en/tools/password</loc></url>`,
  );
  assert.equal(
    sitemapUrl(base, "/en/tools/x/y", "2026-12-23"),
    `<url><loc>${base}/en/tools/x/y</loc><lastmod>2026-12-23</lastmod></url>`,
  );
});

test("visible text drops scripts, comments and tags and decodes entities", () => {
  const html = `<head><title>no</title></head><body><p>A &amp; B<!-- --> &lt;c&gt; &quot;d&quot; &#x27;e&#x27;</p><script>hidden()</script></body>`;
  assert.equal(visibleText(html).trim(), `A & B <c> "d" 'e'`);
});

test("FAQPage must repeat questions and answers that are visible on the page", () => {
  const faq = [["Why <this>?", 'Because "A" & B.']];
  const ok = page("/en/tools/password", {
    faq,
    body: "<details><summary>Why &lt;this&gt;?</summary><p>Because &quot;A&quot; &amp; B.</p></details>",
  });
  assert.equal(jsonLd(ok).length, 2);
  checkFaq(ok, "ok");
  // Present only in JSON-LD and hydration data, not in the page body.
  assert.throws(
    () => checkFaq(page("/en/tools/password", { faq }), "bad"),
    /FAQ not visible/,
  );
});

test("page checks count hreflang per page and keep noindex pages out of the sitemap", () => {
  const known = new Set(paths);
  assert.equal(
    checkPage(page("/en/tools/password"), "/en/tools/password", base, known),
    true,
  );
  assert.equal(
    checkPage(
      page("/en/favorites", { robots: "noindex,follow" }),
      "/en/favorites",
      base,
      known,
    ),
    false,
  );
  assert.throws(
    () =>
      checkPage(
        page("/en/tools/password", { langs: ["en"] }),
        "/en/tools/password",
        base,
        known,
      ),
    /Incomplete SEO/,
  );
  assert.throws(
    () =>
      checkPage(
        page("/en/tools/password").replace("<h1>", "<h2>"),
        "/en/tools/password",
        base,
        known,
      ),
    /Incomplete SEO/,
  );
  assert.throws(
    () =>
      checkPage(
        page("/en/tools/password", { body: '"aggregateRating"' }),
        "/en/tools/password",
        base,
        known,
      ),
    /Incomplete SEO/,
  );
});
