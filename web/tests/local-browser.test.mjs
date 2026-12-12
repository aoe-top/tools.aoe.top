import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';
import { expect } from 'playwright/test';
import { languages, translate } from '../app/tools/local/i18n.ts';

const baseURL = process.env.LOCAL_TEST_URL;
let browser;
let context;
let page;
let work;
const errors = [];
const uploads = [];
const toolIds = new Set();

before(async () => {
  if (!baseURL) return;
  browser = await chromium.launch({ channel: 'chrome' });
  context = await browser.newContext({
    baseURL,
    viewport: { width: 1280, height: 900 },
    timezoneId: 'America/New_York',
    permissions: ['clipboard-read', 'clipboard-write'],
  });
  // The development server can hot-reload workspaces while other modules are being edited.
  const host = new URL(baseURL).host;
  await context.routeWebSocket((url) => url.host === host && url.pathname === '/' && url.searchParams.has('token'), () => {});
  page = await context.newPage();
  page.setDefaultTimeout(7000);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (request.method() !== 'GET' && request.method() !== 'HEAD') uploads.push(request.url());
  });
  work = page.locator('.xlocal');
});

after(async () => {
  if (!browser) return;
  await browser.close();
  assert.deepEqual(uploads, [], 'Local tooling should send no network payloads');
  assert.deepEqual(errors, [], 'Browser should report no page errors');
});

function browserTest(name, id, run) {
  toolIds.add(id);
  test(name, { skip: !baseURL && 'Set LOCAL_TEST_URL to the running toolbox site', timeout: 45000 }, async () => {
    const response = await page.goto(`/en/tools/${id}`);
    assert.equal(response.status(), 200);
    await work.waitFor();
    await run();
  });
}

const label = (name) => work.getByLabel(name, { exact: true });
const button = (name) => work.getByRole('button', { name, exact: true });
const radio = (name) => work.locator('.xlocal-choices').getByText(name, { exact: true });
const result = (name) => work.locator('dt').filter({ hasText: name }).locator('..').locator('code');
const alert = () => work.getByRole('alert');

browserTest('password masks results, changes its parameters and copies the generated values', 'password', async () => {
  await expect(label('Result')).toHaveValue('•'.repeat(16));
  await label('Password length').fill('24');
  await label('Count').fill('3');
  await label('Exclude similar characters').check();
  await button('Regenerate').click();
  await expect(label('Result')).toHaveValue(Array(3).fill('•'.repeat(24)).join('\n'));
  await button('Show').click();
  const value = await label('Result').inputValue();
  assert.equal(value.split('\n').length, 3);
  for (const line of value.split('\n')) {
    assert.match(line, /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{24}$/);
    assert.doesNotMatch(line, /[0O1Il|]/);
  }
  await button('Copy').click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), value);
  await button('Hide').click();
  await expect(label('Result')).toHaveValue(Array(3).fill('•'.repeat(24)).join('\n'));
});

browserTest('AES encrypts and decrypts text and rejects a wrong passphrase', 'aes', async () => {
  const plain = '秘密 🔐\nnaïve';
  await label('Passphrase').fill('testing phrase');
  await work.locator('textarea').first().fill(plain);
  await button('Encrypt').click();
  await expect(work.locator('textarea[readonly]')).toHaveValue(/^aesgcm-v1\./);
  await button('Use result as input').click();
  await label('Passphrase').fill('incorrect');
  await button('Decrypt').click();
  await expect(alert()).toContainText('Decryption failed');
  await label('Passphrase').fill('testing phrase');
  await button('Decrypt').click();
  await expect(work.locator('textarea[readonly]')).toHaveValue(plain);
});

browserTest('hash produces the expected digest for text and an actual browser file', 'hash', async () => {
  const value = '你好 Hello';
  await work.getByRole('textbox', { name: 'Text', exact: true }).fill(value);
  await button('Calculate').click();
  await expect(label('Result')).toHaveValue(createHash('sha256').update(value).digest('hex'));
  await radio('File').click();
  await label('Algorithm').selectOption('MD5');
  await label('Format').selectOption('base64');
  const buffer = Buffer.from([0, 231, 255, 10, 31, 13]);
  await work.locator('input[type="file"]').setInputFiles({ name: 'binary-test.bin', mimeType: 'application/octet-stream', buffer });
  await button('Calculate').click();
  await expect(label('Result')).toHaveValue(createHash('md5').update(buffer).digest('base64'));
});

browserTest('HMAC generates, verifies and reports a mismatch', 'hmac', async () => {
  const signature = createHmac('sha256', 'secret').update('message').digest('base64url');
  await label('Secret key').fill('secret');
  await label('Text').fill('message');
  await label('Format').selectOption('base64url');
  await button('Generate').click();
  await expect(label('Result')).toHaveValue(signature);
  await radio('Verify').click();
  await label('Expected HMAC').fill(signature);
  await button('Verify').click();
  await expect(work.getByText('HMAC matches.', { exact: true })).toBeVisible();
  await label('Text').fill('modified');
  await button('Verify').click();
  await expect(work.getByText('HMAC does not match.', { exact: true })).toBeVisible();
});

browserTest('Base64 keeps Unicode through URL-safe encoding and decoding', 'base64', async () => {
  const value = '测试 🚀';
  await work.getByRole('textbox', { name: 'Text', exact: true }).fill(value);
  await label('Format').selectOption('base64url');
  await button('Encode').click();
  await expect(label('Result')).toHaveValue(Buffer.from(value).toString('base64url'));
  await button('Use result as input').click();
  await button('Decode').click();
  await expect(label('Result')).toHaveValue(value);
  await label('Encoded text').fill('a===');
  await button('Decode').click();
  await expect(alert()).toContainText('Check the input format');
});

browserTest('Base64 encodes files as Data URLs and downloads matching bytes from pasted or uploaded data', 'base64', async () => {
  const bytes = Buffer.from([0, 255, 231, 13, 10, 128]);
  const dataUrl = `data:application/octet-stream;base64,${bytes.toString('base64')}`;
  await radio('File').click();
  await work.locator('input[type="file"]').setInputFiles({
    name: 'file.bin', mimeType: 'application/octet-stream', buffer: bytes,
  });
  await label('Format').selectOption('dataUrl');
  await button('Encode').click();
  await expect(label('Result')).toHaveValue(dataUrl);
  const [encoded] = await Promise.all([page.waitForEvent('download'), button('Download file').click()]);
  assert.equal(encoded.suggestedFilename(), 'encoded.txt');
  assert.equal(await readFile(await encoded.path(), 'utf8'), dataUrl);
  await button('Use result as input').click();
  await expect(label('Encoded text')).toHaveValue(dataUrl);
  await button('Decode').click();

  async function download() {
    const [file] = await Promise.all([page.waitForEvent('download'), button('Download file').click()]);
    assert.equal(file.suggestedFilename(), 'decoded.bin');
    assert.deepEqual(await readFile(await file.path()), bytes);
  }

  await download();
  await label('Encoded text file').setInputFiles({
    name: 'encoded.txt', mimeType: 'text/plain', buffer: Buffer.from(dataUrl),
  });
  await button('Decode').click();
  await download();
});

browserTest('URL encoding round trips a form value and a complete URL', 'url', async () => {
  await label('Text').fill('a b+中');
  await label('Format').selectOption('formValue');
  await button('Encode').click();
  await expect(label('Result')).toHaveValue('a+b%2B%E4%B8%AD');
  await button('Use result as input').click();
  await button('Decode').click();
  await expect(label('Result')).toHaveValue('a b+中');
  await radio('Encode').click();
  await label('Format').selectOption('fullUrl');
  await label('Text').fill('https://example.com/中文?a=1');
  await button('Encode').click();
  await expect(label('Result')).toHaveValue('https://example.com/%E4%B8%AD%E6%96%87?a=1');
});

browserTest('calculator handles the keyboard, keypad, chained operations and history', 'calculator', async () => {
  await label('Expression').fill('128 × 7.5');
  await label('Expression').press('Enter');
  await expect(work.locator('output')).toHaveText('960');
  await button('+').click();
  await button('4').click();
  await button('Calculate').click();
  await expect(work.locator('output')).toHaveText('964');
  await expect(work.locator('ol li')).toHaveCount(2);
  await label('Expression').fill('200+10');
  await button('%').click();
  await button('Calculate').click();
  await expect(work.locator('output')).toHaveText('220');
  await button('Clear').last().click();
  await expect(work.getByText('No calculations yet.')).toBeVisible();
});

browserTest('units convert and swap, including temperature and bounds', 'units', async () => {
  await expect(label('Result')).toHaveValue('2500');
  await button('Swap units').click();
  await expect(label('From')).toHaveValue('m');
  await expect(label('Value')).toHaveValue('2500');
  await expect(label('Result')).toHaveValue('2.5');
  await label('Category').selectOption('temperature');
  await label('Value').fill('100');
  await expect(label('Result')).toHaveValue('212');
  await label('Value').fill('-300');
  await expect(alert()).toContainText('out of range');
});

browserTest('base converter renders exact output beyond the safe integer range', 'base-converter', async () => {
  await label('Value').fill('9007199254740993');
  await expect(result('Hexadecimal')).toHaveText('20000000000001');
  await label('Input base').selectOption('2');
  await label('Value').fill('1002');
  await expect(alert()).toContainText('Check the input format');
  await label('Value').fill('0b1010');
  await expect(result('Hexadecimal')).toHaveText('A');
});

browserTest('timestamp converts both directions and preserves milliseconds', 'timestamp', async () => {
  await label('Unix timestamp').fill('1.001');
  await label('Unit').selectOption('s');
  await button('Convert').click();
  await expect(result('ISO 8601')).toHaveText('1970-01-01T00:00:01.001Z');
  await radio('Date to timestamp').click();
  await label('Time zone').selectOption('utc');
  await label('Date and time').fill('2024-02-29T12:34:56.789');
  await button('Convert').click();
  await expect(result('Milliseconds')).toHaveText('1709210096789');
  await expect(result('Asia/Shanghai')).toHaveText(/20:34:56\.789 GMT\+08:00/);
  await expect(result('America/New_York')).toHaveText(/07:34:56\.789 GMT-05:00/);
  await label('Additional time zone').selectOption('America/Los_Angeles');
  await expect(result('America/Los_Angeles')).toHaveText(/04:34:56\.789 GMT-08:00/);
  await button('Now').click();
  await expect(result('ISO 8601')).not.toHaveText('2024-02-29T12:34:56.789Z');
});

browserTest('date calculator handles leap days and calendar-month shifts', 'date', async () => {
  await label('Start date').fill('2024-02-28');
  await label('End date').fill('2024-03-01');
  await button('Calculate').click();
  await expect(result(/^Days$/)).toHaveText('2');
  await expect(result('Weekdays')).toHaveText('2');
  await label('Start date').fill('2024-03-01');
  await label('End date').fill('2024-03-04');
  await button('Calculate').click();
  await expect(result(/^Days$/)).toHaveText('3');
  await expect(result('Weekdays')).toHaveText('1');
  await radio('Shift a date').click();
  await label('Start date').fill('2024-01-31');
  await label('Unit').selectOption('months');
  await button('Calculate').click();
  await expect(result('Date')).toHaveText('2024-02-29');
});

browserTest('percentage modes calculate values and report zero denominators', 'percent', async () => {
  await label('Percentage (%)').fill('15');
  await label('Value').fill('200');
  await button('Calculate').click();
  await expect(result('Result')).toHaveText('30');
  await label('Mode').selectOption('ratio');
  await label('Part').fill('15');
  await label('Whole').fill('0');
  await button('Calculate').click();
  await expect(alert()).toContainText('Cannot divide by zero');
  await label('Whole').fill('30');
  await button('Calculate').click();
  await expect(result('Result')).toHaveText('50%');
});

browserTest('random generator respects inclusive bounds and uniqueness', 'random', async () => {
  await label('Minimum').fill('-2');
  await label('Maximum').fill('2');
  await label('Count').fill('5');
  await label('No duplicates').check();
  await button('Generate').click();
  await expect(label('Result')).not.toHaveValue('');
  assert.deepEqual((await label('Result').inputValue()).split('\n').sort(), ['-1', '-2', '0', '1', '2']);
  await label('Count').fill('6');
  await button('Generate').click();
  await expect(alert()).toContainText('out of range');
});

browserTest('UUID generates valid batches by version and deterministic name-based identifiers', 'uuid', async () => {
  await label('Count').fill('3');
  for (const version of [1, 4, 6, 7]) {
    await label('Version').selectOption(`v${version}`);
    await button('Generate').click();
    const pattern = new RegExp(`^[0-9a-f]{8}-[0-9a-f]{4}-${version}[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`, 'im');
    await expect(label('Result')).toHaveValue(pattern);
    const values = (await label('Result').inputValue()).split('\n');
    assert.equal(values.length, 3);
    assert.equal(new Set(values).size, 3);
    assert.ok(values.every((value) => pattern.test(value)));
  }
  await label('Version').selectOption('v5');
  await label('Name').fill('www.example.com');
  await label('Uppercase result').check();
  await button('Generate').click();
  await expect(label('Result')).toHaveValue('2ED6657D-E927-568B-95E1-2665A8AEA6A2');
  await label('Version').selectOption('v3');
  await button('Generate').click();
  await expect(label('Result')).toHaveValue('5DF41881-3AED-3515-88A7-2F4A814CF09E');
});

browserTest('color converter accepts names, preserves alpha and round trips HSV', 'color-converter', async () => {
  await label('Color value').fill('rebeccapurple');
  await expect(result('HEX')).toHaveText('#663399');
  await label('Color value').fill('rgba(255, 0, 0, 0.5)');
  await expect(result('HEX')).toHaveText('#FF000080');
  await label('Color value').fill(await result('HSV / HSVA').textContent());
  await expect(result('HEX')).toHaveText('#FF000080');
  await label('Color value').fill('invalid-color');
  await expect(alert()).toContainText('Check the input format');
});

browserTest('storage converts SI and IEC units and removes only the confirmed key', 'storage', async () => {
  await label('From').selectOption('GiB');
  await label('To').selectOption('MiB');
  await expect(label('Result')).toHaveValue('1024');
  await label('From').selectOption('B');
  await label('To').selectOption('bit');
  await expect(label('Result')).toHaveValue('8');

  await page.evaluate(() => {
    localStorage.setItem('local-test-remove', 'value 🔒');
    localStorage.setItem('local-test-keep', 'stays');
  });
  await button("View this site's local storage").click();
  await button('local-test-remove').click();
  await expect(label('Stored value')).toHaveValue('value 🔒');
  await button('Remove local-test-remove').click();
  const dialog = work.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('code')).toHaveText('local-test-remove');
  await button('Cancel').click();
  await expect(dialog).toBeHidden();
  assert.equal(await page.evaluate(() => localStorage.getItem('local-test-remove')), 'value 🔒');

  await button('Remove local-test-remove').click();
  await page.evaluate(() => localStorage.setItem('local-test-remove', 'changed'));
  await button('Remove').click();
  await expect(alert()).toContainText('This entry changed');
  assert.equal(await page.evaluate(() => localStorage.getItem('local-test-remove')), 'changed');

  await button('Remove local-test-remove').click();
  await button('Remove').click();
  await expect(work.getByText('Storage entry removed.')).toBeVisible();
  await expect(button('Remove local-test-remove')).toHaveCount(0);
  assert.deepEqual(await page.evaluate(() => [
    localStorage.getItem('local-test-remove'), localStorage.getItem('local-test-keep'),
  ]), [null, 'stays']);
});

browserTest('all localized password routes fit the dark mobile viewport', 'password', async () => {
  await page.setViewportSize({ width: 360, height: 840 });
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const lang of languages) {
    const response = await page.goto(`/${lang}/tools/password`);
    assert.equal(response.status(), 200);
    await expect(button(translate(lang)('regenerate'))).toBeVisible();
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await expect(work.locator('.xlocal-panel')).toHaveCSS('background-color', 'rgb(24, 28, 37)');
    assert.equal(await work.evaluate((element) => element.scrollWidth <= element.clientWidth), true, lang);
  }
  await page.goto('/en/tools/aes');
  await expect(button('Encrypt')).toBeVisible();
  const [input, output] = await work.locator('textarea').all();
  assert.ok((await output.boundingBox()).y > (await input.boundingBox()).y);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(work.locator('.xlocal-panel')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

browserTest('all 16 Chinese workspaces fit a 360px dark mobile viewport', 'password', async () => {
  await page.setViewportSize({ width: 360, height: 840 });
  await page.emulateMedia({ colorScheme: 'dark' });
  assert.equal(toolIds.size, 16);
  for (const id of toolIds) {
    const response = await page.goto(`/zh/tools/${id}`);
    assert.equal(response.status(), 200, id);
    await expect(work.locator('.xlocal-panel').first()).toHaveCSS('background-color', 'rgb(24, 28, 37)');
    assert.equal(await work.evaluate((element) => element.scrollWidth <= element.clientWidth), true, id);
  }
});
