import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import test from 'node:test';
import { calculate } from '../app/tools/local/calculator.ts';
import {
  calendarDate, convertUnit, dateTime, parseBase, passwordAlphabets, passwordEntropy,
  passwords, percentage, randomIntegers, shiftDate, timestampDate, workdaysBetween,
} from '../app/tools/local/core.ts';
import { aesText, base64ConvertText, base64Text, decodeBase64File, digest, encodeBase64File, MAX_BASE64_FILE, signHmac, urlText, verifyHmac } from '../app/tools/local/crypto.ts';
import { languages, locale, translate } from '../app/tools/local/i18n.ts';

test('passwords are cryptographically generated with the selected groups and exclusions', () => {
  const groups = Object.values(passwordAlphabets);
  const values = passwords(16, 30, groups, true);
  assert.equal(new Set(values).size, 30);
  for (const value of values) {
    assert.match(value, /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^A-Za-z0-9]).{16}$/);
    assert.doesNotMatch(value, /[0O1Il|]/);
  }
  assert.ok(passwordEntropy(16, groups, true) > 80);
  assert.throws(() => passwords(16, 1, [], false), { code: 'options' });
});

test('AES-GCM round trips UTF-8, randomizes ciphertexts and authenticates the passphrase and payload', async () => {
  const value = '加密 🔐\n\ufeff';
  const passphrase = 'test passphrase';
  const first = await aesText(value, passphrase, false);
  const second = await aesText(value, passphrase, false);
  assert.match(first, /^aesgcm-v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
  assert.notEqual(first, second);
  assert.equal(await aesText(first, passphrase, true), value);
  await assert.rejects(aesText(first, 'wrong passphrase', true), { code: 'decryptError' });
  const lastDot = first.lastIndexOf('.');
  const changed = first.slice(0, lastDot + 1) + (first[lastDot + 1] === 'a' ? 'b' : 'a') + first.slice(lastDot + 2);
  await assert.rejects(aesText(changed, passphrase, true), { code: 'decryptError' });
});

test('text SHA and streamed Blob hashes match independent known digests', async () => {
  const content = 'Hello, 世界!';
  assert.equal(await digest(content, 'SHA-256', 'base64url'), createHash('sha256').update(content).digest('base64url'));
  const file = new Blob([Uint8Array.from({ length: 145_000 }, (_, i) => i % 231), content]);
  for (const [tool, node] of [['MD5', 'md5'], ['SHA3-256', 'sha3-256'], ['SHA-512', 'sha512']]) {
    assert.equal(await digest(file, tool, 'hex'), createHash(node).update(Buffer.from(await file.arrayBuffer())).digest('hex'));
  }
});

test('HMAC generates and verifies signatures in every output format', async () => {
  for (const format of ['hex', 'base64', 'base64url']) {
    const signature = createHmac('sha384', 'key').update('内容').digest(format);
    assert.equal(await signHmac('内容', 'key', 'SHA-384', format), signature);
    assert.equal(await verifyHmac('内容', 'key', 'SHA-384', format, signature), true);
    assert.equal(await verifyHmac('改变', 'key', 'SHA-384', format, signature), false);
  }
  await assert.rejects(verifyHmac('text', 'key', 'SHA-256', 'hex', 'zzz'), { code: 'invalid' });
});

test('Base64 and URL codecs preserve Unicode and validate malformed input', () => {
  const value = '\ufeff🌈 + 中文 /?';
  for (const urlSafe of [false, true]) {
    const encoded = base64Text(value, false, urlSafe);
    assert.equal(encoded, Buffer.from(value).toString(urlSafe ? 'base64url' : 'base64'));
    assert.equal(base64Text(encoded, true, urlSafe), value);
  }
  assert.throws(() => base64Text('AB==', true, false), { code: 'invalid' });
  assert.throws(() => base64Text('/w==', true, false), { code: 'invalid' });
  for (const mode of ['component', 'fullUrl', 'formValue']) {
    assert.equal(urlText(urlText(value, false, mode), true, mode), value);
  }
  assert.equal(urlText('q=a+b c', false, 'formValue'), 'q%3Da%2Bb+c');
  assert.throws(() => urlText('%E4%ZZ', true, 'component'), { code: 'invalid' });
});

test('Base64 file and Data URL conversion preserve binary bytes, media type and text', async () => {
  const bytes = Uint8Array.from([0, 255, 231, 13, 10, 128]);
  const file = new Blob([bytes], { type: 'image/png' });
  const dataUrl = `data:image/png;base64,${Buffer.from(bytes).toString('base64')}`;
  assert.equal(await encodeBase64File(file, 'dataUrl'), dataUrl);
  const result = decodeBase64File(dataUrl, 'dataUrl');
  assert.equal(result.type, 'image/png');
  assert.deepEqual(new Uint8Array(await result.arrayBuffer()), bytes);
  const encoded = await encodeBase64File(file, 'base64url');
  assert.equal(encoded, Buffer.from(bytes).toString('base64url'));
  assert.deepEqual(new Uint8Array(await decodeBase64File(encoded, 'base64url').arrayBuffer()), bytes);
  assert.equal(base64ConvertText('data:text/plain;base64,%36Kmm6Kmm', true, 'dataUrl'), '試試');
  assert.equal(base64ConvertText(base64ConvertText('文本 🚀', false, 'dataUrl'), true, 'dataUrl'), '文本 🚀');
  assert.throws(() => decodeBase64File('data:text/plain,hello', 'dataUrl'), { code: 'invalid' });
  await assert.rejects(encodeBase64File(new Blob([new Uint8Array(MAX_BASE64_FILE + 1)]), 'base64'), { code: 'tooLong' });
});

test('calculator handles precedence, Unicode operators and allowlisted numeric expressions', async () => {
  assert.equal(await calculate('128 × 7.5 + sqrt(16) ÷ 2'), 962);
  assert.equal(await calculate('sin(π/2) + 2^3'), 9);
  assert.equal(await calculate('ln(e) + 5!'), 121);
  await assert.rejects(calculate('1/0'), { code: 'range' });
  await assert.rejects(calculate('a = 4'), { code: 'invalid' });
  await assert.rejects(calculate('2'.repeat(513)), { code: 'tooLong' });
});

test('standard units, absolute zero and decimal/binary storage conversions', () => {
  assert.equal(convertUnit('length', 'km', 'm', 2.5), 2500);
  assert.equal(convertUnit('temperature', '°C', '°F', 100), 212);
  assert.equal(convertUnit('temperature', '°F', 'K', -459.67), 0);
  assert.throws(() => convertUnit('temperature', 'K', '°C', -1), { code: 'range' });
  assert.equal(convertUnit('storage', 'B', 'bit', 1), 8);
  assert.equal(convertUnit('storage', 'GB', 'B', 1), 1_000_000_000);
  assert.equal(convertUnit('storage', 'GiB', 'MiB', 1), 1024);
});

test('base conversion uses exact integers and checks the source radix', () => {
  assert.equal(parseBase('-0x20_0000_0000_0001', 16), -9007199254740993n);
  assert.equal(parseBase('ZZ', 36), 1295n);
  assert.throws(() => parseBase('10102', 2), { code: 'invalid' });
  assert.throws(() => parseBase('1__1', 2), { code: 'invalid' });
});

test('date and timestamp operations preserve leap days, end-of-month and milliseconds', () => {
  assert.equal(shiftDate('2024-01-31', 1, 'months'), '2024-02-29');
  assert.equal(shiftDate('2024-02-29', 1, 'years'), '2025-02-28');
  assert.equal(shiftDate('2024-03-31', -1, 'months'), '2024-02-29');
  assert.throws(() => calendarDate('2023-02-29'), { code: 'invalid' });
  assert.equal(timestampDate('1.001', 's').getTime(), 1001);
  assert.equal(timestampDate('-1.001e0', 's').getTime(), -1001);
  assert.equal(timestampDate('1700000000000', 'auto').toISOString(), '2023-11-14T22:13:20.000Z');
  assert.equal(dateTime('2024-02-29T12:34:56.789', 'utc').toISOString(), '2024-02-29T12:34:56.789Z');
});

test('working days exclude the start and include the end in either direction', () => {
  const between = (start, end) => workdaysBetween(calendarDate(start), calendarDate(end));
  assert.equal(between('2024-03-01', '2024-03-04'), 1);
  assert.equal(between('2024-02-29', '2024-03-02'), 1);
  assert.equal(between('2024-03-02', '2024-02-29'), -2);
  assert.equal(between('2024-03-02', '2024-03-03'), 0);
  assert.equal(between('2024-03-04', '2024-03-04'), 0);
  assert.equal(between('2024-03-04', '2024-03-18'), 10);
});

test('percent modes and numeric range sampling handle zero, negative values and uniqueness', () => {
  assert.equal(percentage('of', 15, 200), 30);
  assert.equal(percentage('ratio', 1, 5), 20);
  assert.equal(percentage('change', 200, 250), 25);
  assert.equal(percentage('increase', 100, 50), 150);
  assert.equal(percentage('decrease', 100, 75), 25);
  assert.throws(() => percentage('ratio', 1, 0), { code: 'zero' });
  assert.deepEqual(randomIntegers(-2, 2, 5, true).sort(), ['-1', '-2', '0', '1', '2']);
  assert.deepEqual(randomIntegers(89, 89, 3, false), ['89', '89', '89']);
  assert.throws(() => randomIntegers(1, 4, 5, true), { code: 'range' });
});

test('all ten workspace languages localize key labels and document locale codes', () => {
  assert.equal(languages.length, 10);
  assert.equal(new Set(languages.map((lang) => translate(lang)('confirmRemoval'))).size, 10);
  assert.equal(new Set(languages.map((lang) => translate(lang)('regenerate'))).size, 10);
  assert.equal(locale('jp'), 'ja');
  assert.equal(translate('ja-JP')('copy'), translate('jp')('copy'));
  assert.equal(translate('unknown')('copy'), 'Copy');
});
