import assert from "node:assert/strict";
import test from "node:test";
import ExcelJS from "exceljs";
import { strFromU8, unzipSync } from "fflate";

// documents.worker.ts wires itself to `self` when it loads; Node has no `self`, so give it a stub.
globalThis.self ??= {};
const { convert } = await import("../../app/tools/office/documents.worker.ts");

const csvFile = (text, name = "table.csv") =>
  new File([text], name, { type: "text/csv" });

async function toXlsx(text, encoding = "auto") {
  const response = await convert({
    kind: "csv-excel",
    encoding,
    file: csvFile(text),
  });
  assert.ok("workbook" in response, JSON.stringify(response));
  return new Uint8Array(response.workbook);
}

async function readBack(bytes) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  return workbook;
}

test("CSV to Excel keeps leading zeros, long digit strings and typed dates as text", async () => {
  const bytes = await toXlsx(
    "zip,id,card,date,code\r\n02134,000123,4111111111111111111,2024-03-05,1-2\r\n",
  );
  const workbook = await readBack(bytes);
  assert.deepEqual(
    workbook.worksheets.map((s) => s.name),
    ["CSV"],
  );
  const row = workbook.getWorksheet("CSV").getRow(2);
  const expected = ["02134", "000123", "4111111111111111111", "2024-03-05", "1-2"];
  expected.forEach((value, index) => {
    const cell = row.getCell(index + 1);
    assert.equal(cell.value, value);
    assert.equal(cell.type, ExcelJS.ValueType.String);
  });

  // Excel reads the file, not ExcelJS: check the stored cell type in the sheet XML too.
  // t="s" is a shared string, which Excel opens as text and never converts to a number.
  const files = unzipSync(bytes);
  const sheet = strFromU8(files["xl/worksheets/sheet1.xml"]);
  const shared = strFromU8(files["xl/sharedStrings.xml"]);
  for (const ref of ["A2", "B2", "C2", "D2", "E2"])
    assert.match(sheet, new RegExp(`<c r="${ref}"[^>]* t="s"`), ref);
  for (const value of expected) assert.ok(shared.includes(`<t>${value}</t>`), value);
});

test("CSV to Excel detects semicolons and tabs and keeps quoted commas and line breaks", async () => {
  for (const [text, sep] of [
    ['a;b\r\n1;"x;y"\r\n', "semicolon"],
    ['a\tb\r\n1\t"x\ty"\r\n', "tab"],
  ]) {
    const sheet = (await readBack(await toXlsx(text))).getWorksheet("CSV");
    assert.deepEqual(sheet.getRow(2).values.slice(1), ["1", sep === "tab" ? "x\ty" : "x;y"], sep);
  }
  const sheet = (
    await readBack(await toXlsx('name,note\r\n"Smith, Ann","line 1\nline 2"\r\n'))
  ).getWorksheet("CSV");
  assert.deepEqual(sheet.getRow(2).values.slice(1), ["Smith, Ann", "line 1\nline 2"]);
  const euro = (await readBack(await toXlsx("Name;Price\r\nTea;3,50\r\n"))).getWorksheet("CSV");
  assert.deepEqual(euro.getRow(2).values.slice(1), ["Tea", "3,50"]);
});

test("CSV to Excel stores formula-like text as text and adds no formatting", async () => {
  const bytes = await toXlsx("a,b\r\n=SUM(A1:A3),+1 555 0100\r\n");
  const sheet = (await readBack(bytes)).getWorksheet("CSV");
  assert.equal(sheet.getCell("A2").value, "=SUM(A1:A3)");
  assert.equal(sheet.getCell("A2").type, ExcelJS.ValueType.String);
  assert.equal(sheet.getCell("B2").value, "+1 555 0100");
  const xml = strFromU8(unzipSync(bytes)["xl/worksheets/sheet1.xml"]);
  assert.doesNotMatch(xml, /<f>/);
  assert.doesNotMatch(xml, /<cols>|autoFilter|<pane/);
});

test("CSV to Excel decodes the chosen encoding and refuses bytes that do not fit it", async () => {
  // "Café" in Windows-1252: 0xE9 is é there, but it is not valid UTF-8 on its own.
  const latin = new Uint8Array([0x43, 0x61, 0x66, 0xe9, 0x0d, 0x0a, 0x31]);
  const response = await convert({
    kind: "csv-excel",
    encoding: "Windows-1252",
    file: new File([latin], "latin.csv"),
  });
  const sheet = (await readBack(new Uint8Array(response.workbook))).getWorksheet("CSV");
  assert.equal(sheet.getCell("A1").value, "Café");
  // The decoder is strict, so the wrong encoding fails instead of writing garbled text.
  // The worker's message handler turns this rejection into { error: "invalidData" }.
  await assert.rejects(
    convert({ kind: "csv-excel", encoding: "auto", file: new File([latin], "latin.csv") }),
    { code: "ERR_ENCODING_INVALID_ENCODED_DATA" },
  );
});

test("Excel to CSV writes stored values, not the formatting Excel shows", async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Sales");
  sheet.addRow(["rate", "price", "total", "date", "phone", "note"]);
  sheet.addRow([0.125, 1234.5, { formula: "B2*2", result: 2469 }, new Date("2025-01-02T00:00:00Z"), "+1 555 0100", "=cmd"]);
  sheet.getCell("A2").numFmt = "0.0%";
  sheet.getCell("B2").numFmt = '"$"#,##0.00';
  sheet.getCell("D2").numFmt = "mm/dd/yyyy";
  sheet.addRow([{ formula: "1+1" }]);
  // Row 4 stays empty; row 5 holds rich text and an error value.
  sheet.getCell("A5").value = { richText: [{ text: "Bold", font: { bold: true } }, { text: " plain" }] };
  sheet.getCell("B5").value = { error: "#DIV/0!" };
  workbook.addWorksheet("Notes", { state: "hidden" }).addRow(["second sheet"]);
  const file = new File([await workbook.xlsx.writeBuffer()], "book.xlsx");

  const one = await convert({ kind: "excel-csv", file, sheet: 1, safeCsv: true });
  assert.equal(one.outputs.length, 1);
  assert.equal(
    one.outputs[0].text,
    [
      "rate,price,total,date,phone,note",
      `0.125,1234.5,2469,2025-01-02T00:00:00.000Z,"'+1 555 0100","'=cmd"`,
      ",,,,,",
      ",,,,,",
      "Bold plain,#DIV/0!,,,,",
    ].join("\r\n"),
  );
  const plain = await convert({ kind: "excel-csv", file, sheet: 1, safeCsv: false });
  assert.match(plain.outputs[0].text, /,\+1 555 0100,=cmd\r\n/);

  const all = await convert({ kind: "excel-csv", file, sheet: 0, safeCsv: true });
  // Sheet 0 exports every worksheet, hidden ones included.
  assert.deepEqual(all.outputs.map((o) => o.label), ["Sales", "Notes"]);
  assert.deepEqual(await convert({ kind: "excel-csv", file, sheet: 3, safeCsv: true }), {
    error: "invalidSheet",
  });
});
