import { entries } from "./content/index.ts";
export { entries, fixture } from "./content/index.ts";
export const languages: Record<string, string> = {
  zh: "简体中文",
  en: "English",
  jp: "日本語",
  ko: "한국어",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
  ru: "Русский",
  it: "Italiano",
};
export const locale = (l: string) => (l === "jp" ? "ja" : l);
export const groups: Record<string, string[]> = {
  crypto: ["password", "aes", "hash", "hmac", "base64", "url"],
  network: ["ip", "whois", "subnet", "punycode"],
  developer: [
    "json-formatter",
    "xml-formatter",
    "html-formatter",
    "css-formatter",
    "js-formatter",
    "sql-formatter",
    "json-yaml",
    "regex",
  ],
  text: [
    "word-count",
    "diff",
    "deduplicate",
    "sort",
    "case",
    "replace",
    "markdown",
    "unicode",
  ],
  office: [
    "excel-csv",
    "csv-json",
    "docx",
    "pdf-merge",
    "pdf-split",
    "pdf-pages",
    "pdf-image",
    "image-pdf",
  ],
  image: [
    "image-converter",
    "image-compressor",
    "image-resize",
    "image-crop",
    "image-watermark",
    "color-picker",
    "qr-generator",
    "qr-reader",
  ],
  calculate: [
    "calculator",
    "units",
    "base-converter",
    "timestamp",
    "date",
    "percent",
    "random",
    "uuid",
    "color-converter",
    "storage",
  ],
};
export const categories = Object.keys(groups);
export const ids = Object.values(groups).flat();
export const popular = [
  "password",
  "ip",
  "json-formatter",
  "image-compressor",
  "qr-generator",
  "timestamp",
  "base64",
  "pdf-merge",
];
export const sections = [
  "favorites",
  "recent",
  "about",
  "privacy",
  "terms",
  "sitemap",
  "404",
];
// Long-tail pages /{lang}/tools/{tool}/{variant} come from the content manifests. They are not
// tools: they stay out of ids and groups, and favorites and history record the parent tool.
export const variants = entries.filter((e) => e.variant);
export const variantPaths = variants.flatMap((e) =>
  e.langs.map((l) => `/${l}/tools/${e.tool}/${e.variant}`),
);
export const paths = [
  ...Object.keys(languages).flatMap((l) =>
    [
      "",
      ...sections.map((p) => "/" + p),
      ...categories.map((c) => "/category/" + c),
      ...ids.map((id) => "/tools/" + id),
    ].map((p) => "/" + l + p),
  ),
  ...variantPaths,
];
/** The manifest row of a tool page (variant "") or of a variant page. */
export function entryOf(tool: string, variant = "") {
  return entries.find((e) => e.tool === tool && (e.variant ?? "") === variant);
}
function pageEntry(path: string) {
  const [, lang, part, tool = "", variant = ""] = path.split("/");
  const e = part === "tools" ? entryOf(tool, variant) : undefined;
  return e?.langs.includes(lang) ? e : undefined;
}
/** Languages a page exists in. Variant pages use their manifest; every other page has all ten. */
export function pageLangs(path: string): readonly string[] {
  const e = pageEntry(path);
  return e?.variant ? e.langs : Object.keys(languages);
}
/** Date of the last real content change of this exact URL, or "" when there is none on record. */
export function updatedAt(path: string) {
  return pageEntry(path)?.updated ?? "";
}
export function categoryOf(id: string) {
  return categories.find((k) => groups[k].includes(id))!;
}
export const aliases: Record<string, string> = {
  password: "random key 口令 密码",
  hash: "md5 sha1 sha256 sha512 摘要 文件校验",
  aes: "encrypt decrypt 加密 解密",
  whois: "域名查询 rdap domain",
  ip: "公网 归属地 ipv4 ipv6 geoip",
  docx: "word 文档",
  regex: "regexp 正则",
  markdown: "md html txt",
  "qr-generator": "qrcode 二维码",
  "qr-reader": "qrcode 解码 扫码",
  "excel-csv": "xlsx excel转csv csv转excel csvtoexcel exceltocsv",
  "csv-json": "csv转json json转csv csvtojson jsontocsv",
  "image-compressor": "jpg png webp jpeg 压缩",
  "image-converter": "jpg png webp jpeg 格式转换",
  timestamp: "unix 时间日期",
  color: "rgb hex",
  "color-converter": "rgb hsl hsv hex",
  storage: "kb mb gb tb byte",
  units: "长度 重量 温度 单位",
  diff: "差异 比较",
  url: "uri",
  "js-formatter": "javascript",
  "word-count": "字符统计",
};
export const audiences = [
  ["office", "text", "image", "date", "percent", "units", "password"],
  [
    "developer",
    "crypto",
    "network",
    "uuid",
    "storage",
    "timestamp",
    "base-converter",
    "color-converter",
    "diff",
    "markdown",
    "unicode",
  ],
  [
    "calculate",
    "word-count",
    "markdown",
    "office",
    "image-resize",
    "image-crop",
    "image-compressor",
  ],
];
