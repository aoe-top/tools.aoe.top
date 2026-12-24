import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "playwright";
import {
  audiences,
  ids,
  languages,
  groups,
  pageLangs,
  paths,
  variantPaths,
} from "../app/registry.ts";
import { labels } from "../app/locales/ui.ts";
import { catalog } from "../app/locales/catalog.ts";
import { loadArticle } from "../app/content/load.ts";
import {
  parseAddress,
  calculateSubnet,
  convertDomain,
} from "../app/tools/network/model.ts";
const base = process.env.BASE_URL || "http://127.0.0.1:8080";
const publicPage = async (path) => fetch(base + path, { redirect: "manual" });
// Counts follow the registry, so adding tools or variant pages needs no test edits.
const publicPaths = paths.filter((p) => !/\/(404|recent|favorites)$/.test(p));
const workCards = new Set(audiences[0].flatMap((k) => groups[k] || [k])).size;
test(`${paths.length} static pages, ${publicPaths.length} public links and consistent translations`, async () => {
  const urls = new Set();
  for (const lang of Object.keys(languages)) {
    assert.equal(catalog[lang].length, ids.length);
    const map = await (await publicPage(`/sitemap-${lang}.xml`)).text();
    for (const [, url] of map.matchAll(/<loc>(.*?)<\/loc>/g))
      urls.add(new URL(url).pathname);
  }
  assert.equal(urls.size, publicPaths.length);
  let index = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (index < paths.length) {
        const path = paths[index++],
          r = await publicPage(path);
        assert.equal(r.status, path.endsWith("/404") ? 404 : 200, path);
        const html = await r.text();
        assert.equal((html.match(/<h1\b/g) || []).length, 1, path);
        assert.equal(
          (html.match(/hreflang=/gi) || []).length,
          pageLangs(path).length + 1,
          path,
        );
        assert.equal(!html.includes("noindex"), urls.has(path), path);
        assert.ok(html.includes("application/ld+json"));
        assert.ok(html.includes('rel="canonical"'));
        assert.ok(!html.includes("undefined ·"));
      }
    }),
  );
  for (const [path, dest] of Object.entries({
    "/tools": "/zh",
    "/tools/password": "/zh/tools/password",
    "/tools/ip": "/zh/tools/ip",
    "/tools/md5": "/zh/tools/hash",
  })) {
    const r = await publicPage(path);
    assert.equal(r.status, 301);
    assert.equal(r.headers.get("location"), dest);
  }
  assert.equal((await publicPage("/zh/not-a-tool")).status, 404);
  assert.equal(
    (await publicPage("/zh?q=test")).headers.get("x-robots-tag"),
    "noindex",
  );
});
test("IP, subnet and internationalized name boundaries", () => {
  assert.equal(parseAddress("1.2.3.999"), null);
  assert.equal(parseAddress("1.2.3"), null);
  assert.equal(calculateSubnet("127.0.0.1/33"), null);
  assert.equal(
    calculateSubnet("192.168.1.1/255.255.255.0").ipv4.usableCount,
    254n,
  );
  assert.equal(calculateSubnet("::/0").count, 2n ** 128n);
  assert.equal(convertDomain("例子.中国").ascii, "xn--fsqu00a.xn--fiqs8s");
  assert.equal(convertDomain("https://example.com"), null);
});
const errors = [];
let browser;
test.before(async () => {
  browser = await chromium.launch({ channel: "chrome" });
});
test.after(async () => {
  await browser.close();
  assert.deepEqual(errors, []);
});
async function tab(ctx, opts = {}) {
  const p = ctx
    ? await ctx.newPage()
    : await browser.newPage({ baseURL: base, ...opts });
  p.on("pageerror", (e) => errors.push(`${p.url()} ${e.message}`));
  p.setDefaultTimeout(6000);
  return p;
}
async function open(p, path) {
  await p.goto(path);
  await p.waitForFunction(
    () =>
      document.querySelector(".menu") ||
      document.documentElement.dataset.ready === "true",
  );
}
test("search, direct links, categories, keyboard and saved history", async () => {
  const p = await tab(undefined, { locale: "ja-JP" });
  await open(p, "/");
  assert.equal(new URL(p.url()).pathname, "/jp");
  assert.equal(await p.locator("html").getAttribute("lang"), "ja");
  await open(p, "/zh?q=md5");
  await p.waitForSelector("#card-hash");
  assert.equal(await p.locator(".card").count(), 1);
  await open(p, "/zh?scene=work");
  await p.waitForSelector('.chip[aria-pressed=true]:has-text("办公")');
  assert.equal(await p.locator(".card").count(), workCards);
  await p.locator(".chip").first().click();
  await p.waitForSelector(".tray");
  assert.equal(await p.locator(".card").count(), ids.length);
  await p.keyboard.press("Control+k");
  await p.keyboard.type("mmscq");
  await p.waitForSelector("#card-password");
  assert.equal(await p.locator(".card").count(), 1);
  await p.keyboard.press("Escape");
  await p.locator(".query input").fill("mima");
  await p.keyboard.press("ArrowDown");
  await p.keyboard.press("Enter");
  await p.waitForURL("**/zh/tools/password");
  await p.waitForSelector(".workspace form");
  await p.locator(".save").click();
  await p.locator('.nav a[href$="recent"]').click();
  await p.waitForSelector('.history a[href$="password"]');
  await p.locator('.nav a[href$="favorites"]').click();
  await p.waitForSelector("#card-password");
  await p.locator(".star").click();
  await p.locator(".toast button").click();
  await p.waitForSelector("#card-password");
  await open(p, "/zh/category/office");
  await p.locator(".query input").fill("tpys");
  await p.waitForSelector("#card-image-compressor");
  assert.equal(await p.locator(".card").count(), 1);
  await p.close();
});
test("10 languages, OS and manual theme, local preferences in multiple tabs", async () => {
  const ctx = await browser.newContext({ baseURL: base, colorScheme: "dark" }),
    p = await tab(ctx),
    q = await tab(ctx);
  await open(p, "/zh");
  await open(q, "/zh");
  await p.locator("#card-password button").click();
  await q.waitForSelector("#card-password .star.on");
  await q.locator("#card-aes button").click();
  await p.waitForSelector("#card-aes .star.on");
  assert.equal(await p.locator(".star.on").count(), 2);
  await p.locator('button[aria-label="外观"]').click();
  await p.getByRole("menuitem", { name: "亮色" }).click();
  await q.waitForFunction(
    () => !document.documentElement.classList.contains("dark"),
  );
  await p.locator('button[aria-label="外观"]').click();
  await p.getByRole("menuitem", { name: "跟随系统" }).click();
  await q.waitForFunction(() =>
    document.documentElement.classList.contains("dark"),
  );
  await open(p, "/zh/tools/units");
  await p.locator('[aria-label="语言"]').click();
  await p.getByRole("menuitem", { name: "Deutsch" }).click();
  await p.waitForURL("**/de/tools/units");
  await open(p, "/");
  assert.equal(new URL(p.url()).pathname, "/de");
  for (const lang of Object.keys(languages)) {
    await open(p, `/${lang}`);
    for (const width of [320, 390, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        `${lang} ${width}`,
      );
      assert.equal(await p.locator(".card").count(), ids.length);
    }
  }
  await ctx.close();
});
test(`all ${ids.length} working panels fit desktop and mobile, light and dark`, async () => {
  const p = await tab();
  for (const [i, id] of ids.entries()) {
    await open(p, "/zh/tools/" + id);
    await p
      .waitForSelector(".workspace :is(input,textarea,button,select)", {
        state: "attached",
      })
      .catch(() => assert.fail("Panel not loaded: " + id));
    assert.equal(
      await p.locator("h1").first().innerText(),
      (await loadArticle("zh", id))?.h1 || catalog.zh[i][0],
    );
    for (const [width, scheme] of [
      [1360, "light"],
      [375, "dark"],
    ]) {
      await p.emulateMedia({ colorScheme: scheme });
      await p.setViewportSize({ width, height: 900 });
      assert.ok(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        id + " at " + width,
      );
    }
  }
  await p.close();
});
test("variant pages load their tool and switch language to the parent tool", async () => {
  const p = await tab();
  for (const path of variantPaths) {
    const [, lang, , tool] = path.split("/");
    await open(p, path);
    await p.waitForSelector(".workspace :is(input,textarea,button,select)", {
      state: "attached",
    });
    const other = Object.keys(languages).find(
      (l) => !pageLangs(path).includes(l),
    );
    if (!other) continue;
    await p.locator(`[aria-label="${labels(lang).lang}"]`).click();
    await p.getByRole("menuitem", { name: languages[other] }).click();
    await p.waitForURL(`**/${other}/tools/${tool}`);
  }
  await p.close();
});
test("IP and registry via real backend and two local network tools", async () => {
  const p = await tab();
  for (const [id, value, pattern] of [
    ["ip", "8.8.8.8", /AS15169/],
    ["whois", "example.com", /rdap|whois/i],
    ["subnet", "192.168.1.4/24", /255.255.255.0/],
    ["punycode", "例子.中国", /xn--fsqu00a/],
  ]) {
    await open(p, `/zh/tools/${id}`);
    const input = p.locator("form input");
    await input.fill("???");
    await input.press("Enter");
    await p.waitForSelector("[role=alert]");
    await input.fill(value);
    await input.press("Enter");
    await p.waitForSelector("dl", { timeout: 24000 });
    assert.match(await p.locator("dl").innerText(), pattern);
    if (id === "ip") {
      await p.getByRole("button", { name: "我的 IP" }).click();
      await p.waitForFunction(
        () => document.querySelector("form input").value !== "8.8.8.8",
      );
      await p.waitForSelector("dl");
    }
  }
  await p.close();
});
test("isolated ad and analytics consent, revocation, no sensitive or search-page scripts", async () => {
  const ctx = await browser.newContext({ baseURL: base }),
    requests = [];
  await ctx.route("**/api/v1/config", (r) =>
    r.fulfill({
      json: {
        googleAnalyticsId: "G-TEST1234",
        googleAdsenseId: "ca-pub-1234567890123456",
        adSlots: { feed: "1234", bottom: "2222" },
      },
    }),
  );
  await ctx.route(
    /^https:\/\/(www.googletagmanager.com|pagead2.googlesyndication.com)\//,
    (r) => {
      requests.push(r.request().url());
      return r.fulfill({
        contentType: "application/javascript",
        body: "/* isolated */",
        headers: { "access-control-allow-origin": "*" },
      });
    },
  );
  const p = await tab(ctx),
    q = await tab(ctx);
  await open(p, "/zh");
  await p.waitForSelector(".consent");
  assert.equal(requests.length, 0);
  await p.getByText("仅必要项").click();
  await open(p, "/zh");
  assert.equal(requests.length, 0);
  await p.getByText("隐私设置").click();
  await p.getByText("仅统计").click();
  await p.waitForSelector("#site-ga", { state: "attached" });
  assert.equal(await p.locator("#site-ads").count(), 0);
  await p.getByText("隐私设置").click();
  await p.getByText("全部允许").click();
  await p.waitForSelector(".adsbygoogle", { state: "attached" });
  await open(q, "/zh");
  await q.waitForSelector("#site-ads", { state: "attached" });
  assert.equal(await q.locator("#site-ga").count(), 0);
  for (const status of [2, 1]) {
    await q.evaluate((status) => {
      const fc = window.googlefc;
      fc.getGoogleConsentModeValues = () => ({
        analyticsStoragePurposeConsentStatus: status,
      });
      for (const event of fc.callbackQueue) event.CONSENT_MODE_DATA_READY?.();
    }, status);
    assert.equal(await q.locator("#site-ga").count(), Number(status === 1));
  }
  await q.getByText("隐私设置").click();
  await q.getByText("仅必要项").click();
  await p.waitForSelector("#site-ads", { state: "detached" });
  await p.waitForSelector("#site-ga", { state: "detached" });
  await q.close();
  await open(p, "/zh/privacy");
  await p.evaluate(() => localStorage.setItem("consent", "all"));
  const before = requests.length;
  for (const path of [
    "/zh?q=secret",
    "/zh/tools/ip",
    "/zh/tools/aes",
    "/zh/tools/password",
    "/zh/tools/storage",
    "/zh/tools/image-crop",
    "/zh/tools/pdf-split",
    "/zh/tools/diff",
    "/zh/tools/json-formatter",
  ]) {
    await open(p, path);
    await p.waitForLoadState("networkidle");
    assert.equal(await p.locator("#site-ads,#site-ga").count(), 0, path);
    assert.equal(requests.length, before, path);
  }
  assert.equal(requests.length, before);
  await ctx.close();
});
