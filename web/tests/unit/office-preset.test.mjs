import assert from "node:assert/strict";
import test from "node:test";
import { office } from "../../app/content/office.ts";
import { officePreset } from "../../app/tools/office/preset.ts";

test("office presets set only the keys each tool knows and ignore bad values", () => {
  assert.deepEqual(officePreset("pdf-image"), { reverse: false, imageFormat: "image/png" });
  assert.equal(officePreset("pdf-image", { imageFormat: "image/jpeg" }).imageFormat, "image/jpeg");
  assert.equal(officePreset("pdf-image", { imageFormat: "jpeg" }).imageFormat, "image/png");
  assert.equal(officePreset("image-pdf", { imageFormat: "image/jpeg" }).imageFormat, "image/png");
  assert.equal(officePreset("excel-csv", { reverse: true }).reverse, true);
  assert.equal(officePreset("excel-csv", { reverse: "true" }).reverse, false);
  assert.equal(officePreset("pdf-merge", { reverse: true }).reverse, false);
});

test("every office variant preset is one the tool reads", () => {
  for (const e of office.filter((row) => row.preset)) {
    const read = officePreset(e.tool, e.preset);
    const base = officePreset(e.tool);
    assert.notDeepEqual(read, base, `${e.tool}/${e.variant} preset changes nothing`);
  }
});
