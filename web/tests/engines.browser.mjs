import { test } from "node:test";
import assert from "node:assert/strict";
import { firefox, webkit } from "playwright";
import { ids } from "../app/registry.ts";
import { fileURLToPath } from "node:url";
const baseURL = process.env.BASE_URL || "http://127.0.0.1:8080";
for (const engine of [firefox, webkit])
  test(`${engine.name()} mobile dark tool screens and local processing`, async (t) => {
    let env = process.env;
    if (process.platform === "darwin" && engine === firefox) {
      const { mkdir } = await import("node:fs/promises");
      const { resolve } = await import("node:path");
      const home = resolve(".cache/test-firefox");
      await mkdir(home + "/Library/Application Support/Firefox/Profiles", {
        recursive: true,
      });
      await mkdir(home + "/Library/Caches/Firefox/Profiles", {
        recursive: true,
      });
      env = { ...env, CFFIXED_USER_HOME: home };
    }
    const browser = await engine.launch({ env });
    t.after(() => browser.close());
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      baseURL,
      colorScheme: "dark",
      locale: "zh-CN",
    });
    const errors = [],
      external = [];
    page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
    page.on("request", (r) => {
      if (
        /^https?:/.test(r.url()) &&
        new URL(r.url()).origin !== new URL(baseURL).origin
      )
        external.push(r.url());
    });
    page.setDefaultTimeout(10000);
    await page.goto("/zh");
    await page.waitForFunction(
      () => document.documentElement.dataset.ready === "true",
    );
    assert.equal(await page.locator(".card").count(), 52);
    await page.locator(".query input").fill("mima");
    await page.waitForSelector("#card-password");
    await page.locator("#card-password .star").click();
    await page.waitForSelector(".star.on");
    for (const id of ids) {
      await page.goto("/zh/tools/" + id);
      await page
        .waitForSelector(".workspace :is(button,select,textarea,input)", {
          state: "attached",
        })
        .catch(() => assert.fail(`Missing ${id} ${errors}`));
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        id,
      );
      if (id === "password")
        await page.waitForFunction(
          () =>
            document.querySelector("textarea[readonly]")?.value.length === 16,
        );
      if (id === "json-formatter") {
        await page.locator(".workspace textarea").first().fill('{"id":123}');
        await page.getByRole("button", { name: "格式化", exact: true }).click();
        await page.waitForFunction(() =>
          document
            .querySelector(".workspace textarea[readonly]")
            ?.value.includes('"id": 123'),
        );
      }
      if (id === "subnet") {
        await page.locator("form input").fill("172.16.0.3/24");
        await page.locator("form .primary").click();
        assert.match(await page.locator("dl").innerText(), /255.255.255.0/);
      }
      if (id === "image-converter") {
        await page
          .locator(".workspace input[type=file]")
          .first()
          .setInputFiles(
            fileURLToPath(new URL("./fixtures/sample.png", import.meta.url)),
          );
        await page
          .locator(".xm-image-settings select")
          .first()
          .selectOption("image/webp");
        await page
          .locator(".xm-image-settings button.xm-image-primary")
          .click();
        await page.waitForSelector(".xm-image-settings a[download]");
        const output = await page
          .locator(".xm-image-settings a[download]")
          .evaluate(async (link) => {
            const file = await (await fetch(link.href)).blob();
            return [file.type, await file.slice(8, 12).text()];
          });
        assert.deepEqual(output, ["image/webp", "WEBP"]);
      }
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
  });
