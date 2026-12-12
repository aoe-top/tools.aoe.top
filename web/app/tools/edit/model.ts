export const examples = {
  "json-formatter": '{"name":"Demo","features":["format","validate"],"active":true}',
  "xml-formatter": '<?xml version="1.0"?><catalog><item id="1">Book</item><item id="2">Pen</item></catalog>',
  "html-formatter": "<article><h1>Demo</h1><p>Hello <strong>world</strong>.</p></article>",
  "css-formatter": ".example{display:grid;gap:1rem;color:rebeccapurple}",
  "js-formatter": "const total=(items)=>items.reduce((sum,item)=>sum+item.price,0);",
  "sql-formatter": "select id, name from users where active = true order by name;",
  "json-yaml": '{"name":"Demo","tags":["web","tools"],"enabled":true}',
  regex: "Ada: 42\nLin: 17\nNo number here",
  "word-count": "Hello world!\n\nThis is a short example.",
  diff: "alpha\nbeta\ngamma\n",
  deduplicate: "alpha\nbeta\nalpha\nGamma\ngamma",
  sort: "item 10\nitem 2\nitem 1",
  case: "helloWorld, JSON data\nANOTHER_example",
  replace: "Tea with lemon. Tea with mint.",
  markdown: "# Markdown\n\nA **bold** word, a *note*, and `code`.\n\n- First\n- Second",
  unicode: "Hello, \u4e16\u754c! \u{1f680}",
};

export type ToolId = keyof typeof examples;

export function isToolId(id: string): id is ToolId {
  return Object.prototype.hasOwnProperty.call(examples, id);
}

export const locales = {
  zh: "zh-CN", en: "en", jp: "ja", ko: "ko", es: "es",
  fr: "fr", de: "de", pt: "pt", ru: "ru", it: "it",
};

export type Lang = keyof typeof locales;

export function getLang(lang: string): Lang {
  return Object.prototype.hasOwnProperty.call(locales, lang) ? lang as Lang : "en";
}

export const defaults = {
  indent: "2",
  dialect: "sql",
  keywords: "preserve",
  direction: "jsonToYaml",
  ignoreWhitespace: false,
  diffMode: "lines",
  regexMode: "matches",
  order: "asc",
  sortMode: "natural",
  caseMode: "upper",
  unicodeMode: "escape",
  pattern: "",
  flags: "g",
  replacement: "",
  ignoreCase: false,
  trim: false,
  skipEmpty: false,
  regex: false,
  replaceAll: true,
  module: false,
};

export type Options = typeof defaults;

export type Action = "run" | "minify" | "validate";
export type Job = {
  id: ToolId;
  source: string;
  other: string;
  locale: string;
  action: Action;
  options: Options;
};

export type MetricKey = "words" | "characters" | "noSpaces" | "lines" |
  "paragraphs" | "bytes" | "matches" | "added" | "removed" | "replacements" | "readingTime";

export type Match = { index: number; value: string; groups: (string | undefined)[]; named?: Record<string, string | undefined> };
export type DiffLine = { number: number; value: string };
export type DiffRow = { before?: DiffLine; after?: DiffLine; group?: number };
export type CharSegment = { kind: "added" | "removed" | "same"; value: string; group?: number };
export type JsonNode = { key?: string; value: string; children?: JsonNode[] };
export type Result = {
  output?: string;
  preview?: string;
  plainText?: string;
  tree?: JsonNode;
  treeTruncated?: boolean;
  segments?: CharSegment[];
  valid?: boolean;
  metrics?: Partial<Record<MetricKey, number>>;
  rows?: DiffRow[];
  matches?: Match[];
  truncated?: boolean;
  identical?: boolean;
  diffTruncated?: boolean;
};

export type Issue = "timeout" | "tooLarge" | "workerError" | "invalidXml" | "emptyPattern" |
  "unrepresentable" | "invalidUnicode" | "invalidJson" | "failed";
export type Reply = { result: Result } | { issue: Issue; detail?: string; offset?: number };

export const inputLimit = 1_000_000;
export const outputLimit = 2_000_000;
export const displayLimit = 100_000;
export const previewLimit = 40_000;

export class EditError extends Error {
  readonly issue: Issue;
  readonly detail?: string;

  constructor(issue: Issue, detail?: string) {
    super(issue);
    this.issue = issue;
    this.detail = detail;
  }
}
