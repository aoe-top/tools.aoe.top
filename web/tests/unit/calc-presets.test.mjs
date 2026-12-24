import assert from "node:assert/strict";
import test from "node:test";
import { calc } from "../../app/content/calc.ts";
import { choose, unitPreset } from "../../app/tools/local/presets.ts";

test("choose keeps only allowed strings", () => {
  assert.equal(choose("change", ["of", "change"]), "change");
  assert.equal(choose("CHANGE", ["of", "change"]), undefined);
  assert.equal(choose(1, ["of", "change"]), undefined);
  assert.equal(choose(undefined, ["of"]), undefined);
});

test("unit presets need a known category, two different units of it and a finite value", () => {
  assert.deepEqual(unitPreset({ category: "temperature", from: "°F", to: "°C", value: 68 }), {
    category: "temperature", pair: ["°F", "°C"], value: "68",
  });
  assert.deepEqual(unitPreset({ category: "volume", from: "gal (US)", to: "L" }), {
    category: "volume", pair: ["gal (US)", "L"], value: undefined,
  });
  assert.equal(unitPreset({ category: "storage", from: "GB", to: "MB" }), undefined);
  assert.equal(unitPreset(undefined), undefined);
  assert.equal(unitPreset({ category: "length", from: "°F", to: "°C" }).pair, undefined);
  assert.equal(unitPreset({ category: "length", from: "cm", to: "cm" }).pair, undefined);
  assert.equal(unitPreset({ category: "length", value: "12" }).value, undefined);
});

test("every calc manifest preset is fully understood by its tool", () => {
  const modes = { percent: ["of", "ratio", "change", "increase", "decrease"], date: ["dateDifference", "dateShift"] };
  for (const e of calc.filter((row) => row.preset)) {
    const p = e.preset;
    if (e.tool === "units") {
      const u = unitPreset(p);
      assert.ok(u?.pair, `${e.variant} unit pair`);
      assert.equal(u.value, p.value === undefined ? undefined : String(p.value), e.variant);
      assert.deepEqual(Object.keys(p).filter((k) => !["category", "from", "to", "value"].includes(k)), [], e.variant);
    } else {
      assert.ok(modes[e.tool].includes(p.mode), `${e.variant} mode`);
      if (e.tool === "date") assert.ok(["days", "weeks", "months", "years"].includes(p.period ?? "days"), e.variant);
      assert.deepEqual(Object.keys(p).filter((k) => !["mode", "period"].includes(k)), [], e.variant);
    }
  }
});
