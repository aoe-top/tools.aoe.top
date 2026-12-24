import assert from "node:assert/strict";
import test from "node:test";
import { extension, transformPreset, usage } from "../../app/tools/media/presets.ts";
import { clean } from "../../app/track.ts";

test("presets set only known keys with valid values", () => {
  assert.deepEqual(transformPreset("image-converter", { format: "image/jpeg" }), { format: "image/jpeg" });
  assert.deepEqual(transformPreset("image-converter", { format: "image/png" }), { format: "image/png" });
  assert.deepEqual(transformPreset("image-resize", { format: "image/webp" }), { format: "image/webp" });
  assert.deepEqual(transformPreset("image-compressor", { sizeMode: "target", targetValue: "100", targetUnit: "KB" }),
    { sizeMode: "target", targetValue: "100", targetUnit: "KB" });
  assert.deepEqual(transformPreset("image-compressor", { sizeMode: "target", targetValue: 1, targetUnit: "MB" }),
    { sizeMode: "target", targetValue: "1", targetUnit: "MB" });
  assert.deepEqual(transformPreset("image-compressor", { sizeMode: "quality" }), { sizeMode: "quality" });
  // Nothing to read: no preset, other tools, unknown keys.
  for (const [id, preset] of [["image-compressor", undefined], ["image-crop", { format: "image/png" }],
    ["qr-generator", { format: "image/png" }], ["image-converter", { quality: 10, mode: "target", foo: "bar" }]]) {
    assert.deepEqual(transformPreset(id, preset), {}, `${id} ${JSON.stringify(preset)}`);
  }
});

test("invalid preset values are ignored, never half-applied", () => {
  for (const format of ["jpeg", "image/gif", "original", "IMAGE/PNG", 1, true, ""]) {
    assert.deepEqual(transformPreset("image-converter", { format }), {}, String(format));
  }
  for (const targetValue of ["0", "-5", "abc", "", "1,5", 0, true]) {
    assert.deepEqual(transformPreset("image-compressor", { targetValue, targetUnit: "KB" }), {}, String(targetValue));
  }
  assert.deepEqual(transformPreset("image-compressor", { targetUnit: "MB" }), { targetUnit: "MB" });
  assert.deepEqual(transformPreset("image-compressor", { targetValue: "50", targetUnit: "GB" }), { targetValue: "50" });
  assert.deepEqual(transformPreset("image-compressor", { sizeMode: "size" }), {});
  // Size settings belong to the compressor only.
  assert.deepEqual(transformPreset("image-converter", { sizeMode: "target", targetValue: "100", targetUnit: "KB" }), {});
  // Target mode cannot start on PNG, which is lossless.
  assert.deepEqual(transformPreset("image-compressor", { format: "image/png", sizeMode: "target" }), { format: "image/png" });
});

test("usage events carry coarse fields only and survive track's clean()", () => {
  const files = [{ size: 300_000, type: "image/png" }, { size: 500_000, type: "image/png" }];
  const props = usage("image-converter", files, "image/jpeg");
  assert.deepEqual(props, { tool: "image-converter", count: 2, size: "100KB-1MB", format: "jpg", from: "png" });
  assert.deepEqual(clean(props), props, "no field is dropped");
  // Mixed inputs have no single source format; "original" keeps the input format.
  assert.deepEqual(usage("image-resize", [{ size: 10, type: "image/png" }, { size: 10, type: "image/webp" }], "original"),
    { tool: "image-resize", count: 2, size: "<100KB" });
  assert.deepEqual(usage("image-resize", [{ size: 2_000_000, type: "image/webp" }], "original"),
    { tool: "image-resize", count: 1, size: "1-10MB", format: "webp", from: "webp" });
  assert.deepEqual(usage("image-compressor", [], "image/webp"), { tool: "image-compressor", count: 0, size: "<100KB", format: "webp" });
  for (const props of [usage("image-compressor", files, "image/webp"), usage("image-resize", files, "original")]) {
    assert.deepEqual(Object.keys(props).filter((key) => !["tool", "count", "size", "format", "from"].includes(key)), []);
    assert.deepEqual(clean(props), props);
  }
  assert.equal(extension("image/jpeg"), "jpg");
  assert.equal(extension("application/zip"), undefined);
  assert.equal(extension("toString"), undefined);
});
