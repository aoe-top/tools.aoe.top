import assert from "node:assert/strict";
import test from "node:test";
import { convertUnit, displayNumber, unitGroups } from "../../app/tools/local/core.ts";
import { loadArticle } from "../../app/content/load.ts";

// The tables on the English unit pages must match what the converter computes.
const section = (a, id) => a.sections.find((s) => s.id === id);

test("Fahrenheit to Celsius chart matches the converter, rounded to two decimals", async () => {
  const a = await loadArticle("en", "units", "fahrenheit-to-celsius");
  const rows = section(a, "chart").table.rows;
  assert.ok(rows.length >= 8);
  for (const [f, c] of rows) {
    const exact = convertUnit("temperature", "°F", "°C", Number(f));
    assert.equal(c, String(Number(exact.toFixed(2))), `${f} °F`);
  }
});

test("gallon table and factor table quote the converter's exact values", async () => {
  const gallons = await loadArticle("en", "units", "gallons-to-liters");
  for (const [n, us, uk] of section(gallons, "us-vs-uk").table.rows) {
    assert.equal(us, displayNumber(convertUnit("volume", "gal (US)", "L", Number(n))), `${n} US gal`);
    assert.equal(uk, displayNumber(convertUnit("volume", "gal (UK)", "L", Number(n))), `${n} UK gal`);
  }
  // British spelling appears once, naturally, and the URL keeps "liters".
  assert.equal(JSON.stringify(gallons).match(/litres/g)?.length, 1);

  const units = await loadArticle("en", "units");
  const factor = { cm: 0.01, m: 1, kg: 1, L: 1, Pa: 1, J: 1 };
  for (const [unit, value] of section(units, "factors").table.rows) {
    const [, name] = unit.split(/^1 /);
    const [amount, target] = value.split(" = ").at(-1).split(" ");
    const group = Object.keys(unitGroups).find((g) => Object.hasOwn(unitGroups[g], name));
    assert.ok(group && Object.hasOwn(factor, target), unit);
    assert.equal(displayNumber(unitGroups[group][name] / factor[target]), amount, unit);
  }
});
