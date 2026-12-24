import type { Article } from "../../types.ts";

export default {
  title: "JSON Formatter and Validator",
  metaDescription:
    "Format, minify or validate JSON in your browser, up to 1,000,000 characters. Errors show the line and column, and a tree view folds nested data.",
  h1: "JSON Formatter and Validator",
  intro:
    "Paste JSON or open a UTF-8 file, then press Format, Minify or Validate. The work runs in a Web Worker in your browser, so a large document does not freeze the page and the text is not uploaded. You don't need an account, and it is free.",
  steps: [
    "Paste JSON into Input, or press Open UTF-8 file. Load example fills in a short sample.",
    "Choose the indentation: 2 spaces, 4 spaces or Tabs.",
    "Press Format to pretty-print, Minify to remove whitespace, or Validate to check the syntax only.",
    "Switch the output between JSON tree and JSON source with the buttons under it.",
    "Press Copy output, or Download to save the result as json-formatter.json.",
  ],
  useCases: [
    "Read an API response or a log entry that arrives as one long line.",
    "Find the exact spot where a hand-edited config file breaks.",
    "Minify a payload before pasting it into a test or a curl command.",
    "Look through JSON that holds tokens or customer data without pasting it into a server-side tool.",
  ],
  examples: [
    "Minify: { \"a\" : [ 1, 2 ] } → {\"a\":[1,2]}",
    "Validate: {\"a\":1,} → Invalid JSON syntax. Line 1, Column 8.",
    "Format keeps numbers as written: 1.50 stays 1.50 and 1e3 stays 1e3.",
    "Format keeps duplicate keys: {\"a\":1,\"a\":2} keeps both entries.",
  ],
  sections: [
    {
      heading: "Validate JSON",
      id: "validate",
      body: [
        "Validate parses the input with the browser's strict JSON parser and shows Valid syntax or the first error. The error panel gives the line and column, the parser's own message, and a Go to error button that selects that spot in the input.",
        "Strict means standard JSON (RFC 8259): keys and strings in double quotes, no comments, no trailing commas, no single quotes, and no NaN or Infinity. Files that allow comments, such as tsconfig.json, fail here.",
        "Validate checks syntax only. It does not check a JSON Schema and does not repair the text.",
      ],
    },
    {
      heading: "Tree view",
      id: "tree-view",
      body: [
        "JSON tree shows the formatted data as folding nodes. The top level is open; click a node to expand it. Each object or array shows how many items it holds, and array items are numbered from 0.",
        "The tree shows up to 1,000 values, 40 levels deep and about 60,000 characters of keys and values. Bigger data shows a \"Display shortened\" notice; Copy output and Download still give the full result.",
      ],
    },
    {
      heading: "What formatting keeps",
      body: [
        "Formatting rewrites the whitespace around the original tokens instead of rebuilding the data. Key order, duplicate keys, escape sequences and the spelling of numbers stay as typed, so 9007199254740993 is not rounded and 1.50 does not become 1.5.",
        "A formatter built on JSON.parse and JSON.stringify would change all of these.",
      ],
      links: [
        { href: "/en/tools/json-yaml", text: "Convert between JSON and YAML" },
        { href: "/en/tools/csv-json", text: "Convert CSV to JSON" },
      ],
    },
  ],
  limits: [
    "Input up to 1,000,000 characters. Output up to 2,000,000 characters.",
    "Files must be UTF-8 text. Other encodings are rejected.",
    "Processing stops after 4 seconds with a timeout message. Split very large files.",
    "The output box shows the first 100,000 characters. Copy output and Download give the full result.",
    "No JSON5, JSON with comments, JSON Lines or JSON Schema, and no automatic repair.",
  ],
  faq: [
    {
      q: "Does formatting change my numbers or key order?",
      a: "No. It keeps the original tokens, so 1.50 stays 1.50, 1e3 stays 1e3, and keys stay in their order, duplicates included.",
    },
    {
      q: "What is the difference between Format and Minify?",
      a: "Format adds line breaks and the indentation you chose. Minify removes all whitespace between tokens. Both check the syntax first and stop at the first error.",
    },
    {
      q: "Can it validate against a JSON Schema?",
      a: "No. Validate only checks that the text is well-formed JSON.",
    },
  ],
} satisfies Article;
