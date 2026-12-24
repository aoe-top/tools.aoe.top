import type { Article } from "../../types.ts";

export default {
  title: "CSV to Excel Without Losing Leading Zeros",
  metaDescription:
    "Turn CSV files into .xlsx with every value stored as text, so ZIP codes like 02134 and long IDs stay exact. Choose the encoding. No upload.",
  h1: "Convert CSV to Excel (XLSX)",
  name: "CSV to Excel",
  intro:
    "Opening a CSV straight in Excel often turns 02134 into 2134, and a long ID into something like 4.11111E+18. This converter stores every value in the .xlsx as text, so the cells show exactly what the CSV contains. It runs in your browser, and the file is not uploaded.",
  steps: [
    "This page opens with CSV → Excel selected. Click Choose files and add one or more .csv files.",
    "Leave CSV encoding on UTF-8 / UTF-16 (BOM) for most files. If the tool reports invalid input or letters look wrong, pick the encoding the file was saved in, such as Windows-1252 or Shift_JIS.",
    "Click Convert. Each CSV becomes an .xlsx file with the same name.",
    "Download the workbook, or all of them as a ZIP, and open it in Excel, Numbers or Google Sheets.",
  ],
  useCases: [
    "Send a customer list with ZIP codes, phone numbers or account numbers to someone who will open it in Excel.",
    "Keep product codes such as 00125 exactly as your shop system exported them.",
    "Open a semicolon-separated export from a European system without changing Excel's settings.",
    "Turn a CSV saved in an older encoding, such as GB18030 or Shift_JIS, into a workbook that opens the same way everywhere.",
  ],
  examples: [
    "zip,id,card ↵ 02134,000123,4111111111111111111 → three text cells in row 2: 02134, 000123 and 4111111111111111111.",
    "Name;Price ↵ Tea;3,50 → two columns, Name and Price, with 3,50 kept as typed.",
  ],
  sections: [
    {
      heading: "Why every value is stored as text",
      body: [
        "The CSV is read without guessing types, so each cell goes into the workbook as a text string. That keeps leading zeros, digits past Excel's 15-digit limit, and codes that look like dates, such as 1-2 or 03/05, exactly as written. The table shows what Excel does when you open the CSV directly with its default US settings.",
        "The catch: Excel won't add up text. SUM skips text cells, and Excel marks them with a small green triangle. To do math on a column, select it, click the warning icon and choose Convert to Number.",
      ],
      table: {
        head: ["CSV value", "Excel shows", "This tool"],
        rows: [
          ["02134", "2134", "02134"],
          ["000123", "123", "000123"],
          ["1-2", "2-Jan", "1-2"],
        ],
      },
    },
    {
      heading: "Encodings and separators",
      body: [
        "Commas, semicolons, tabs and pipes are detected from the first rows of the file. Quoted values can contain the separator and line breaks.",
        "The default setting reads UTF-8, or UTF-16 when the file starts with a UTF-16 byte order mark. For files from older software, pick GB18030, Big5, Shift_JIS, EUC-KR, Windows-1252 or Windows-1251. If the bytes don't fit the encoding you chose, the conversion stops with an error instead of writing garbled text.",
      ],
      links: [
        { href: "/en/tools/csv-json", text: "Turn the CSV into JSON instead" },
      ],
    },
  ],
  limits: [
    "Each CSV becomes its own .xlsx with one sheet named CSV. Several CSVs are not combined into one workbook.",
    "No formatting is added: no column widths, bold header, filters or number formats.",
    "Text that looks like a formula, such as =SUM(A1:A3), stays text and is not calculated.",
    "Excel's limits apply: 1,048,576 rows, 16,384 columns and 32,767 characters per cell. A bigger file stops with an error.",
    "Only files ending in .csv are accepted. Rename a .txt or .tsv export to .csv first.",
  ],
  faq: [
    {
      q: "Will my leading zeros really stay?",
      a: "Yes. Each value is stored as a text cell, and Excel shows text exactly as stored, so 02134 stays 02134. Long numbers such as card or order IDs keep every digit too, instead of losing the digits after the 15th.",
    },
    {
      q: "Why does the tool say the input is invalid?",
      a: "Most often the encoding is wrong: the file was saved as, say, Windows-1252 and was read as UTF-8. Pick the right encoding and convert again. An empty file, or one over Excel's row, column or cell limits, gives the same error.",
    },
    {
      q: "Is the first row treated as a header?",
      a: "It goes into row 1 like any other row. The tool doesn't style or freeze it, so the sheet looks just like the CSV.",
    },
  ],
} satisfies Article;
