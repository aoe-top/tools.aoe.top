import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { chromium } from 'playwright';
import { PDFDocument } from 'pdf-lib';
import { unzipSync } from 'fflate';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import { fixtureDir, generateFixtures } from './files-fixtures.mjs';

const baseUrl = (process.env.BASE_URL || 'http://localhost:5173').replace(/\/$/, '');
const operations = [
  ['excel-csv', 'sample.xlsx', 'csv'],
  ['csv-json', 'sample.csv', 'json'],
  ['docx', 'sample.docx', 'txt'],
  ['pdf-merge', ['sample.pdf', 'sample.pdf'], 'pdf'],
  ['pdf-split', 'sample.pdf', 'zip'],
  ['pdf-pages', 'sample.pdf', 'pdf'],
  ['pdf-image', 'sample.pdf', 'zip'],
  ['image-pdf', 'sample.png', 'pdf'],
  ['image-converter', 'sample.jpg', 'webp'],
  ['image-compressor', 'sample.png', 'webp'],
  ['image-resize', 'sample.png', 'png'],
  ['image-crop', 'sample.png', 'png'],
  ['image-watermark', 'sample.png', 'png'],
  ['color-picker', 'sample.png', 'text'],
  ['qr-generator', null, 'png'],
  ['qr-reader', 'sample-qr.png', 'txt'],
];

let browser;
let context;
let page;
let mutatingRequests;

test.before(async () => {
  await generateFixtures();
  browser = await chromium.launch({ channel: 'chrome', headless: true });
  context = await browser.newContext({ acceptDownloads: true });
  page = await context.newPage();
  mutatingRequests = [];
  page.on('request', (request) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method())) mutatingRequests.push(`${request.method()} ${request.url()}`);
  });
  await page.goto(`${baseUrl}/zh/`, { waitUntil: 'domcontentloaded' });
});

test.after(async () => {
  try {
    assert.deepEqual(mutatingRequests, [], `Local file tools must not upload data: ${mutatingRequests.join(', ')}`);
  } finally {
    await context?.close();
    await browser?.close();
  }
});

async function setInput(id, fileNames) {
  const files = (Array.isArray(fileNames) ? fileNames : [fileNames]).map((name) => path.join(fixtureDir, name));
  const candidates = page.locator('input[type="file"]');
  await candidates.first().waitFor({ state: 'attached', timeout: 15000 });
  assert.ok(await candidates.count(), `${id}: file input should be rendered`);
  let chosen;
  for (let index = 0; index < await candidates.count(); index++) {
    const input = candidates.nth(index);
    const accept = await input.getAttribute('accept') || '';
    if (files.every((file) => !accept || accept.includes(path.extname(file).slice(1)) || accept.includes('image/*') && /\.(png|jpe?g)$/i.test(file))) {
      chosen = input;
      break;
    }
  }
  assert.ok(chosen, `${id}: no compatible file input for ${files.map((file) => path.basename(file)).join(', ')}`);
  await chosen.setInputFiles(files);
}

async function perform(id) {
  const submit = page.locator('.workspace button[type="submit"]');
  if (await submit.count()) {
    await submit.first().click();
  } else {
    const action = page.locator('.workspace button').filter({ hasText: /转换|压缩|调整|裁剪|加水印|应用|读取|识别|解码|扫描|生成|合并|拆分|页面|导出|convert|compress|resize|crop|apply|read|decode|scan|generate|merge|split|export/i }).first();
    assert.ok(await action.count(), `${id}: operation button not found`);
    await action.click();
  }
}

async function downloaded(extension, index = 0) {
  const link = page.locator(`.workspace a[download$=".${extension}"]`).nth(index);
  await link.waitFor({ state: 'visible', timeout: 15000 });
  const [download] = await Promise.all([page.waitForEvent('download'), link.click()]);
  const saved = await download.path();
  assert.ok(saved, 'download should have a file path');
  const bytes = await readFile(saved);
  assert.ok(bytes.byteLength > 0, `${download.suggestedFilename()} should not be empty`);
  return { name: download.suggestedFilename(), bytes };
}

async function verifyOutput(id, expected, output) {
  const name = output.name.toLowerCase();
  if (expected === 'csv') {
    assert.match(name, /\.csv$/);
    assert.match(output.bytes.toString('utf8'), /alpha,3,true/);
  } else if (expected === 'json') {
    assert.match(name, /\.json$/);
    const parsed = JSON.parse(output.bytes.toString('utf8'));
    assert.equal(parsed[0].name, 'alpha');
    assert.equal(Number(parsed[1].quantity), 7);
  } else if (expected === 'txt') {
    assert.match(name, /\.txt$/);
    if (id === 'docx') assert.match(output.bytes.toString('utf8'), /DOCX extraction works/);
    else assert.match(output.bytes.toString('utf8'), /example\.com\/file-test/i);
  } else if (expected === 'pdf') {
    assert.match(name, /\.pdf$/);
    const pdf = await PDFDocument.load(output.bytes);
    const expectedPages = id === 'pdf-merge' ? 4 : 1;
    assert.equal(pdf.getPageCount(), expectedPages, `${id}: page count in downloaded PDF`);
  } else if (expected === 'zip') {
    assert.match(name, /\.zip$/);
    const files = unzipSync(output.bytes);
    const names = Object.keys(files);
    assert.ok(names.length >= 1, `${id}: archive should contain generated files`);
    if (id === 'pdf-split') {
      const pdfs = names.filter((file) => file.endsWith('.pdf'));
      assert.equal(pdfs.length, 2);
      for (const file of pdfs) assert.equal((await PDFDocument.load(files[file])).getPageCount(), 1);
    }
    if (id === 'pdf-image') assert.ok(names.some((file) => /\.(png|jpe?g)$/i.test(file)));
  } else if (expected === 'webp' || expected === 'png') {
    assert.match(name, new RegExp(`\\.${expected}$`));
    if (expected === 'webp') {
      assert.equal(output.bytes.subarray(0, 4).toString(), 'RIFF');
      assert.equal(output.bytes.subarray(8, 12).toString(), 'WEBP');
      assert.ok(output.bytes.length > 40);
    }
    if (expected === 'png') {
      const image = PNG.sync.read(output.bytes);
      if (id === 'image-resize') assert.deepEqual([image.width, image.height], [32, 24]);
      if (id === 'image-crop') {
        assert.ok(image.width >= 51 && image.width <= 52, `crop width ${image.width}`);
        assert.equal(image.height, 38);
      }
      if (id === 'qr-generator') {
        assert.deepEqual([image.width, image.height], [320, 320]);
        assert.equal(jsQR(new Uint8ClampedArray(image.data), image.width, image.height)?.data, 'https://example.com/file-test');
      }
      if (id === 'image-watermark') {
        const original = await readFile(path.join(fixtureDir, 'sample.png'));
        assert.notDeepEqual(output.bytes, original, 'watermark should change the image pixels');
      }
    }
  }
}

for (const [id, input, outputType] of operations) {
  test(`local file operation: ${id}`, async () => {
    await page.goto(`${baseUrl}/zh/tools/${id}`, { waitUntil: 'domcontentloaded' });
    await page.locator('.workspace').waitFor({ state: 'visible' });
    if (input) await setInput(id, input);

    if (id === 'docx') {
      const select = page.locator('.workspace select').first();
      if (await select.count()) await select.selectOption('txt').catch(() => {});
    }
    if (id === 'image-resize') {
      const width = page.getByLabel(/宽度|Width/i).first();
      if (await width.count()) await width.fill('32');
    }
    if (id === 'image-watermark') {
      const mark = page.getByLabel(/水印文字|Watermark text/i).first();
      if (await mark.count()) await mark.fill('AOE LOCAL');
    }
    if (id === 'qr-generator') {
      const text = page.locator('.workspace textarea').first();
      await text.fill('https://example.com/file-test');
    }
    if (id === 'pdf-pages') {
      await page.locator('.workspace .office-pages li').nth(1).waitFor({ state: 'attached', timeout: 10000 });
      await page.locator('.workspace .office-order-controls input').fill('2');
      await page.locator('.workspace .office-order-controls button').click();
    }
    if (id === 'color-picker') {
      await page.locator('.workspace .xm-image-pixel-surface').waitFor({ state: 'visible', timeout: 10000 });
      const preview = page.locator('.workspace .xm-image-pixel-surface').first();
      const box = await preview.boundingBox();
      assert.ok(box, 'color sample preview should render');
      await preview.click({ position: { x: box.width * 0.25, y: box.height * 0.25 } });
      const hex = page.locator('.workspace input[readonly]').first();
      await hex.waitFor({ state: 'visible' });
      assert.equal((await hex.inputValue()).toLowerCase(), '#dc3228');
    }

    if (id === 'color-picker') return;
    await perform(id);
    const extension = outputType === 'zip' ? 'zip' : outputType;
    const result = await downloaded(extension);
    await verifyOutput(id, outputType, result);
    if (id === 'excel-csv') {
      const second = await downloaded('csv', 1);
      assert.match(second.bytes.toString('utf8'), /XLSX second sheet preserved/);
    }
  });
}

test('generated samples include the stable CSV source rows', async () => {
  const bytes = await readFile(path.join(fixtureDir, 'sample.csv'), 'utf8');
  assert.equal(bytes, 'name,quantity,active\nalpha,3,true\nbeta,7,false\n');
});
