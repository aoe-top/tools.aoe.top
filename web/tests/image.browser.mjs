import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { unzipSync } from "fflate";
import { chromium } from "playwright";

const base = process.env.IMAGE_BROWSER_URL;

test("image workspaces on the toolbox site", { skip: base ? false : "Set IMAGE_BROWSER_URL to a running toolbox server" }, async (t) => {
  const browser = await chromium.launch();
  t.after(() => browser.close());
  const context = await browser.newContext({ permissions: ["clipboard-read", "clipboard-write"], acceptDownloads: true });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  const uploads = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (!["GET", "HEAD", "OPTIONS"].includes(request.method())) uploads.push(request.url());
  });

  async function open(id, lang = "en") {
    assert.equal((await page.goto(new URL(`/${lang}/tools/${id}`, base).href)).status(), 200);
    const tool = page.locator(".xm-image");
    await tool.waitFor();
    return tool;
  }
  const button = (tool, name) => tool.getByRole("button", { name, exact: true });
  const select = (tool, name) => tool.getByRole("combobox", { name, exact: true });
  const input = (tool) => tool.locator('.xm-image-drop input[type="file"]');
  const output = (tool) => tool.locator(".xm-image-settings a[download]");
  async function add(tool, files) {
    await input(tool).setInputFiles(files);
    await tool.locator("progress").waitFor({ state: "hidden" });
  }
  async function download(control) {
    const [result] = await Promise.all([page.waitForEvent("download"), control.click()]);
    return { name: result.suggestedFilename(), bytes: await readFile(await result.path()) };
  }
  async function png(name, width, height, regions) {
    const encoded = await page.evaluate(({ width, height, regions }) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      for (const [fill, x, y, width, height] of regions) {
        context.fillStyle = fill;
        context.fillRect(x, y, width, height);
      }
      return canvas.toDataURL().split(",")[1];
    }, { width, height, regions });
    return { name, mimeType: "image/png", buffer: Buffer.from(encoded, "base64") };
  }
  async function inspect(bytes, mimeType, points = []) {
    return page.evaluate(async ({ encoded, mimeType, points }) => {
      const bytes = Uint8Array.from(atob(encoded), (value) => value.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: mimeType }));
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const context = canvas.getContext("2d");
      context.drawImage(bitmap, 0, 0);
      bitmap.close();
      return { size: [canvas.width, canvas.height], pixels: points.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]) };
    }, { encoded: Buffer.from(bytes).toString("base64"), mimeType, points });
  }

  await open("image-converter");
  const split = await png("split.png", 80, 40, [["#ff0000", 0, 0, 40, 40], ["#0000ff", 40, 0, 40, 40]]);
  const transparent = await png("clear.png", 80, 40, [["#ff0000", 0, 0, 40, 40]]);
  const overlay = await png("overlay.png", 10, 10, [["#00ff00", 0, 0, 10, 10]]);
  let qr;

  await t.test("converter exports real JPEG and WebP with correct transparency handling", async () => {
    const tool = await open("image-converter");
    await add(tool, transparent);
    await select(tool, "Format").selectOption("image/jpeg");
    await tool.getByText("JPEG fills transparent areas with white.", { exact: true }).waitFor();
    await button(tool, "Convert").click();
    const jpg = await download(output(tool));
    assert.equal(jpg.name, "clear.jpg");
    assert.deepEqual([...jpg.bytes.subarray(0, 3)], [255, 216, 255]);
    assert.deepEqual(await inspect(jpg.bytes, "image/jpeg", [[70, 20]]), { size: [80, 40], pixels: [[255, 255, 255, 255]] });
    await select(tool, "Format").selectOption("image/webp");
    await button(tool, "Convert").click();
    const webp = await download(output(tool));
    assert.equal(webp.bytes.toString("ascii", 8, 12), "WEBP");
    assert.deepEqual(await inspect(webp.bytes, "image/webp", [[70, 20]]), { size: [80, 40], pixels: [[0, 0, 0, 0]] });
  });

  await t.test("batch compression reports sizes and creates a one-click ZIP with unique entries", async () => {
    const tool = await open("image-compressor");
    const photo = await png("same.png", 460, 230, Array.from({ length: 220 }, (_, index) =>
      [`hsl(${index * 17}deg 100% 60%)`, index % 22 * 22, Math.floor(index / 22) * 24, 22, 24]));
    await add(tool, [photo, { ...split, name: photo.name }]);
    await tool.getByLabel("Quality", { exact: true }).fill("24");
    await button(tool, "Compress").click();
    await tool.locator(".xm-image-file-list a[download]").nth(1).waitFor();
    assert.equal(await tool.locator(".xm-image-preview").count(), 2);
    const archive = await download(button(tool, "Download all (ZIP)"));
    assert.equal(archive.name, "image-compressor.zip");
    const entries = unzipSync(archive.bytes);
    assert.deepEqual(Object.keys(entries).sort(), ["same-compressed-2.webp", "same-compressed.webp"]);
    assert.ok(entries["same-compressed.webp"].length < photo.buffer.length);
    assert.deepEqual((await inspect(entries["same-compressed-2.webp"], "image/webp")).size, [80, 40]);
  });

  await t.test("canceling a batch discards late work and leaves files available to retry", async () => {
    const tool = await open("image-compressor");
    await add(tool, [split, transparent]);
    await page.evaluate(() => {
      const toBlob = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (...args) {
        HTMLCanvasElement.prototype.toBlob = toBlob;
        setTimeout(() => toBlob.apply(this, args), 600);
      };
    });
    await button(tool, "Compress").click();
    await button(tool, "Cancel").click();
    await tool.getByText("Processing canceled.", { exact: true }).waitFor();
    await tool.locator("progress").waitFor({ state: "hidden" });
    assert.equal(await tool.locator("a[download]").count(), 0);
    await button(tool, "Compress").click();
    await tool.locator(".xm-image-file-list a[download]").nth(1).waitFor();
  });

  await t.test("resize supports locked proportions, percentages and explicit dimensions", async () => {
    const tool = await open("image-resize");
    await add(tool, split);
    await tool.getByLabel("Width (px)", { exact: true }).fill("60");
    assert.equal(await tool.getByLabel("Height (px)", { exact: true }).inputValue(), "30");
    await button(tool, "Resize").click();
    assert.deepEqual((await inspect((await download(output(tool))).bytes, "image/png")).size, [60, 30]);
    await tool.getByLabel("Lock aspect ratio", { exact: true }).uncheck();
    await tool.getByLabel("Height (px)", { exact: true }).fill("35");
    await button(tool, "Resize").click();
    assert.deepEqual((await inspect((await download(output(tool))).bytes, "image/png")).size, [60, 35]);
    await button(tool, "Scale (%)").click();
    await tool.getByLabel("Scale (%)", { exact: true }).fill("25");
    await button(tool, "Resize").click();
    assert.deepEqual((await inspect((await download(output(tool))).bytes, "image/png")).size, [20, 10]);
  });

  await t.test("crop saves the selected ratio after clockwise rotation", async () => {
    const tool = await open("image-crop");
    await add(tool, split);
    await button(tool, "Rotate right").click();
    await select(tool, "Aspect ratio").selectOption("1:1");
    await button(tool, "Crop").click();
    const cropped = await download(output(tool));
    assert.deepEqual(await inspect(cropped.bytes, "image/png", [[16, 2], [16, 29]]), {
      size: [32, 32], pixels: [[255, 0, 0, 255], [0, 0, 255, 255]],
    });
  });

  await t.test("watermark composites an image with opacity and renders tiled text", async () => {
    const tool = await open("image-watermark");
    await add(tool, split);
    await button(tool, "Watermark image").click();
    await tool.getByLabel("Watermark image", { exact: true }).setInputFiles(overlay);
    await select(tool, "Position").selectOption("center");
    await tool.getByLabel("Opacity", { exact: true }).fill("50");
    await button(tool, "Apply").click();
    const mark = await download(output(tool));
    const { pixels } = await inspect(mark.bytes, "image/png", [[35, 20], [1, 1]]);
    assert.ok(pixels[0][0] >= 126 && pixels[0][0] <= 129);
    assert.ok(pixels[0][1] >= 126 && pixels[0][1] <= 129);
    assert.deepEqual(pixels[1], [255, 0, 0, 255]);
    await button(tool, "Plain text").click();
    await tool.getByLabel("Watermark text", { exact: true }).fill("X");
    await tool.getByLabel("Font size (px)", { exact: true }).fill("12");
    await tool.getByLabel("Tile across image", { exact: true }).check();
    await button(tool, "Apply").click();
    const points = Array.from({ length: 80 }, (_, index) => [index % 20 + 1, Math.floor(index / 20) * 3 + 2]);
    const tiles = await inspect((await download(output(tool))).bytes, "image/png", points);
    assert.ok(tiles.pixels.some((pixel) => pixel[1] > 0), "At least one tiled glyph must overlay the red region");
  });

  await t.test("pixel picker supports keyboard and pointer with copyable HEX, RGB and HSL", async () => {
    const tool = await open("color-picker");
    await add(tool, split);
    const surface = tool.getByRole("button", { name: /^Sample a color/ });
    await surface.press("Shift+ArrowLeft");
    assert.equal(await tool.getByLabel("HEX", { exact: true }).inputValue(), "#ff0000");
    const rect = await surface.boundingBox();
    await surface.click({ position: { x: Math.floor(rect.width * 0.75), y: Math.floor(rect.height * 0.5) } });
    assert.equal(await tool.getByLabel("RGB", { exact: true }).inputValue(), "rgb(0, 0, 255)");
    assert.equal(await tool.getByLabel("HSL", { exact: true }).inputValue(), "hsl(240, 100%, 50%)");
    await button(tool, "Copy").first().click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "#0000ff");
  });

  await t.test("QR generation exports the configured colors and size", async () => {
    const tool = await open("qr-generator");
    await tool.getByLabel("Text or URL", { exact: true }).fill("https://tools.aoe.top/ · 图片 ✓");
    await tool.getByLabel("Size (px)", { exact: true }).fill("256");
    await tool.getByLabel("Background", { exact: true }).fill("#f0f0f0");
    await select(tool, "Error correction").selectOption("Q");
    await button(tool, "Generate").click();
    qr = await download(output(tool));
    assert.equal(qr.name, "qrcode.png");
    assert.deepEqual(await inspect(qr.bytes, "image/png", [[0, 0]]), { size: [256, 256], pixels: [[240, 240, 240, 255]] });
  });

  await t.test("QR reader decodes files, browser clipboard and paste events, then exports text", async () => {
    assert.ok(qr);
    const tool = await open("qr-reader");
    const expected = "https://tools.aoe.top/ · 图片 ✓";
    await add(tool, { name: qr.name, mimeType: "image/png", buffer: qr.bytes });
    await button(tool, "Scan").click();
    assert.equal((await download(output(tool))).bytes.toString("utf8"), expected);
    await page.evaluate(async (encoded) => {
      const image = new Blob([Uint8Array.from(atob(encoded), (value) => value.charCodeAt(0))], { type: "image/png" });
      await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
    }, qr.bytes.toString("base64"));
    await button(tool, "Paste image").click();
    await tool.getByText("clipboard.png", { exact: true }).waitFor();
    await button(tool, "Scan").click();
    await output(tool).waitFor();
    assert.equal(await tool.getByLabel("Result", { exact: true }).inputValue(), expected);
    await page.evaluate((encoded) => {
      const image = new File([Uint8Array.from(atob(encoded), (value) => value.charCodeAt(0))], "keyboard.png", { type: "image/png" });
      const clipboardData = new DataTransfer();
      clipboardData.items.add(image);
      document.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    }, qr.bytes.toString("base64"));
    await tool.getByText("keyboard.png", { exact: true }).waitFor();
    await button(tool, "Scan").click();
    await output(tool).waitFor();
    assert.equal(await tool.getByLabel("Result", { exact: true }).inputValue(), expected);
  });

  await t.test("localized mobile dark layout, drag and drop, unsupported and animated inputs", async () => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.emulateMedia({ colorScheme: "dark" });
    for (const [lang, label] of Object.entries({
      en: "Output settings", zh: "输出设置", jp: "出力設定", ko: "출력 설정", es: "Ajustes de salida",
      fr: "Paramètres de sortie", de: "Ausgabeeinstellungen", pt: "Configurações de saída",
      ru: "Настройки вывода", it: "Impostazioni di output",
    })) {
      const tool = await open("image-converter", lang);
      await tool.getByRole("heading", { name: label, exact: true }).waitFor();
      const layout = await tool.locator(".xm-image-layout").evaluate((element) => ({
        dark: document.documentElement.classList.contains("dark"),
        columns: getComputedStyle(element).gridTemplateColumns.split(" ").length,
        overflow: element.scrollWidth > element.clientWidth,
      }));
      assert.deepEqual(layout, { dark: true, columns: 1, overflow: false }, lang);
    }
    const tool = await open("image-converter", "en");
    const invalid = { name: "sample.txt", mimeType: "text/plain", buffer: Buffer.from("not an image") };
    const actl = Buffer.from("000000086163544c000000010000000000000000", "hex");
    const animated = { ...split, name: "animated.png", buffer: Buffer.concat([split.buffer.subarray(0, 33), actl, split.buffer.subarray(33)]) };
    await add(tool, [invalid, animated]);
    await tool.getByText("Choose a JPG, PNG or WebP image.", { exact: true }).waitFor();
    await tool.getByText("Animated images are unsupported.", { exact: true }).waitFor();
    await tool.locator(".xm-image-drop").evaluate((drop, encoded) => {
      const dataTransfer = new DataTransfer();
      const bytes = Uint8Array.from(atob(encoded), (value) => value.charCodeAt(0));
      dataTransfer.items.add(new File([bytes], "dropped.png", { type: "image/png" }));
      drop.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer }));
    }, split.buffer.toString("base64"));
    await tool.getByText("dropped.png", { exact: true }).waitFor();
    await button(tool, "Convert").click();
    await tool.locator(".xm-image-file-list a[download]").waitFor();
  });
  assert.deepEqual(errors, []);
  assert.deepEqual(uploads, []);
});
