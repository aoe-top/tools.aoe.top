import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { applyPatch } from "diff";
import { chromium } from "playwright";

const base = process.env.EDIT_BROWSER_URL;

test("edit tools on the integrated site in Chrome", { skip: base ? false : "Set EDIT_BROWSER_URL to a running toolbox server" }, async (t) => {
  const browser = await chromium.launch({ channel: "chrome" });
  const context = await browser.newContext({
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 1280, height: 900 },
    colorScheme: "light",
  });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const path = await mkdtemp(join(tmpdir(), "toolbox-edit-"));
  const pageErrors = [];
  const externalRequests = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  page.on("request", (request) => {
    if (request.url().includes("xm-edit-network-check.invalid")) externalRequests.push(request.url());
  });
  t.after(async () => {
    await browser.close();
    await rm(path, { recursive: true, force: true });
  });

  async function open(id, lang = "en") {
    const response = await page.goto(new URL("/" + lang + "/tools/" + id, base).href);
    assert.equal(response.status(), 200);
    const workspace = page.locator('[data-edit-tool="' + id + '"]');
    await workspace.waitFor();
    return workspace;
  }
  const button = (workspace, name) => workspace.getByRole("button", { name, exact: true });
  const textbox = (workspace, name = "Input") => workspace.getByRole("textbox", { name, exact: true });
  async function output(workspace, value, label = "Output") {
    const locator = textbox(workspace, label);
    await page.waitForFunction(({ label, value }) => Array.from(document.querySelectorAll(".xm-edit textarea")).some(
      (textarea) => textarea.getAttribute("aria-label") === label && textarea.value === value,
    ), { label, value }, { timeout: 7000 });
    assert.equal(await locator.inputValue(), value);
  }

  await t.test("JSON file input, formatting, minifying, validation, cursor jump, clipboard and download", async () => {
    const tool = await open("json-formatter");
    const input = '{"name":"示例 🚀","n":9007199254740993}';
    const fixture = join(path, "input.json");
    await writeFile(fixture, "\ufeff" + input, "utf8");
    await tool.locator('input[type="file"]').setInputFiles(fixture);
    await page.waitForFunction((input) => document.querySelector(".xm-edit textarea").value === input, input);
    await tool.getByRole("combobox", { name: "Indentation", exact: true }).selectOption("4");
    await button(tool, "Format").click();
    const formatted = '{\n    "name": "示例 🚀",\n    "n": 9007199254740993\n}';
    await output(tool, formatted);
    await button(tool, "Copy output").click();
    await tool.getByText("Copied", { exact: true }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), formatted);
    const downloadEvent = page.waitForEvent("download");
    await button(tool, "Download").click();
    const download = await downloadEvent;
    assert.equal(download.suggestedFilename(), "json-formatter.json");
    assert.equal(await readFile(await download.path(), "utf8"), formatted);

    await button(tool, "Minify").click();
    await output(tool, input);
    await button(tool, "Validate").click();
    await tool.getByText("Valid syntax", { exact: true }).waitFor();
    await textbox(tool).fill('{\n  "bad":}\n');
    await button(tool, "Validate").click();
    const failure = tool.getByRole("alert");
    await failure.waitFor();
    assert.match(await failure.innerText(), /Invalid JSON syntax\. Line 2, Column 9\./);
    await button(tool, "Go to error").click();
    assert.equal(await textbox(tool).evaluate((editor) => editor.selectionStart), 10);
    await tool.locator('input[type="file"]').setInputFiles({ name: "invalid.txt", mimeType: "text/plain", buffer: Buffer.from([255, 254]) });
    await failure.getByText("Could not read a UTF-8 file.", { exact: true }).waitFor();
    assert.equal(await textbox(tool).inputValue(), '{\n  "bad":}\n');
  });

  await t.test("XML validation and minifying, HTML, CSS, JS, SQL and bidirectional JSON/YAML", async () => {
    const cases = [
      ["xml-formatter", "<a><b/></a>", "Format", "<a>\n  <b/>\n</a>"],
      ["html-formatter", "<div><div>cat</div><div>dog</div></div>", "Format", "<div>\n  <div>cat</div>\n  <div>dog</div>\n</div>\n"],
      ["css-formatter", ".a{color:red}", "Format", ".a {\n  color: red;\n}\n"],
      ["js-formatter", "const twice=n=>n*2", "Format", "const twice = (n) => n * 2;\n"],
      ["sql-formatter", "select id from t", "Format", "SELECT\n  id\nFROM\n  t"],
      ["json-yaml", '{"a":1,"b":[true,false]}', "Convert", "a: 1\nb:\n  - true\n  - false\n"],
    ];
    for (const [id, source, action, expected] of cases) {
      const tool = await open(id);
      await textbox(tool).fill(source);
      if (id === "sql-formatter") {
        await tool.getByRole("combobox", { name: "SQL dialect", exact: true }).selectOption("postgresql");
        await tool.getByRole("combobox", { name: "Keyword case", exact: true }).selectOption("upper");
      }
      await button(tool, action).click();
      await output(tool, expected);
      if (id === "xml-formatter") {
        await button(tool, "Minify").click();
        await output(tool, source);
        await textbox(tool).fill("<a><b></a>");
        await button(tool, "Validate").click();
        await tool.getByRole("alert").getByText("Invalid XML syntax.", { exact: true }).waitFor();
      }
      if (id === "js-formatter") {
        await button(tool, "Minify").click();
        await output(tool, "const twice=c=>2*c;");
      }
      if (id === "json-yaml") {
        await tool.getByRole("combobox", { name: "Direction", exact: true }).selectOption("yamlToJson");
        await textbox(tool).fill(expected);
        await button(tool, "Convert").click();
        await output(tool, '{\n  "a": 1,\n  "b": [\n    true,\n    false\n  ]\n}');
      }
    }
  });

  await t.test("regex captures update live and a long-running job can be stopped, timed out and retried", async () => {
    const tool = await open("regex");
    await tool.getByLabel("Pattern", { exact: true }).fill("(?<key>[A-Z]): (\\d+)");
    await textbox(tool).fill("A: 0\nB: 23");
    await output(tool, "A: 0\nB: 23");
    await tool.getByText("UTF-16 offset 5", { exact: true }).waitFor();
    assert.deepEqual(await tool.locator(".xm-edit-captures dt").allTextContents(), ["$1", "$2", "key", "$1", "$2", "key"]);
    await tool.getByLabel("Pattern", { exact: true }).fill("(a+)+$");
    await textbox(tool).fill("a".repeat(35) + "!");
    const stop = button(tool, "Stop");
    await stop.waitFor();
    await stop.click();
    await stop.waitFor({ state: "hidden" });
    await button(tool, "Test regex").click();
    await tool.getByRole("alert").getByText("Processing timed out.", { exact: true }).waitFor({ timeout: 6500 });
    assert.equal(await textbox(tool).inputValue(), "a".repeat(35) + "!");
    await tool.getByLabel("Pattern", { exact: true }).fill("!");
    await output(tool, "!");
  });

  await t.test("word count, diff navigation and patch download, line transforms and Unicode", async () => {
    const count = await open("word-count");
    await textbox(count).fill("Hello 👩‍💻\n\nWört");
    await page.waitForFunction(() => Array.from(document.querySelectorAll(".xm-edit-metrics dd")).some((el) => el.textContent === "13"));
    assert.deepEqual(await count.locator(".xm-edit-metrics dd").allTextContents(), ["2", "13", "10", "3", "2", "24", "1 sec"]);

    const diff = await open("diff");
    const before = "same\nold\ncontext\nlast\n";
    const after = "same\nnew\ncontext\nlast\ntail\n";
    await textbox(diff, "Original text").fill(before);
    await textbox(diff, "Modified text").fill(after);
    await button(diff, "Compare").click();
    const removed = diff.locator(".xm-edit-diff-remove code");
    await removed.waitFor();
    assert.equal(await removed.textContent(), "old");
    assert.deepEqual(await diff.locator(".xm-edit-diff-add code").allTextContents(), ["new", "tail"]);
    await button(diff, "Next change").click();
    await button(diff, "Next change").click();
    await diff.getByText("Change 2 / 2", { exact: true }).waitFor();
    await button(diff, "Previous change").click();
    await diff.getByText("Change 1 / 2", { exact: true }).waitFor();
    await button(diff, "Unified").click();
    assert.equal(await button(diff, "Unified").getAttribute("aria-pressed"), "true");
    const patchEvent = page.waitForEvent("download");
    await button(diff, "Download patch").click();
    assert.equal(applyPatch(before, await readFile(await (await patchEvent).path(), "utf8")), after);
    await diff.getByLabel("Ignore surrounding whitespace").check();
    await textbox(diff, "Modified text").fill(" same \nold\ncontext\nlast\n");
    await button(diff, "Compare").click();
    await diff.locator(".xm-edit-metrics").getByText("Added").waitFor();
    assert.equal(await diff.locator(".xm-edit-diff-add").count(), 0);

    const cases = [
      ["deduplicate", " a \nB\nA", "Remove duplicates", "a\nB", async (tool) => {
        await tool.getByLabel("Trim each line").check();
        await tool.getByLabel("Ignore case").check();
      }],
      ["sort", "item10\nitem1\nitem2", "Sort lines", "item1\nitem2\nitem10"],
      ["case", "HTTPServer Name", "Convert", "http_server_name", (tool) => tool.getByRole("combobox", { name: "Mode", exact: true }).selectOption("snake")],
      ["replace", "a12 a34", "Replace", "a[12] a[34]", async (tool) => {
        await tool.getByLabel("Find", { exact: true }).fill("(\\d+)");
        await tool.getByLabel("Replace with").fill("[$1]");
        await tool.getByLabel("Regular expression").check();
      }],
      ["unicode", "🚀", "Convert", "U+1F680", (tool) => tool.getByRole("combobox", { name: "Mode", exact: true }).selectOption("points")],
    ];
    for (const [id, source, action, expected, setup] of cases) {
      const tool = await open(id);
      if (setup) await setup(tool);
      await textbox(tool).fill(source);
      await button(tool, action).click();
      await output(tool, expected);
    }
    const unicode = page.locator('[data-edit-tool="unicode"]');
    await unicode.getByRole("combobox", { name: "Mode", exact: true }).selectOption("decode");
    await textbox(unicode).fill("U+1F680");
    await button(unicode, "Convert").click();
    await output(unicode, "🚀");
  });

  await t.test("Markdown previews locally, with no fetches or active URLs", async () => {
    const tool = await open("markdown");
    await textbox(tool).fill([
      "# Rendered heading", "![alt](https://xm-edit-network-check.invalid/remote.png)",
      "[Link](https://xm-edit-network-check.invalid/path)",
      '<img src="https://xm-edit-network-check.invalid/raw.png">',
    ].join("\n\n"));
    const preview = tool.locator(".xm-edit-markdown");
    await preview.getByRole("heading", { name: "Rendered heading" }).waitFor();
    assert.equal(await preview.locator("a, img, iframe, script, [href], [src]").count(), 0);
    assert.match(await preview.innerText(), /alt/);
    await button(tool, "HTML source").click();
    assert.match(await textbox(tool, "HTML source").inputValue(), /<img src="https:\/\/xm-edit-network-check\.invalid\/remote\.png"/);
    assert.deepEqual(externalRequests, []);
  });

  await t.test("JSON tree expands nested arrays and switches back to lossless source", async () => {
    const tool = await open("json-formatter");
    const data = '{"number":9007199254740993,"items":[false,"<tag>"]}';
    await textbox(tool).fill(data);
    await button(tool, "JSON tree").click();
    const tree = tool.getByRole("region", { name: "JSON tree" });
    await tree.getByText(/9007199254740993/).waitFor();
    await tree.locator("summary").filter({ hasText: "items" }).click();
    await tree.getByText(/<tag>/).waitFor();
    assert.equal(await tree.locator("tag").count(), 0);
    await button(tool, "JSON source").click();
    assert.match(await textbox(tool, "Output").inputValue(), /9007199254740993/);
    await button(tool, "Minify").click();
    await output(tool, data);
  });

  await t.test("HTML sandbox preview makes no requests and CSS minifies in the worker", async () => {
    const tool = await open("html-formatter");
    const target = "https://xm-edit-network-check.invalid/hit";
    const source = `<!doctype html><html><head><link rel="preload" href="${target}" as="image">
      <meta http-equiv="refresh" content="0;url=${target}"><style>@import '${target}';</style></head>
      <body><main><h2 style="color: red; background-image: url(${target})">Local   test</h2>
      <img src="${target}" srcset="${target} 2x"><iframe src="${target}"></iframe><a href="${target}">Local link</a>
      <script>document.body.textContent = 'executed';fetch('${target}')</script></main></body></html>`;
    await textbox(tool).fill(source);
    await button(tool, "Minify").click();
    await page.waitForFunction(() => document.querySelector(".xm-edit textarea[readonly]").value.includes("Local test"));
    const compact = await textbox(tool, "Output").inputValue();
    assert.ok(compact.length < source.length);
    assert.ok(compact.includes(target));
    await button(tool, "Preview").click();
    const frame = tool.frameLocator("iframe");
    await frame.getByRole("heading", { name: "Local test" }).waitFor();
    assert.equal(await tool.locator("iframe").getAttribute("sandbox"), "");
    assert.equal(await frame.locator("script, iframe, link, [src], [srcset], [href], [onload], [action]").count(), 0);
    assert.equal(await frame.locator("h2").evaluate((el) => getComputedStyle(el).color), "rgb(255, 0, 0)");
    assert.equal(await frame.locator("h2").evaluate((el) => getComputedStyle(el).backgroundImage), "none");
    await frame.getByText("Local link").click();
    await button(tool, "HTML source").click();
    await output(tool, compact);
    assert.deepEqual(externalRequests, []);
    const css = await open("css-formatter");
    await textbox(css).fill("/* remove */ .test { color: #ff0000; width: 0px; }");
    await button(css, "Minify").click();
    await output(css, ".test{color:red;width:0}");
  });

  await t.test("random lines, entity roundtrip, regex replacement and plain-text downloads work in Chrome", async () => {
    const sort = await open("sort");
    await sort.getByRole("combobox", { name: "Order", exact: true }).selectOption("random");
    await textbox(sort).fill("X\nB\nA\nB\n");
    await button(sort, "Sort lines").click();
    await page.waitForFunction(() => document.querySelector(".xm-edit textarea[readonly]").value.length > 0);
    assert.deepEqual((await textbox(sort, "Output").inputValue()).split("\n").sort(), ["", "A", "B", "B", "X"]);
    const unicode = await open("unicode");
    await textbox(unicode).fill("A🚀");
    await unicode.getByRole("combobox", { name: "Mode", exact: true }).selectOption("htmlDecimal");
    await button(unicode, "Convert").click();
    await output(unicode, "&#65;&#128640;");
    await unicode.getByRole("combobox", { name: "Mode", exact: true }).selectOption("htmlHex");
    await button(unicode, "Convert").click();
    await output(unicode, "&#x41;&#x1F680;");
    await textbox(unicode).fill("&#x41;&#128640;&copy;");
    await unicode.getByRole("combobox", { name: "Mode", exact: true }).selectOption("htmlDecode");
    await button(unicode, "Convert").click();
    await output(unicode, "A🚀©");
    const regex = await open("regex");
    await regex.getByRole("combobox", { name: "Mode", exact: true }).selectOption("replace");
    await regex.getByLabel("Pattern", { exact: true }).fill("^(?<name>\\w+): (\\d+)");
    await regex.getByLabel("Flags", { exact: true }).fill("gm");
    await regex.getByLabel("Replace with").fill("$<name> ($2)");
    await textbox(regex).fill("Ada: 42\nLin: 17");
    await output(regex, "Ada (42)\nLin (17)");
    await regex.getByLabel("Flags", { exact: true }).fill("");
    await output(regex, "Ada (42)\nLin: 17");
    const markdown = await open("markdown");
    await textbox(markdown).fill("# 标题\n\n**内容** 🚀 [site](https://xm-edit-network-check.invalid)");
    const event = page.waitForEvent("download");
    await button(markdown, "Download TXT").click();
    const download = await event;
    assert.equal(download.suggestedFilename(), "markdown.txt");
    assert.equal(await readFile(await download.path(), "utf8"), "标题\n内容 🚀 site");
    assert.deepEqual(externalRequests, []);
  });

  await t.test("character diff highlights individual code points, switches layout and exports a usable patch", async () => {
    const tool = await open("diff");
    await tool.getByRole("combobox", { name: "Mode", exact: true }).selectOption("characters");
    await textbox(tool, "Original text").fill("A🚀kitten");
    await textbox(tool, "Modified text").fill("A🌙kitten!");
    await button(tool, "Compare").click();
    await tool.locator("del").waitFor();
    assert.deepEqual(await tool.locator("del").allTextContents(), ["🚀"]);
    assert.deepEqual(await tool.locator("ins").allTextContents(), ["🌙", "!"]);
    await button(tool, "Unified").click();
    assert.equal(await tool.locator(".xm-edit-characters code").count(), 1);
    await button(tool, "Next change").click();
    await tool.getByText("Change 1 / 2", { exact: true }).waitFor();
    const event = page.waitForEvent("download");
    await button(tool, "Download patch").click();
    assert.equal(applyPatch("A🚀kitten", await readFile(await (await event).path(), "utf8")), "A🌙kitten!");
  });

  await t.test("all ten languages render and the workspace adapts to mobile dark mode", async () => {
    const languages = {
      en: "Format", zh: "格式化", jp: "整形", ko: "서식 적용", es: "Formatear",
      fr: "Formater", de: "Formatieren", pt: "Formatar", ru: "Форматировать", it: "Formatta",
    };
    for (const [lang, caption] of Object.entries(languages)) {
      const tool = await open("json-formatter", lang);
      await button(tool, caption).waitFor();
    }
    const tool = await open("json-formatter");
    const editors = tool.locator("textarea");
    const desktop = await editors.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
    assert.ok(desktop[1].x > desktop[0].x);
    assert.equal(await editors.first().evaluate((node) => getComputedStyle(node).backgroundColor), "rgb(255, 255, 255)");

    await page.setViewportSize({ width: 375, height: 760 });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.waitForFunction(() => document.documentElement.classList.contains("dark"));
    const mobile = await editors.evaluateAll((nodes) => nodes.map((node) => node.getBoundingClientRect().toJSON()));
    assert.equal(mobile[0].x, mobile[1].x);
    assert.ok(mobile[1].y > mobile[0].y);
    assert.equal(await editors.first().evaluate((node) => getComputedStyle(node).backgroundColor), "rgb(24, 28, 37)");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
    assert.deepEqual(pageErrors, []);
  });
});
