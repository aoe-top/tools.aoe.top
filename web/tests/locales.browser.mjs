import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright";
import { ids, languages, locale } from "../app/registry.ts";
import { guide } from "../app/locales/guides.ts";
import { catalog } from "../app/locales/catalog.ts";

const baseURL = process.env.BASE_URL || "http://127.0.0.1:8080";
test("all 520 localized tools load with complete instructions and a usable mobile workspace", async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const queue = Object.keys(languages).flatMap((lang) =>
    ids.map((id) => ({ lang, id })),
  );
  assert.equal(queue.length, 520);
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
        const { lang, id } = queue.shift(),
          url = `/${lang}/tools/${id}`;
        try {
          const r = await page.goto(url, { waitUntil: "domcontentloaded" });
          assert.equal(r.status(), 200);
          await page.waitForSelector(
            ".workspace :is(input,button,select,textarea)",
            { state: "attached" },
          );
          const [code, title, text, overflow] = await page.evaluate(() => [
            document.documentElement.lang,
            document.querySelector("h1").textContent,
            document.querySelector(".info").textContent,
            document.documentElement.scrollWidth - innerWidth,
          ]);
          assert.equal(code, locale(lang));
          assert.equal(title, catalog[lang][ids.indexOf(id)][0]);
          assert.ok(overflow <= 1, `overflow by ${overflow}px`);
          for (const str of Object.values(guide(id, lang)))
            assert.ok(str && text.includes(str), "missing guide content");
        } catch (e) {
          failures.push([url, e.message]);
        }
      }
    }),
  );
  assert.deepEqual(failures, []);
});
