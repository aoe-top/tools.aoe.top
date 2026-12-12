import { chromium } from "playwright";
const browser = await chromium.launch(
  process.env.PW_CHANNEL === "chromium"
    ? {}
    : { channel: process.env.PW_CHANNEL || "chrome" },
);
for (const [width, height, scheme] of [
  [1440, 1000, "light"],
  [390, 844, "dark"],
]) {
  const page = await browser.newPage({
    viewport: { width, height },
    colorScheme: scheme,
  });
  page.on("pageerror", (e) => console.error(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 260));
  });
  for (const slug of process.argv.slice(2)) {
    await page.goto(
      (process.env.BASE_URL || "http://127.0.0.1:5173") + "/" + slug,
    );
    await page.waitForSelector("main", { timeout: 10000 });
    await page.waitForTimeout(650);
    await page.screenshot({
      path: `/tmp/xm-${slug.replaceAll("/", "-")}-${width}.png`,
    });
    console.log(
      slug,
      width,
      await page.title(),
      await page.locator(".card").count(),
      await page.evaluate(() => document.body.scrollWidth),
    );
  }
  await page.close();
}
await browser.close();
