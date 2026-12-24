import assert from "node:assert/strict";
import test from "node:test";
import { loadArticle } from "../../app/content/load.ts";
import { related, relatedTo } from "../../app/related.ts";
import { ids } from "../../app/registry.ts";
import { convertUnit, displayNumber, percentage, unitGroups } from "../../app/tools/local/core.ts";

// Locks the numbers the English pages quote after the third content round. If a value here changes,
// the page text that quotes it must change too.
const show = (v) => displayNumber(v);

test("1 psi is the full double of 0.45359237 kg × 9.80665 m/s² ÷ (0.0254 m)²", () => {
  // The factor used to be cut to 6894.757293168, so 15 digits showed 6894.757293168 Pa.
  assert.equal(unitGroups.pressure.psi, (0.45359237 * 9.80665) / 0.0254 ** 2);
  assert.equal(convertUnit("pressure", "psi", "Pa", 1), 6894.757293168361);
  assert.equal(show(convertUnit("pressure", "psi", "Pa", 1)), "6894.75729316836");
  // Exact value is 8896443230521 / 1290320000 = 6894.757293168361336...; the stored double is within one ulp.
  assert.ok(Math.abs(unitGroups.pressure.psi - 8896443230521 / 1290320000) <= Number.EPSILON * 8192);
});

test("every 'value unit → value unit' example on the unit pages matches the converter", async () => {
  const groupOf = (a, b) => Object.keys(unitGroups).find((g) => Object.hasOwn(unitGroups[g], a) && Object.hasOwn(unitGroups[g], b));
  let checked = 0;
  for (const variant of [undefined, "gallons-to-liters", "fahrenheit-to-celsius"]) {
    const a = await loadArticle("en", "units", variant);
    for (const line of a.examples) {
      const m = /^(-?[\d.]+) (.+?) → (-?[\d.]+) (.+?)(?:,.*)?$/.exec(line);
      const group = m && groupOf(m[2], m[4]);
      if (!group) continue;
      assert.equal(show(convertUnit(group, m[2], m[4], Number(m[1]))), m[3], `${variant ?? "units"}: ${line}`);
      checked++;
    }
  }
  assert.ok(checked >= 18, `${checked} examples checked`);
});

test("rounded figures in unit page sentences round the converter's result correctly", () => {
  const about = (value, text) => {
    const decimals = (text.split(".")[1] ?? "").length;
    assert.equal(value.toFixed(decimals), text, `${value} ≈ ${text}`);
  };
  about(convertUnit("length", "cm", "in", 170), "66.93");
  about(convertUnit("length", "cm", "ft", 170), "5.58");
  about(convertUnit("length", "cm", "in", 1), "0.3937");
  about(convertUnit("mass", "kg", "lb", 23), "50.71");
  about(convertUnit("mass", "kg", "lb", 1), "2.2046");
  about(convertUnit("mass", "kg", "lb", 70), "154.32");
  about(convertUnit("mass", "kg", "oz", 1), "35.27");
  about(convertUnit("mass", "kg", "st", 70), "11.02");
  about(convertUnit("volume", "mL", "cup (US)", 250), "1.06");
  assert.equal(show(convertUnit("temperature", "°C", "°F", 200)), "392");
  about(convertUnit("volume", "gal (US)", "L", 13), "49.2");
  about(convertUnit("volume", "gal (US)", "L", 20), "75.7");
  about(convertUnit("volume", "gal (US)", "L", 5), "18.9");
  about(convertUnit("volume", "gal (UK)", "L", 5), "22.7");
  about(convertUnit("volume", "L", "gal (US)", 50), "13.2");
  about(convertUnit("volume", "L", "gal (US)", 1), "0.264");
  about(convertUnit("volume", "L", "gal (UK)", 1), "0.220");
  about(convertUnit("temperature", "°F", "°C", 100), "37.8");
  about(convertUnit("temperature", "°F", "°C", 350), "176.7");
  about(convertUnit("temperature", "°F", "°C", 18), "-7.8");
  about(percentage("change", 3, 4), "33.3");
});

test("the percentage parent page uses its own example numbers, not the long-tail pages' ones", () => {
  assert.equal(show(percentage("decrease", 80, 15)), "68");
  assert.equal(show(percentage("change", 1200, 1260)), "5");
  assert.equal(show(percentage("change", -80, -60)), "25");
});

test("removing weak related links leaves no extra tool without a related link pointing to it", () => {
  const incoming = new Map(ids.map((id) => [id, 0]));
  for (const id of ids) for (const k of relatedTo(id)) incoming.set(k, incoming.get(k) + 1);
  const unlinked = ids.filter((id) => incoming.get(id) === 0);
  // These six already had no incoming related link at bd27051; nothing may join them.
  assert.deepEqual(unlinked, ["regex", "unicode", "docx", "color-picker", "random", "uuid"]);
  // markdown is reached only from docx, so that row keeps it.
  assert.ok(related.docx.includes("markdown"));
});
