import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { before, after, test } from "node:test";
import ExcelJS from "exceljs";
import Papa from "papaparse";
import { unzipSync, zipSync, strToU8 } from "fflate";
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import { chromium } from "playwright";

const baseURL = process.env.OFFICE_TEST_URL;
const skip = !baseURL && "Set OFFICE_TEST_URL to the running toolbox website";
let browser, context, page, primaryPdf, secondPdf, workbook, docx;
const pageErrors = [];
const outsideRequests = [];

const csv = Buffer.from('name,value\r\n"测试, alpha","line 1\nline 2"\r\n__proto__,7\r\n');
const file = (name, mimeType, buffer) => ({ name, mimeType, buffer: Buffer.from(buffer) });
const asPdf = (name, bytes) => file(name, "application/pdf", bytes);
const asCsv = (name, bytes) => file(name, "text/csv", bytes);

async function makePdf(widths) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  for (const [index, width] of widths.entries()) {
    const page = pdf.addPage([width, 120]);
    page.drawRectangle({ x: 12, y: 10, width: 25, height: 25, color: rgb(0, 0.1, 0.9) });
    page.drawText(`Page ${index + 1}`, { x: 12, y: 65, size: 14, font });
    if (index === 2) page.setRotation(degrees(90));
  }
  return pdf.save();
}

before(async () => {
  if (!baseURL) return;
  primaryPdf = await makePdf([140, 150, 160]);
  secondPdf = await makePdf([170, 180]);
  const excel = new ExcelJS.Workbook();
  const first = excel.addWorksheet("原始数据");
  first.addRow(["name", "value", "formula", "date"]);
  first.addRow(["=quoted", 7, { formula: "SUM(1,2)", result: 3 }, new Date("2025-01-02T00:00:00Z")]);
  excel.addWorksheet("Total").addRow(["中文", true, "a,b"]);
  workbook = await excel.xlsx.writeBuffer();

  const docParts = {
    "[Content_Types].xml": '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    "_rels/.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    "word/_rels/document.xml.rels": '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="https://example.com/reference" TargetMode="External"/></Relationships>',
    "word/document.xml": '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body><w:p><w:r><w:t>本地 DOCX sample</w:t></w:r></w:p><w:p><w:hyperlink r:id="rId1"><w:r><w:t>Reference</w:t></w:r></w:hyperlink></w:p></w:body></w:document>',
  };
  docx = zipSync(Object.fromEntries(Object.entries(docParts).map(([name, value]) => [name, strToU8(value)])));
  browser = await chromium.launch(process.env.OFFICE_BROWSER_CHANNEL ? { channel: process.env.OFFICE_BROWSER_CHANNEL } : {});
  context = await browser.newContext({ baseURL, acceptDownloads: true, viewport: { width: 1280, height: 900 } });
  page = await context.newPage();
  page.on("pageerror", (error) => pageErrors.push(error.message));
  context.on("request", (request) => {
    const url = new URL(request.url());
    const localResource = url.protocol === "blob:" || url.protocol === "data:" || url.origin === new URL(baseURL).origin;
    if (!localResource || !["GET", "HEAD"].includes(request.method()) ||
        (url.pathname.startsWith("/api/") && url.pathname !== "/api/v1/config") || /sample-private/i.test(url.href)) {
      outsideRequests.push(`${request.method()} ${request.url()}`);
    }
  });
});

after(async () => {
  if (!browser) return;
  await browser.close();
  assert.deepEqual(pageErrors, [], "Office tools reported uncaught browser errors");
  assert.deepEqual(outsideRequests, [], "Office tools accessed a remote service or sent a file");
});

const work = () => page.locator(".office-workspace");
const inputs = () => work().locator('input[type="file"]');
const button = (name) => work().getByRole("button", { name, exact: true });
const run = () => work().locator('button[type="submit"]').click();
const link = (name) => work().getByRole("link", { name: `Download: ${name}`, exact: true });
const batchLink = () => work().getByRole("link", { name: "Download all (ZIP)", exact: true });

async function visit(id, lang = "en") {
  const result = await page.goto(`/${lang}/tools/${id}`);
  assert.equal(result.status(), 200);
  await work().waitFor();
}

async function download(locator) {
  const [item] = await Promise.all([page.waitForEvent("download"), locator.click()]);
  assert.equal(await item.failure(), null);
  const bytes = await readFile(await item.path());
  assert.ok(bytes.length);
  return { name: item.suggestedFilename(), bytes };
}

async function pdfProperties(bytes) {
  const pdf = await PDFDocument.load(bytes);
  return pdf.getPages().map((page) => [page.getWidth(), page.getHeight(), page.getRotation().angle]);
}

function officeTest(name, runTest) {
  test(name, { skip, timeout: 45000 }, runTest);
}

officeTest("Excel → CSV exports all worksheets in a ZIP and one sheet on demand", async () => {
  await visit("excel-csv");
  await inputs().setInputFiles(file("sample-private.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", workbook));
  await run();
  const zip = await download(batchLink());
  const entries = unzipSync(zip.bytes);
  assert.deepEqual(Object.keys(entries), ["sample-private-原始数据.csv", "sample-private-Total.csv"]);
  const body = Buffer.from(entries["sample-private-原始数据.csv"]).toString("utf8");
  assert.ok(body.startsWith("\uFEFFname,value,formula,date\r\n"));
  assert.match(body, /"'=quoted",7,3,2025-01-02T00:00:00.000Z/);
  assert.match(Buffer.from(entries["sample-private-Total.csv"]).toString("utf8"), /中文,true,"a,b"/);
  await work().getByLabel("Worksheet number (0 = all)").fill("2");
  await run();
  const single = await download(link("sample-private.csv"));
  assert.match(single.bytes.toString("utf8"), /中文,true,"a,b"/);
});

officeTest("CSV → Excel downloads an XLSX per file and preserves text, leading zeroes and formulas as text", async () => {
  await visit("excel-csv");
  await button("CSV → Excel").click();
  assert.equal(await inputs().getAttribute("accept"), ".csv");
  const [drop, other] = [
    asCsv("sample-private.csv", Buffer.from('name,identifier,value\r\n"测试, alpha",00123,"a\nb"\r\nformula,42,=1+1\r\n')),
    asCsv("utf16.csv", Buffer.from("\uFEFFname\tvalue\r\n中文\t007\r\n", "utf16le")),
  ];
  await inputs().setInputFiles([drop, other]);
  await run();
  const archive = await download(batchLink());
  const entries = unzipSync(archive.bytes);
  assert.deepEqual(Object.keys(entries), ["sample-private.xlsx", "utf16.xlsx"]);
  const result = new ExcelJS.Workbook();
  await result.xlsx.load(Buffer.from(entries["sample-private.xlsx"]));
  const sheet = result.getWorksheet("CSV");
  assert.equal(sheet.getCell("A2").value, "测试, alpha");
  assert.equal(sheet.getCell("B2").value, "00123");
  assert.equal(sheet.getCell("C2").value, "a\nb");
  assert.equal(sheet.getCell("C3").value, "=1+1");
  assert.equal(sheet.getCell("C3").type, ExcelJS.ValueType.String);
  await result.xlsx.load(Buffer.from(entries["utf16.xlsx"]));
  assert.equal(result.getWorksheet("CSV").getCell("A2").value, "中文");
  assert.equal(result.getWorksheet("CSV").getCell("B2").value, "007");
  const single = await download(link("sample-private.xlsx"));
  assert.deepEqual(single.bytes, Buffer.from(entries["sample-private.xlsx"]));
});

officeTest("CSV → JSON covers file batches, duplicate names, malformed input and pasted rows", async () => {
  await visit("csv-json");
  await inputs().setInputFiles([
    asCsv("data.csv", csv),
    asCsv("data.csv", Buffer.from("name,value\nsecond,2")),
    asCsv("bad.csv", Buffer.from("name,value\n1,2,3")),
  ]);
  await run();
  await work().getByRole("alert").getByText(/bad.csv.*headers/).waitFor();
  await work().getByRole("button", { name: "Preview: data.json" }).click();
  const preview = JSON.parse(await work().getByRole("textbox", { name: "data.json" }).inputValue());
  assert.deepEqual(preview[0], { name: "测试, alpha", value: "line 1\nline 2" });
  const entries = unzipSync((await download(batchLink())).bytes);
  assert.deepEqual(Object.keys(entries), ["data.json", "data-2.json"]);
  assert.equal(JSON.parse(Buffer.from(entries["data-2.json"]))[0].name, "second");
  await button("Paste text").click();
  await work().getByLabel("First row is a header").uncheck();
  await work().getByLabel("Input text").fill("one;two\nthree;four");
  await run();
  assert.deepEqual(JSON.parse((await download(link("table.json"))).bytes), [["one", "two"], ["three", "four"]]);
});

officeTest("JSON → CSV accepts objects and rows from files or pasted text and rejects invalid structures", async () => {
  await visit("csv-json");
  await button("JSON → CSV").click();
  assert.equal(await inputs().getAttribute("accept"), ".json");
  const asJson = (name, data) => file(name, "application/json", Buffer.from(JSON.stringify(data)));
  await inputs().setInputFiles([
    asJson("data.json", [{ name: '中文, "引号"', formula: "=1+1", number: -5 }, { name: "line\nnext", nested: { id: 7 } }]),
    asJson("rows.json", [["x", "y"], ["a,b", null], ["=1+1", false]]),
    asJson("bad.json", [{ name: "mixed" }, ["row"]]),
  ]);
  await run();
  await work().getByRole("alert").getByText(/bad.json.*JSON array/).waitFor();
  const entries = unzipSync((await download(batchLink())).bytes);
  assert.deepEqual(Object.keys(entries), ["data.csv", "rows.csv"]);
  const decoded = Buffer.from(entries["data.csv"]).toString("utf8");
  assert.ok(decoded.startsWith("\uFEFF"));
  assert.deepEqual(Papa.parse(decoded).data, [
    ["name", "formula", "number", "nested"],
    ['中文, "引号"', "'=1+1", "-5", ""],
    ["line\nnext", "", "", '{"id":7}'],
  ]);
  assert.deepEqual(Papa.parse(Buffer.from(entries["rows.csv"]).toString("utf8")).data, [
    ["x", "y"], ["a,b", ""], ["'=1+1", "false"],
  ]);
  await button("Paste text").click();
  await work().getByLabel("Escape spreadsheet formulas").uncheck();
  await work().getByLabel("Input text").fill('[["=1+1","a,b"],["001"]]');
  await run();
  const output = await download(link("table.csv"));
  assert.deepEqual(Papa.parse(output.bytes.toString("utf8")).data, [["=1+1", "a,b"], ["001", ""]]);
});

officeTest("DOCX converts actual document text and previews safe offline HTML", async () => {
  await visit("docx");
  await inputs().setInputFiles(file("notes.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", docx));
  await run();
  assert.match((await download(link("notes.txt"))).bytes.toString("utf8"), /本地 DOCX sample/);
  await work().getByLabel("Format").selectOption("html");
  await run();
  const html = (await download(link("notes.html"))).bytes.toString("utf8");
  assert.match(html, /<p>本地 DOCX sample<\/p>/);
  assert.match(html, /Content-Security-Policy/);
  assert.match(html, /Reference/);
  assert.doesNotMatch(html, /example\.com/);
  await work().getByRole("button", { name: "Preview: notes.html" }).click();
  await work().frameLocator("iframe").getByText("本地 DOCX sample").waitFor();
});

officeTest("PDF merge reads page counts, parses thumbnails and follows the selected file order", async () => {
  await visit("pdf-merge");
  await inputs().setInputFiles([asPdf("first.pdf", primaryPdf), asPdf("second.pdf", secondPdf)]);
  await work().locator(".office-file").first().getByText("Pages: 3", { exact: false }).waitFor();
  await work().locator(".office-thumb img").first().waitFor();
  await button("Move up: second.pdf").click();
  await work().getByLabel("File name").fill("combined.PDF");
  await run();
  const output = await download(link("combined.pdf"));
  assert.deepEqual(await pdfProperties(output.bytes), [[170, 120, 0], [180, 120, 0], [140, 120, 0], [150, 120, 0], [160, 120, 90]]);
});

officeTest("PDF split accepts grouped ranges, rejects invalid page indices and downloads each new PDF", async () => {
  await visit("pdf-split");
  await inputs().setInputFiles(asPdf("report.pdf", primaryPdf));
  const groups = work().getByLabel(/Page groups/);
  await groups.fill("4");
  await run();
  await work().getByRole("alert").getByText(/valid page numbers/).waitFor();
  await groups.fill("3, 1；2");
  await run();
  const entries = unzipSync((await download(batchLink())).bytes);
  assert.deepEqual(Object.keys(entries), ["report-part-1.pdf", "report-part-2.pdf"]);
  assert.deepEqual(await pdfProperties(entries["report-part-1.pdf"]), [[160, 120, 90], [140, 120, 0]]);
  assert.deepEqual(await pdfProperties(entries["report-part-2.pdf"]), [[150, 120, 0]]);
});

officeTest("PDF page organizer resets and exports page moves, deletions and relative rotation", async () => {
  await visit("pdf-pages");
  await inputs().setInputFiles(asPdf("report.pdf", primaryPdf));
  await button("Move up: Page 3").click();
  await button("Rotate clockwise: Page 3").click();
  await button("Remove: Page 2").click();
  await run();
  assert.deepEqual(await pdfProperties((await download(link("report-edited.pdf"))).bytes), [[140, 120, 0], [160, 120, 180]]);
  await button("Reset").click();
  await work().getByLabel("Set order by page number").fill("2:270,1");
  await work().getByLabel("Set order by page number").press("Enter");
  await run();
  assert.deepEqual(await pdfProperties((await download(link("report-edited.pdf"))).bytes), [[150, 120, 270], [140, 120, 0]]);
});

officeTest("PDF → images creates nonempty PNG pixels and renders JPEG at requested resolution", async () => {
  await visit("pdf-image");
  await inputs().setInputFiles(asPdf("scan.pdf", primaryPdf));
  await work().getByLabel("Page range (optional)").fill("3,1");
  await work().getByLabel("Render scale").selectOption("1");
  await run();
  const entries = unzipSync((await download(batchLink())).bytes);
  assert.deepEqual(Object.keys(entries), ["scan-page-3.png", "scan-page-1.png"]);
  for (const [name, expected] of [["scan-page-3.png", [120, 160]], ["scan-page-1.png", [140, 120]]]) {
    const image = Buffer.from(entries[name]);
    assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], expected);
    const colored = await page.evaluate(async (bytes) => {
      const bmp = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: "image/png" }));
      const canvas = document.createElement("canvas");
      canvas.width = bmp.width;
      canvas.height = bmp.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(bmp, 0, 0);
      const pixels = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
      return pixels.some((value, index) => index % 4 === 0 && value < 60 && pixels[index + 2] > 170);
    }, [...image]);
    assert.ok(colored, `${name} must contain the actual document artwork`);
  }
  await work().getByLabel("Format").selectOption("image/jpeg");
  await work().getByLabel("Render scale").selectOption("2");
  await work().getByLabel("Page range (optional)").fill("2");
  await run();
  const jpg = (await download(link("scan-page-2.jpg"))).bytes;
  assert.deepEqual([...jpg.subarray(0, 3)], [0xff, 0xd8, 0xff]);
  await work().getByRole("button", { name: "Preview: scan-page-2.jpg" }).click();
  await work().getByRole("img", { name: "scan-page-2.jpg" }).waitFor();
  await page.waitForFunction(() => {
    const image = document.querySelector(".office-result-preview img");
    return image?.naturalWidth === 300 && image.naturalHeight === 240;
  });
});

officeTest("Images → PDF imports PNG and JPEG with sizing, ordering and format validation", async () => {
  await visit("image-pdf");
  await inputs().setInputFiles(file("invalid.txt", "text/plain", Buffer.from("bad")));
  await work().getByRole("alert").getByText(/Unsupported file type/).waitFor();
  const images = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 60;
    canvas.height = 40;
    const context = canvas.getContext("2d");
    context.fillStyle = "#2563eb";
    context.fillRect(0, 0, 60, 40);
    const png = canvas.toDataURL("image/png").split(",")[1];
    canvas.width = 40;
    canvas.height = 80;
    context.fillStyle = "#17254b";
    context.fillRect(0, 0, 40, 80);
    return [png, canvas.toDataURL("image/jpeg").split(",")[1]];
  });
  await inputs().setInputFiles([
    file("hero.png", "image/png", Buffer.from(images[0], "base64")),
    file("page.jpg", "image/jpeg", Buffer.from(images[1], "base64")),
  ]);
  await button("Move up: page.jpg").click();
  await work().getByLabel("Margin (pt)").fill("5");
  await run();
  assert.deepEqual(await pdfProperties((await download(link("images.pdf"))).bytes), [[40, 70, 0], [55, 40, 0]]);
  await work().getByLabel("Page size").selectOption("letter");
  await run();
  assert.deepEqual(await pdfProperties((await download(link("images.pdf"))).bytes), [[612, 792, 0], [612, 792, 0]]);
});

officeTest("Cancellation preserves source documents and allows the conversion to be retried", async () => {
  await visit("docx");
  const item = (number) => file(`notes-${number}.docx`, "application/vnd.openxmlformats-officedocument.wordprocessingml.document", docx);
  await inputs().setInputFiles(Array.from({ length: 15 }, (_, number) => item(number)));
  await run();
  await button("Cancel").click();
  await work().getByRole("status").getByText("Processing cancelled.").waitFor();
  assert.equal(await work().locator(".office-file").count(), 15);
  await run();
  assert.equal(Object.keys(unzipSync((await download(batchLink())).bytes)).length, 15);
});

officeTest("Office controls render in all ten locales on narrow and wide light/dark layouts", async () => {
  const translations = {
    en: "Choose files", zh: "选择文件", jp: "ファイルを選択", ko: "파일 선택", es: "Elegir archivos",
    fr: "Choisir les fichiers", de: "Dateien auswählen", pt: "Selecionar arquivos", ru: "Выбрать файлы", it: "Scegli file",
  };
  for (const [lang, label] of Object.entries(translations)) {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await visit("pdf-merge", lang);
    await button(label).waitFor();
    const narrow = await work().evaluate((root) => {
      const source = root.querySelector(".office-source").getBoundingClientRect();
      const settings = root.querySelector(".office-settings").getBoundingClientRect();
      return {
        titleCount: root.querySelectorAll("h1").length,
        color: getComputedStyle(root).color,
        width: root.clientWidth, scrollWidth: root.scrollWidth,
        stacked: source.left === settings.left && settings.top >= source.bottom,
      };
    });
    assert.equal(narrow.titleCount, 0);
    assert.equal(narrow.color, "rgb(241, 245, 249)");
    assert.ok(narrow.stacked, `Expected stacked panels in ${lang}`);
    assert.equal(narrow.width, narrow.scrollWidth);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  await visit("pdf-merge");
  const wide = await work().evaluate((root) => {
    const source = root.querySelector(".office-source").getBoundingClientRect();
    const settings = root.querySelector(".office-settings").getBoundingClientRect();
    return { color: getComputedStyle(root).color, sideBySide: source.top === settings.top && settings.left >= source.right };
  });
  assert.deepEqual(wide, { color: "rgb(15, 23, 42)", sideBySide: true });
});

officeTest('CSV encoding controls decode GB18030 and support UTF-8 without BOM', async () => {
 await visit('csv-json');
 await work().getByLabel('CSV encoding').selectOption('GB18030');
 await inputs().setInputFiles(asCsv('cn.csv', Buffer.from([110,97,109,101,10,0xd6,0xd0,0xce,0xc4])));
 await run();
 const result=await download(link('cn.json'));
 assert.deepEqual(JSON.parse(result.bytes.toString('utf8')),[{name:'中文'}]);
 await visit('excel-csv');
 await inputs().setInputFiles(file('demo.xlsx','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',workbook));
 await work().getByLabel('CSV encoding').selectOption('plain');
 await work().getByLabel('Worksheet number (0 = all)').fill('1');
 await run();
 const out=await download(link('demo.csv'));
 assert.match(out.bytes.toString('utf8'),/^name,value/);
});
