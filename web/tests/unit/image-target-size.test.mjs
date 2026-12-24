import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fitToTarget, targetBytes, targetLimits, targetPresets, targetUnits } from "../../app/tools/media/target-size.ts";

const photo = { width: 400, height: 300 };

// A fake encoder: records every output it hands out, so tests can prove the result is one of them.
function encoder(bytesFor) {
  const outputs = new Set();
  const calls = [];
  const encode = async (quality, size) => {
    calls.push({ quality, ...size });
    const output = { size: bytesFor(quality, size), quality, width: size.width, height: size.height };
    outputs.add(output);
    return output;
  };
  return { encode, outputs, calls };
}
// Grows with pixels and quality, plus a fixed header like a real JPEG.
const linear = (quality, { width, height }) => 600 + Math.round(width * height * (0.04 + quality / 60));

function assertHonest(result, fake, target) {
  if (result.reached) {
    assert.ok(fake.outputs.has(result.output), "the delivered output came from the encoder");
    assert.equal(result.bytes, result.output.size);
    assert.ok(result.output.size <= target, `${result.output.size} > ${target}`);
    assert.equal(result.quality, result.output.quality);
    assert.deepEqual(result.size, { width: result.output.width, height: result.output.height });
  } else {
    assert.equal("output" in result, false, "a miss offers no file");
    assert.ok(result.bytes > target);
  }
}

test("units are decimal: 1 KB = 1,000 bytes and 1 MB = 1,000,000 bytes", () => {
  assert.deepEqual(targetUnits, { KB: 1000, MB: 1_000_000 });
  assert.equal(targetBytes("100", "KB"), 100_000);
  assert.equal(targetBytes(100, "KB"), 100_000);
  assert.equal(targetBytes(" 50 ", "KB"), 50_000);
  assert.equal(targetBytes("1", "MB"), 1_000_000);
  assert.equal(targetBytes("0.1", "MB"), 100_000);
  assert.equal(targetBytes("1.5", "MB"), 1_500_000);
  // 4.35 * 1000 is 4349.999… in floating point; the limit must still be 4,350.
  assert.equal(targetBytes("4.35", "KB"), 4350);
  assert.equal(targetBytes("0.29", "KB"), 290);
  // Partial bytes are cut off, so the limit is never raised, even a hair below a whole byte.
  assert.equal(targetBytes("0.0015", "KB"), 1);
  assert.equal(targetBytes("99.9999", "KB"), 99_999);
  assert.equal(targetBytes("158.1339996", "KB"), 158_133);
  assert.equal(targetBytes("49.9999996", "KB"), 49_999);
  assert.equal(targetBytes("0.9999996", "KB"), 999);
  assert.equal(targetBytes("0.0009999996", "MB"), 999);
  assert.equal(targetBytes("2.1836619996", "MB"), 2_183_661);
  assert.equal(targetBytes(0.1, "MB"), 100_000);
  assert.equal(targetBytes(1e-3, "KB"), 1);
  // Forms a number input can hold.
  assert.equal(targetBytes("1e3", "KB"), 1_000_000);
  assert.equal(targetBytes("1E-3", "KB"), 1);
  assert.equal(targetBytes("2.5e+2", "KB"), 250_000);
  assert.equal(targetBytes("00050", "KB"), 50_000);
  assert.equal(targetBytes("50.", "KB"), 50_000);
  assert.equal(targetBytes(".5", "KB"), 500);
  assert.equal(targetBytes("9007199254.740991", "MB"), Number.MAX_SAFE_INTEGER);
  // Decimal limits never exceed the same number in 1,024-byte units.
  for (const [amount, unit] of targetPresets) {
    const bytes = targetBytes(amount, unit);
    assert.ok(bytes <= amount * (unit === "KB" ? 1024 : 1024 ** 2));
  }
  assert.deepEqual(targetPresets.map(([amount, unit]) => targetBytes(amount, unit)), [50_000, 100_000, 200_000, 500_000, 1_000_000]);
});

test("empty, zero, negative, NaN and sub-byte targets are rejected", async () => {
  for (const value of ["", " ", "0", 0, -0, "-5", -1, NaN, "NaN", "abc", "100kb", null, undefined, Infinity, "Infinity", "-Infinity",
    "0.0004", 1e300, "1e400", "1e999999999", "1e-999999999", ".", "e3", "1e", "1,5", "1 000", "1_000", "0x10", "+5",
    "--1", "1.2.3"]) {
    assert.throws(() => targetBytes(value, "KB"), RangeError, `value ${String(value)}`);
  }
  assert.throws(() => targetBytes("9007199254.740992", "MB"), RangeError);
  assert.throws(() => targetBytes("100", "kb"), RangeError);
  assert.throws(() => targetBytes("100", "toString"), RangeError);
  const fake = encoder(linear);
  for (const target of [0, -1, NaN, 1.5, Infinity, undefined, null, "100"]) {
    await assert.rejects(fitToTarget({ encode: fake.encode, target, size: photo }), RangeError, `target ${String(target)}`);
  }
  assert.equal(fake.calls.length, 0);
});

test("the highest quality is used when it already fits", async () => {
  const fake = encoder(linear);
  const result = await fitToTarget({ encode: fake.encode, target: 1_000_000, size: photo });
  assertHonest(result, fake, 1_000_000);
  assert.equal(result.reached, true);
  assert.equal(result.quality, targetLimits.maxQuality);
  assert.equal(result.resized, false);
  assert.equal(result.alreadyUnder, false);
  assert.equal(fake.calls.length, 1);
});

test("binary search finds the highest quality within the target, matching brute force", async () => {
  for (const target of [25_400, 30_000, 49_300, 49_299, 49_301, 120_000, 205_399, 245_000]) {
    const fake = encoder(linear);
    const result = await fitToTarget({ encode: fake.encode, target, size: photo });
    assertHonest(result, fake, target);
    let best = -1;
    for (let quality = targetLimits.minQuality; quality <= targetLimits.maxQuality; quality++) {
      if (linear(quality, photo) <= target) best = quality;
    }
    assert.ok(best >= targetLimits.minQuality, `test target ${target} needs a full-size fit`);
    assert.equal(result.quality, best, `target ${target}`);
    assert.equal(result.resized, false);
    assert.ok(fake.calls.length <= 9, `${fake.calls.length} encodes`);
  }
});

test("a target equal to an encoded size counts as reached (at most, not under)", async () => {
  const target = linear(55, photo);
  const fake = encoder(linear);
  const result = await fitToTarget({ encode: fake.encode, target, size: photo });
  assertHonest(result, fake, target);
  assert.equal(result.bytes, target);
  assert.equal(result.quality, 55);
});

test("when the lowest quality is still too large the image is scaled down, keeping its shape", async () => {
  const target = 4_000;
  const fake = encoder(linear);
  const result = await fitToTarget({ encode: fake.encode, target, size: photo });
  assertHonest(result, fake, target);
  assert.equal(result.reached, true);
  assert.equal(result.resized, true);
  assert.ok(result.size.width < photo.width && result.size.height < photo.height);
  assert.ok(Math.abs(result.size.width / result.size.height - 4 / 3) < 0.05);
  assert.ok(Math.min(result.size.width, result.size.height) >= targetLimits.minSide);
  // The lowest quality at full size really was over the target.
  assert.ok(linear(targetLimits.minQuality, photo) > target);
  assert.ok(result.quality >= targetLimits.minQuality);
});

test("an unreachable target reports a miss with the smallest attempt and stops at the limits", async () => {
  const fake = encoder(linear);
  const result = await fitToTarget({ encode: fake.encode, target: 500, size: photo });
  assertHonest(result, fake, 500);
  assert.equal(result.reached, false);
  assert.equal(result.quality, targetLimits.minQuality);
  assert.equal(Math.min(result.size.width, result.size.height), targetLimits.minSide);
  assert.equal(result.bytes, Math.min(...[...fake.outputs].map((output) => output.size)));
  assert.ok(fake.calls.length <= 2 + targetLimits.maxSteps, `${fake.calls.length} encodes`);
  for (const call of fake.calls) assert.ok(Math.min(call.width, call.height) >= targetLimits.minSide);

  const steps = encoder(linear);
  const capped = await fitToTarget({ encode: steps.encode, target: 500, size: { width: 8000, height: 6000 },
    limits: { maxSteps: 2 } });
  assert.equal(capped.reached, false);
  assert.equal(new Set(steps.calls.map((call) => call.width)).size, 3, "full size plus two scaled sizes");
});

test("sources already at or below minSide are never scaled", async () => {
  for (const size of [{ width: 1, height: 1 }, { width: 32, height: 900 }, { width: 10_000, height: 10 }]) {
    const fake = encoder(linear);
    const result = await fitToTarget({ encode: fake.encode, target: 1, size });
    assert.equal(result.reached, false);
    assert.equal(result.resized, false);
    for (const call of fake.calls) assert.deepEqual([call.width, call.height], [size.width, size.height]);
  }
});

test("encoders whose size does not fall steadily with quality never yield an over-target success", async () => {
  // Jagged, with higher qualities sometimes smaller, and a spike at the midpoint the search probes first.
  const jagged = (quality, { width, height }) => {
    const base = linear(quality, { width, height });
    const wobble = [0.7, 1.3, 0.9, 1.6, 1, 0.5, 1.2][quality % 7];
    return Math.round(base * wobble) + (quality === 55 ? 200_000 : 0);
  };
  // Deterministic noise in place of a real codec.
  let seed = 7;
  const noisy = (quality, size) => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return Math.round(linear(quality, size) * (0.5 + seed / 2 ** 31));
  };
  // Grows as quality falls: the lowest quality is the largest.
  const inverted = (quality, size) => linear(100 - quality, size);
  for (const bytesFor of [jagged, noisy, inverted]) {
    for (const target of [700, 3_000, 9_000, 30_000, 60_000, 150_000, 400_000]) {
      const fake = encoder(bytesFor);
      const result = await fitToTarget({ encode: fake.encode, target, size: photo });
      assertHonest(result, fake, target);
    }
  }
});

test("an encoder that returns a different size on every call still cannot slip past the target", async () => {
  let call = 0;
  const flaky = encoder((quality, size) => (call++ % 2 ? 1 : 10) * linear(quality, size));
  for (const target of [5_000, 50_000, 200_000]) {
    const result = await fitToTarget({ encode: flaky.encode, target, size: photo });
    assertHonest(result, flaky, target);
  }
});

test("a source already within the target stays full size and no larger than the original", async () => {
  const fake = encoder(linear);
  const sourceBytes = 60_000;
  const result = await fitToTarget({ encode: fake.encode, target: 100_000, size: photo, sourceBytes });
  assertHonest(result, fake, 100_000);
  assert.equal(result.alreadyUnder, true);
  assert.equal(result.resized, false);
  assert.ok(result.bytes <= sourceBytes);
  assert.ok(linear(result.quality + 1, photo) > sourceBytes);

  // A format that cannot match the original's size falls back to the plain target search.
  const bloated = encoder(linear);
  const fallback = await fitToTarget({ encode: bloated.encode, target: 100_000, size: photo, sourceBytes: 5_000 });
  assertHonest(fallback, bloated, 100_000);
  assert.equal(fallback.alreadyUnder, true);
  assert.ok(fallback.bytes > 5_000);
  assert.equal(fallback.resized, false);

  // Equal to the target counts as already within it.
  const equal = await fitToTarget({ encode: encoder(linear).encode, target: 60_000, size: photo, sourceBytes: 60_000 });
  assert.equal(equal.alreadyUnder, true);
  assert.ok(equal.bytes <= 60_000);
});

test("equal minimum and maximum quality, custom limits and invalid limits", async () => {
  const fixed = encoder(linear);
  const result = await fitToTarget({ encode: fixed.encode, target: 30_000, size: photo, limits: { minQuality: 40, maxQuality: 40 } });
  assertHonest(result, fixed, 30_000);
  assert.ok(fixed.calls.every((call) => call.quality === 40));

  for (const limits of [{ minQuality: 50, maxQuality: 40 }, { minQuality: -1 }, { maxQuality: 101 }, { minQuality: 1.5 },
    { minSide: 0 }, { maxSteps: -1 }, { maxSteps: 1.5 }, { minSide: NaN }]) {
    await assert.rejects(fitToTarget({ encode: fixed.encode, target: 30_000, size: photo, limits }), RangeError, JSON.stringify(limits));
  }
  for (const size of [{ width: 0, height: 10 }, { width: 10.5, height: 10 }, { width: NaN, height: 1 }]) {
    await assert.rejects(fitToTarget({ encode: fixed.encode, target: 30_000, size }), RangeError);
  }
});

test("encoder failures, missing sizes and cancellation stop the search", async () => {
  await assert.rejects(fitToTarget({ encode: async () => { throw new Error("encode"); }, target: 1000, size: photo }), /encode/);
  for (const size of [undefined, NaN, -1, 1.5]) {
    await assert.rejects(fitToTarget({ encode: async () => ({ size }), target: 1000, size: photo }), TypeError);
  }
  await assert.rejects(fitToTarget({ encode: async () => null, target: 1000, size: photo }), TypeError);

  const controller = new AbortController();
  const fake = encoder((quality, size) => {
    if (fake.calls.length === 2) controller.abort(new Error("stopped"));
    return linear(quality, size);
  });
  await assert.rejects(fitToTarget({ encode: fake.encode, target: 9_000, size: photo, signal: controller.signal }), /stopped/);
  assert.equal(fake.calls.length, 2);
  await assert.rejects(fitToTarget({ encode: fake.encode, target: 9_000, size: photo, signal: controller.signal }), /stopped/);
  assert.equal(fake.calls.length, 2, "an aborted signal encodes nothing");
});

test("target-size messages exist in all 10 languages with the same placeholders", async () => {
  const source = await readFile(new URL("../../app/tools/media/image-messages.ts", import.meta.url), "utf8");
  const keys = ["sizeMode", "byQuality", "byTarget", "targetSize", "unit", "targetPresets", "targetBytes", "targetHelp",
    "targetInvalid", "targetPng", "targetResult", "targetKept", "targetResized", "targetMissed", "targetAlready", "targetLarger",
    "bytes"];
  for (const key of keys) {
    const line = source.split("\n").find((row) => row.startsWith(`  ${key}: [`));
    assert.ok(line, key);
    const row = JSON.parse(line.slice(line.indexOf("[")).replace(/,$/, ""));
    assert.equal(row.length, 10, key);
    assert.equal(new Set(row).size > 1 || key === "unit", true, `${key} looks untranslated`);
    const placeholders = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join();
    for (const text of row) {
      assert.ok(text.trim() === text && text.length, key);
      assert.equal(placeholders(text), placeholders(row[0]), `${key}: ${text}`);
    }
  }
});
