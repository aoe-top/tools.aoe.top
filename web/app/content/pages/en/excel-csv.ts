import type { Article } from "../../types.ts";

export default {
  title: "Excel to CSV: Export XLSX Sheets as CSV",
  metaDescription:
    "Export one sheet or every sheet of an .xlsx file as CSV, in UTF-8 with or without BOM. Formulas export their saved results. Runs in your browser.",
  h1: "Convert Excel (XLSX) to CSV",
  intro:
    "Add an .xlsx workbook and get plain CSV files that other software can import. Export one worksheet or all of them at once. The file is read by a background worker in your browser, so your spreadsheet is never uploaded.",
  steps: [
    "Keep the direction on Excel → CSV. Click Choose files and add one or more .xlsx files.",
    "Enter a Worksheet number: 1 for the first sheet, 2 for the second, and so on. It starts at 0, which exports every sheet.",
    "Under CSV encoding, keep UTF-8 BOM if the file will be opened in Excel, or choose UTF-8 for other software.",
    "Leave Escape spreadsheet formulas on unless a column must keep a leading =, +, - or @.",
    "Click Convert, then download each CSV, or all of them as a ZIP.",
  ],
  useCases: [
    "Import a price list or a contact sheet into a shop, CRM or mailing tool that only reads CSV.",
    "Load spreadsheet data into a database or a script.",
    "Export every tab of a workbook at once, one CSV per tab.",
    "Hand over data as plain text that any program can open, without Excel.",
  ],
  examples: [
    "budget.xlsx with sheets Jan, Feb and Mar, Worksheet number 0 → budget-Jan.csv, budget-Feb.csv and budget-Mar.csv.",
    "orders.xlsx, Worksheet number 2 → orders.csv with the second sheet only.",
  ],
  sections: [
    {
      heading: "What ends up in the CSV",
      body: [
        "A CSV holds values, not formatting. Numbers are written as stored, without currency signs, thousands separators or percent signs.",
        "Each formula is written as the result Excel saved with the file. A formula with no saved result, which happens with files made by some scripts, comes out empty.",
        "Dates become ISO 8601 text in UTC, whatever format the cell shows. Rich text keeps its words but loses bold and colors, and error values such as #DIV/0! are written as text.",
        "Values are separated by commas, and rows end with a Windows line break (CRLF). Empty rows inside a sheet are kept as rows of empty cells, so row numbers still match.",
      ],
      table: {
        head: ["Excel shows", "CSV gets"],
        rows: [
          ["12.5%", "0.125"],
          ["$1,234.50", "1234.5"],
          ["01/02/2025", "2025-01-02T00:00:00.000Z"],
          ["2469 (=B2*2)", "2469"],
        ],
      },
    },
    {
      heading: "UTF-8, BOM and Excel",
      body: [
        "The default, UTF-8 BOM, puts three invisible bytes at the start of the file. Excel on Windows uses them to recognize UTF-8, so letters like é, ü or 中 show correctly when you double-click the CSV.",
        "Choose plain UTF-8 for software that doesn't expect those bytes, such as some database importers and scripts. There, a BOM can end up stuck to the first column name.",
      ],
    },
    {
      heading: "Formula escaping",
      body: [
        "With Escape spreadsheet formulas on, a text cell that starts with =, +, -, @, a tab or a carriage return gets an apostrophe in front, such as '=cmd. A spreadsheet that opens the CSV then shows it as text instead of running it.",
        "Real numbers, including negative ones, are never changed. Text that only looks like a formula is: a phone number typed as +1 555 0100 becomes '+1 555 0100. Turn the option off if a column like that must stay exact.",
      ],
      links: [
        {
          href: "/en/tools/excel-csv/csv-to-excel",
          text: "Going the other way: CSV to Excel",
        },
      ],
    },
  ],
  limits: [
    "Only .xlsx files. Older .xls files and .xlsm or .ods files are not accepted; save them as .xlsx in Excel or LibreOffice first.",
    "Charts, images, comments, colors and column widths are dropped. CSV has no place for them.",
    "The separator is always a comma. If your software expects semicolons, set that in its import options.",
    "Worksheet number 0 exports hidden sheets too.",
    "A worksheet number higher than the number of sheets stops with an error.",
  ],
  faq: [
    {
      q: "Why do my dates look different in the CSV?",
      a: "The tool writes the date itself, not the format Excel shows. Every date becomes ISO 8601 text in UTC, such as 2025-01-02T00:00:00.000Z, which databases and scripts read without guessing. If you need another format, change it in the program you import into.",
    },
    {
      q: "Do formulas stay as formulas?",
      a: "No. A CSV can only hold values, so each formula is written as its last saved result. If those cells come out empty, open the workbook in Excel, let it recalculate, save it and convert again.",
    },
    {
      q: "Why do accented letters look wrong when I open the CSV in Excel?",
      a: "Excel on Windows needs the BOM to read UTF-8. Convert again with CSV encoding set to UTF-8 BOM, which is the default.",
    },
  ],
} satisfies Article;
