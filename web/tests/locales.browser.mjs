import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
import { ids, languages, locale, variantPaths } from "../app/registry.ts";
import { guide } from "../app/locales/guides.ts";
import { catalog } from "../app/locales/catalog.ts";
import { labels } from "../app/locales/ui.ts";
import { loadArticle } from "../app/content/load.ts";

const baseURL = process.env.BASE_URL || "http://127.0.0.1:8080";
const pages = Object.keys(languages).flatMap((lang) =>
  ids.map((id) => ({ lang, id, variant: "" })),
);
test(`all ${pages.length} localized tools and ${variantPaths.length} variant pages load with complete instructions and a usable mobile workspace`, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const queue = [
    ...pages,
    ...variantPaths.map((path) => {
      const [, lang, , id, variant] = path.split("/");
      return { lang, id, variant };
    }),
  ];
  assert.equal(
    queue.length,
    Object.keys(languages).length * ids.length + variantPaths.length,
  );
  const failures = [];
  await Promise.all(
    Array.from({ length: 4 }, async (_, index) => {
      const page = await browser.newPage({
        baseURL,
        colorScheme: index % 2 ? "dark" : "light",
        viewport: { width: 375, height: 850 },
      });
      page.on("pageerror", (e) => failures.push([page.url(), e.message]));
      page.setDefaultTimeout(5000);
      while (queue.length) {
        const { lang, id, variant } = queue.shift(),
          url = `/${lang}/tools/${id}` + (variant ? "/" + variant : "");
        try {
          const r = await page.goto(url, { waitUntil: "domcontentloaded" });
          assert.equal(r.status(), 200);
          await page.waitForSelector(
            ".workspace :is(input,button,select,textarea)",
            { state: "attached" },
          );
          const [code, title, text, overflow, helps] = await page.evaluate(
            () => [
              document.documentElement.lang,
              document.querySelector("h1").textContent,
              document.querySelector(".info").textContent,
              document.documentElement.scrollWidth - innerWidth,
              [...document.querySelectorAll(".info h2")].map(
                (h) => h.textContent,
              ),
            ],
          );
          assert.equal(code, locale(lang));
          const article = await loadArticle(lang, id, variant);
          assert.equal(title, article?.h1 || catalog[lang][ids.indexOf(id)][0]);
          assert.ok(overflow <= 1, `overflow by ${overflow}px`);
          // One "How to use" per page: a long-form body replaces the short guide's steps
          // and keeps its question and answer in the FAQ list.
          assert.equal(helps.filter((h) => h === labels(lang).help).length, 1);
          const short = variant ? {} : guide(id, lang);
          const expected = article
            ? [
                article.intro,
                ...article.steps,
                ...article.faq.flatMap((f) => [f.q, f.a]),
              ]
            : Object.values(short);
          if (article && short.question)
            expected.push(short.question, short.answer);
          for (const str of expected)
            assert.ok(str && text.includes(str), "missing guide content");
        } catch (e) {
          failures.push([url, e.message]);
        }
      }
    }),
  );
  assert.deepEqual(failures, []);
});
