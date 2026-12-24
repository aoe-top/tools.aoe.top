import assert from "node:assert/strict";
import test from "node:test";
import {
  calendarDate,
  convertUnit,
  DAY,
  displayNumber,
  percentage,
  shiftDate,
  unitGroups,
  workdaysBetween,
} from "../../app/tools/local/core.ts";

// Locks the formulas and results quoted on the English calculator pages (content/pages/en/).
// If a value here changes, the page text that quotes it must change too.
const show = (v) => displayNumber(v);
const unit = (group, from, to, value) => show(convertUnit(group, from, to, value));
function diff(a, b) {
  const start = calendarDate(a);
  const end = calendarDate(b);
  const days = (end.getTime() - start.getTime()) / DAY;
  return { days, weeks: show(days / 7), workdays: workdaysBetween(start, end) };
}

test("percent modes: X% of Y, part of whole, change, increase, decrease", () => {
  assert.equal(show(percentage("of", 15, 80)), "12");
  assert.equal(show(percentage("ratio", 45, 60)), "75");
  assert.equal(show(percentage("increase", 80, 25)), "100");
  assert.equal(show(percentage("decrease", 80, 25)), "60");
  assert.throws(() => percentage("ratio", 5, 0), { code: "zero" });
});

test("percentage change divides by the absolute old value and refuses an old value of 0", () => {
  assert.equal(show(percentage("change", 80, 100)), "25");
  assert.equal(show(percentage("change", 100, 80)), "-20");
  assert.equal(show(percentage("change", 50000, 53500)), "7");
  assert.equal(show(percentage("change", 3, 4)), "33.3333333333333");
  assert.equal(show(percentage("change", -50, -25)), "50");
  assert.equal(show(percentage("change", -50, 25)), "150");
  assert.throws(() => percentage("change", 0, 5), { code: "zero" });
  assert.throws(() => percentage("change", 0, 0), { code: "zero" });
  // +10% then -10% does not return to the start.
  assert.equal(show(percentage("decrease", percentage("increase", 100, 10), 10)), "99");
});

test("percent off: sale price, then tax as a second step, no rounding to cents", () => {
  assert.equal(show(percentage("decrease", 80, 25)), "60");
  assert.equal(show(percentage("of", 25, 80)), "20");
  assert.equal(show(percentage("increase", 60, 8.25)), "64.95");
  assert.equal(show(percentage("decrease", 59.99, 30)), "41.993");
  // Two discounts in a row: 20% off, then 10% off, is 28% off in total.
  assert.equal(show(percentage("decrease", percentage("decrease", 100, 20), 10)), "72");
});

test("date shift clamps month ends and keeps leap days", () => {
  assert.equal(shiftDate("2027-01-31", 1, "months"), "2027-02-28");
  assert.equal(shiftDate("2028-01-31", 1, "months"), "2028-02-29");
  assert.equal(shiftDate("2027-03-31", -1, "months"), "2027-02-28");
  assert.equal(shiftDate("2027-01-31", 2, "months"), "2027-03-31");
  assert.equal(shiftDate(shiftDate("2027-01-31", 1, "months"), 1, "months"), "2027-03-28");
  assert.equal(shiftDate("2028-02-29", 1, "years"), "2029-02-28");
  assert.equal(shiftDate("2027-01-15", 90, "days"), "2027-04-15");
  assert.equal(shiftDate("2027-03-01", -30, "days"), "2027-01-30");
  assert.equal(shiftDate("2027-01-04", 6, "weeks"), "2027-02-15");
  assert.throws(() => shiftDate("9999-12-31", 1, "days"), { code: "range" });
});

test("date difference: end minus start, weekdays exclude the start and include the end", () => {
  assert.deepEqual(diff("2027-01-01", "2027-01-04"), { days: 3, weeks: "0.428571428571429", workdays: 1 });
  assert.deepEqual(diff("2027-01-04", "2027-01-08"), { days: 4, weeks: "0.571428571428571", workdays: 4 });
  assert.deepEqual(diff("2027-01-04", "2027-01-11"), { days: 7, weeks: "1", workdays: 5 });
  assert.deepEqual(diff("2027-01-04", "2027-01-04"), { days: 0, weeks: "0", workdays: 0 });
  assert.deepEqual(diff("2027-01-02", "2027-01-03"), { days: 1, weeks: "0.142857142857143", workdays: 0 });
  assert.deepEqual(diff("2027-01-11", "2027-01-04"), { days: -7, weeks: "-1", workdays: -5 });
  assert.deepEqual(diff("2027-01-01", "2028-01-01"), { days: 365, weeks: "52.1428571428571", workdays: 260 });
  // Holidays are not excluded: Friday 2026-12-25 counts as a weekday.
  assert.deepEqual(diff("2026-12-24", "2026-12-28"), { days: 4, weeks: "0.571428571428571", workdays: 2 });
  // UTC calendar days: a US clock change (2027-03-14) does not shorten the day count.
  assert.equal(diff("2027-03-13", "2027-03-15").days, 2);
});

test("temperature uses the offset formula and stops at absolute zero", () => {
  const f = (v) => unit("temperature", "°F", "°C", v);
  assert.equal(f(-40), "-40");
  assert.equal(f(0), "-17.7777777777778");
  assert.equal(f(32), "0");
  assert.equal(f(50), "10");
  assert.equal(f(68), "20");
  assert.equal(f(77), "25");
  assert.equal(f(98.6), "37");
  assert.equal(f(100), "37.7777777777778");
  assert.equal(f(212), "100");
  assert.equal(f(350), "176.666666666667");
  assert.equal(f(400), "204.444444444444");
  assert.equal(f(-459.67), "-273.15");
  assert.equal(unit("temperature", "°F", "K", 32), "273.15");
  assert.equal(unit("temperature", "°C", "°F", 37), "98.6");
  assert.equal(unit("temperature", "°C", "°F", 180), "356");
  assert.throws(() => convertUnit("temperature", "°F", "°C", -460), { code: "range" });
  assert.throws(() => convertUnit("temperature", "°C", "°F", -273.16), { code: "range" });
});

test("volume: US and UK gallons use their exact litre definitions", () => {
  assert.equal(unitGroups.volume["gal (US)"], 3.785411784);
  assert.equal(unitGroups.volume["gal (UK)"], 4.54609);
  assert.equal(unit("volume", "gal (US)", "L", 1), "3.785411784");
  assert.equal(unit("volume", "gal (UK)", "L", 1), "4.54609");
  assert.equal(unit("volume", "gal (US)", "L", 5), "18.92705892");
  assert.equal(unit("volume", "gal (UK)", "L", 5), "22.73045");
  assert.equal(unit("volume", "gal (US)", "L", 10), "37.85411784");
  assert.equal(unit("volume", "gal (UK)", "L", 10), "45.4609");
  assert.equal(unit("volume", "L", "gal (US)", 1), "0.264172052358148");
  assert.equal(unit("volume", "L", "gal (UK)", 1), "0.219969248299088");
  assert.equal(unit("volume", "L", "gal (US)", 50), "13.2086026179074");
  assert.equal(unit("volume", "gal (UK)", "gal (US)", 1), "1.20094992550486");
  assert.equal(unit("volume", "gal (US)", "qt (US)", 1), "4");
  assert.equal(unit("volume", "gal (US)", "cup (US)", 1), "16");
  assert.equal(unit("volume", "gal (US)", "fl oz (US)", 1), "128");
});

test("length and mass factors are the exact definitions", () => {
  assert.equal(unitGroups.length.in, 0.0254);
  assert.equal(unitGroups.mass.lb, 0.45359237);
  assert.equal(unitGroups.mass.st, 6.35029318);
  assert.equal(unit("length", "in", "cm", 1), "2.54");
  assert.equal(unit("length", "cm", "in", 1), "0.393700787401575");
  assert.equal(unit("length", "cm", "in", 170), "66.9291338582677");
  assert.equal(unit("length", "cm", "ft", 170), "5.57742782152231");
  assert.equal(unit("mass", "kg", "lb", 1), "2.20462262184878");
  assert.equal(unit("mass", "kg", "lb", 70), "154.323583529414");
  assert.equal(unit("mass", "kg", "oz", 1), "35.2739619495804");
  assert.equal(unit("mass", "kg", "st", 1), "0.15747304441777");
  assert.equal(unit("mass", "kg", "st", 70), "11.0231131092439");
  assert.equal(unit("mass", "st", "lb", 1), "14");
});
