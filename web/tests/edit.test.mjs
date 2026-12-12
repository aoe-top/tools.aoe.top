import assert from "node:assert/strict";
import test from "node:test";
import { applyPatch } from "diff";
import { getTranslator } from "../app/tools/edit/messages.ts";
import { defaults, examples, inputLimit, locales } from "../app/tools/edit/model.ts";
import { processEdit } from "../app/tools/edit/process.ts";

function process(id, source, options = {}, extra = {}) {
  return processEdit({ id, source, other: "", locale: "en", action: "run", options: { ...defaults, ...options }, ...extra });
}

async function result(...args) {
  const reply = await process(...args);
  assert.ok("result" in reply, JSON.stringify(reply));
  return reply.result;
}

test("JSON validates and locates invalid input while preserving large numbers and duplicate keys", async () => {
  const input = '{"big":9007199254740993,"big":1e+1000,"empty":[],"text":"a:b\\\""}';
  assert.equal((await result("json-formatter", input, {}, { action: "minify" })).output, input);
  assert.match((await result("json-formatter", input, { indent: "tab" })).output, /\n\t"big": 9007199254740993/);
  assert.equal((await result("json-formatter", input, {}, { action: "validate" })).valid, true);
  const invalid = await process("json-formatter", '{\n  "bad":}\n');
  assert.equal(invalid.issue, "invalidJson");
  assert.equal(invalid.offset, 10);
});

test("XML formats and minifies a document and validates tags and attributes", async () => {
  const input = '<root><item id="1">cat</item><item /></root>';
  assert.match((await result("xml-formatter", input)).output, /\n  <item id="1">cat<\/item>/);
  assert.equal((await result("xml-formatter", input, {}, { action: "minify" })).output,
    '<root><item id="1">cat</item><item/></root>');
  assert.equal((await result("xml-formatter", "<root></root >", {}, { action: "validate" })).valid, true);
  assert.equal((await process("xml-formatter", "<a><b></a>", {}, { action: "validate" })).issue, "invalidXml");
  assert.equal((await process("xml-formatter", '<a x="1" x="2" />')).issue, "invalidXml");
});

test("HTML and CSS format real source and reject parsing errors", async () => {
  assert.equal((await result("html-formatter", "<div><div>cat</div><div>dog</div></div>")).output, "<div>\n  <div>cat</div>\n  <div>dog</div>\n</div>\n");
  assert.equal((await result("css-formatter", ".a{color:red;display:grid}", { indent: "4" })).output,
    ".a {\n    color: red;\n    display: grid;\n}\n");
  assert.equal((await process("css-formatter", ".a {")).issue, "failed");
});

test("JavaScript formats and minimizes code, SQL supports keyword casing and dialects", async () => {
  assert.equal((await result("js-formatter", "const twice=n=>n*2")).output, "const twice = (n) => n * 2;\n");
  assert.equal((await result("js-formatter", "export function add(a,b){ return a+b; }", { module: true }, { action: "minify" })).output,
    "export function add(n,r){return n+r}");
  assert.match((await result("sql-formatter", "select id::int from t", { keywords: "upper", dialect: "postgresql" })).output,
    /^SELECT\n  id::int\nFROM/);
});

test("JSON and YAML convert in both directions and reject invalid or unsafe numeric values", async () => {
  const original = { "true": "yes", names: ["A", "B"], value: 42, quoted: "two\nlines" };
  const yaml = (await result("json-yaml", JSON.stringify(original))).output;
  assert.match(yaml, /names:\n  - A\n  - B/);
  assert.deepEqual(JSON.parse((await result("json-yaml", yaml, { direction: "yamlToJson" })).output), original);
  assert.equal((await process("json-yaml", "large: 9007199254740993", { direction: "yamlToJson" })).issue, "unrepresentable");
  assert.equal((await process("json-yaml", "not JSON")).issue, "failed");
});

test("regex reports offsets, captures, Unicode empty matches, and a bounded result", async () => {
  const reply = await result("regex", "A: 0\nB: 23", { pattern: "(?<key>[A-Z]): (\\d+)" });
  assert.equal(reply.metrics.matches, 2);
  assert.deepEqual({ ...reply.matches[1].named }, { key: "B" });
  assert.deepEqual(reply.matches[1].groups, ["B", "23"]);
  assert.equal(reply.matches[1].index, 5);
  assert.deepEqual((await result("regex", "🚀", { pattern: "(?=)", flags: "gu" })).matches.map((match) => match.index), [0, 2]);
  assert.equal((await result("regex", "x".repeat(300), { pattern: "x" })).matches.length, 200);
  assert.equal((await result("regex", "x".repeat(300), { pattern: "x" })).truncated, true);
});

test("word count handles graphemes, word breaks, blank lines, bytes, and reading time", async () => {
  const input = "Hello 👩‍💻\n\nWört";
  const { metrics } = await result("word-count", input);
  assert.deepEqual(metrics, {
    words: 2, characters: 13, noSpaces: 10, lines: 3, paragraphs: 2,
    bytes: Buffer.byteLength(input), readingTime: 1,
  });
  assert.equal((await result("word-count", "你好世界", {}, { locale: "zh-CN" })).metrics.words, 2);
});

test("line diff builds numbered rows and a patch that applies to the original", async () => {
  const before = "same\nbefore\ncontext\nlast\n";
  const after = "same\nafter\ncontext\nlast\ntail\n";
  const reply = await result("diff", before, {}, { other: after });
  assert.deepEqual(reply.metrics, { added: 2, removed: 1 });
  assert.deepEqual(reply.rows[1], { before: { number: 2, value: "before" }, after: { number: 2, value: "after" }, group: 1 });
  assert.equal(applyPatch(before, reply.output), after);
  const ignored = await result("diff", " text\n", { ignoreWhitespace: true }, { other: "text\n" });
  assert.equal(ignored.identical, true);
  assert.equal(ignored.rows[0].before.value, " text");
  assert.equal(applyPatch(" text\n", ignored.output), "text\n");
  const prefix = "same\n".repeat(4000);
  const late = await result("diff", prefix + "x", {}, { other: prefix + "y" });
  assert.equal(late.rows.at(-1).after.number, 4001);
  assert.equal(late.diffTruncated, true);
});

test("deduplication and sorting retain line endings and support numeric and case options", async () => {
  assert.equal((await result("deduplicate", "  Beta\r\nalpha\r\nbeta\r\n\r\n", {
    ignoreCase: true, trim: true, skipEmpty: true,
  })).output, "Beta\r\nalpha\r\n");
  assert.equal((await result("sort", "item10\nitem2\nitem1")).output, "item1\nitem2\nitem10");
  assert.equal((await result("sort", "-2\n17\n1.5\nnone", { sortMode: "numeric", order: "desc" })).output, "17\n1.5\n-2\nnone");
});

test("case conversion respects locales, acronyms, and naming conventions", async () => {
  assert.equal((await result("case", "straße")).output, "STRASSE");
  assert.equal((await result("case", "parseHTTPResponse\nany name", { caseMode: "snake" })).output, "parse_http_response\nany_name");
  assert.equal((await result("case", "hello, world.", { caseMode: "camel" })).output, "helloWorld");
});

test("replace supports literal and regex modes with capture substitutions", async () => {
  assert.equal((await result("replace", "a.a.a", { pattern: ".", replacement: "$&" })).output, "a$&a$&a");
  const changed = await result("replace", "ab12 ab34", { pattern: "(?<n>\\d+)", replacement: "[$<n>]", regex: true, replaceAll: false });
  assert.equal(changed.output, "ab[12] ab34");
  assert.deepEqual(changed.metrics, { replacements: 1 });
});

test("Markdown preview removes all resource-bearing markup while retaining full downloadable HTML", async () => {
  const input = '# Head\n\n![alt <unsafe>](https://outside.invalid/a.png) [go](https://outside.invalid)\n\n<script>alert(1)</script>';
  const reply = await result("markdown", input);
  assert.match(reply.output, /<img src="https:\/\/outside\.invalid/);
  assert.match(reply.preview, /<h1>Head<\/h1>/);
  assert.match(reply.preview, /alt &lt;unsafe&gt;/);
  assert.doesNotMatch(reply.preview, /<script|outside\.invalid|href=|src=/);
  assert.equal((await result("markdown", "x".repeat(50_000))).preview, undefined);
});

test("Unicode encodes and decodes astral characters and reports bad code points", async () => {
  const input = "A🚀界";
  assert.equal((await result("unicode", input)).output, "\\u0041\\ud83d\\ude80\\u754c");
  assert.equal((await result("unicode", input, { unicodeMode: "points" })).output, "U+0041 U+1F680 U+754C");
  assert.equal((await result("unicode", "U+0041 U+1F680 U+754C", { unicodeMode: "decode" })).output, input);
  assert.equal((await result("unicode", "\\u0041\\u{1f680}\\u754c", { unicodeMode: "decode" })).output, input);
  assert.equal((await process("unicode", "U+110000", { unicodeMode: "decode" })).issue, "invalidUnicode");
});

test("input and expanded output are bounded and all ten languages have translated controls", async () => {
  assert.equal((await process("word-count", "x".repeat(inputLimit + 1))).issue, "tooLarge");
  assert.equal((await process("unicode", "x".repeat(400_000))).issue, "tooLarge");
  assert.equal(Object.keys(examples).length, 16);
  assert.equal(Object.keys(locales).length, 10);
  assert.equal(new Set(Object.keys(locales).map((locale) => getTranslator(locale)("local"))).size, 10);
});

test("JSON tree retains duplicate properties, lexical numeric values, arrays and bounded previews", async () => {
  const source = '{"k":9007199254740993,"k":1e+900,"items":[false,null,"<text>",{}]}';
  const { tree } = await result("json-formatter", source);
  assert.deepEqual(tree.children.map((item) => item.key), ['"k"', '"k"', '"items"']);
  assert.deepEqual(tree.children.map((item) => item.value), ["9007199254740993", "1e+900", "["]);
  assert.deepEqual(tree.children[2].children.map((item) => item.value), ["false", "null", '"<text>"', "{"]);
  assert.equal((await result("json-formatter", "null")).tree.value, "null");
  const large = JSON.stringify(Array.from({ length: 1200 }, (_, i) => i));
  const shortened = await result("json-formatter", large, {}, { action: "minify" });
  assert.ok(shortened.treeTruncated);
  assert.equal(shortened.output, large);
  assert.ok(shortened.tree.children.length < 1200);
});

test("HTML compression preserves quoted values, inline spaces, raw content and fragments", async () => {
  const source = '<section  title = "A  B" >\n <p>Some   text <i>in</i> <b>bold</b>.</p>\n <pre>  a\n   b  </pre>\n</section><!-- remove -->';
  const html = await result("html-formatter", source, {}, { action: "minify" });
  assert.equal(html.output, '<section title="A  B"><p>Some text <i>in</i> <b>bold</b>.</p><pre>  a\n   b  </pre></section>');
  const raw = '<script>const s = "  a  b  ";</script><textarea>\n  a  b</textarea><style>pre { white-space: pre; }</style>';
  assert.equal((await result("html-formatter", raw, {}, { action: "minify" })).output, raw);
  assert.equal((await result("css-formatter", "/* a */ .test { color: #ff0000; width: 0px; }", {}, { action: "minify" })).output,
    ".test{color:red;width:0}");
});

test("HTML preview is passive and resource-free even for a full document and foreign content", async () => {
  const url = "https://xm-edit-network-check.invalid/probe";
  const source = `<!doctype html><html><head><meta http-equiv="refresh" content="0;url=${url}"><base href="${url}">
  <link rel="stylesheet" href="${url}"><style>@import '${url}';</style></head>
  <body onload="go()"><h1 style="color: red; background-image:url(${url})">Demo</h1>
  <script>fetch('${url}')</script><a href="${url}" ping="${url}">Link</a><img src="${url}" srcset="${url} 2x" alt="Photo">
  <iframe src="${url}"></iframe><svg><image href="${url}"/></svg><form action="${url}"><p>message</p></form>
  <template><video poster="${url}"></video></template></body></html>`;
  const { preview, output } = await result("html-formatter", source, {}, { action: "minify" });
  assert.match(output, /xm-edit-network-check/);
  assert.match(preview, /<h1 style="color: red">Demo<\/h1>/);
  assert.match(preview, /<a>Link<\/a>/);
  assert.match(preview, /<p>message<\/p>/);
  assert.doesNotMatch(preview, /xm-edit-network-check|<script|<iframe|<svg|<template|<meta|<form|onload=|href=|src=/iu);
  assert.equal((await result("html-formatter", "x".repeat(40_001), {}, { action: "minify" })).preview, undefined);
});

test("random line sorting shuffles the original multiset, preserves CRLF and applies filters", async (t) => {
  t.mock.method(Math, "random", () => 0);
  const shuffled = await result("sort", " A \r\nB\r\n\r\nB\r\nC\r\n", { order: "random", trim: true, skipEmpty: true });
  assert.equal(shuffled.output, "B\r\nB\r\nC\r\nA\r\n");
  assert.equal((await result("sort", "", { order: "random" })).output, "");
});

test("Unicode HTML entities support decimal, hexadecimal, named references, mixed text and single-pass decoding", async () => {
  const input = "A🚀界&";
  assert.equal((await result("unicode", input, { unicodeMode: "htmlDecimal" })).output, "&#65;&#128640;&#30028;&#38;");
  assert.equal((await result("unicode", input, { unicodeMode: "htmlHex" })).output, "&#x41;&#x1F680;&#x754C;&#x26;");
  const source = "<tag> &#65;&#x1f680;&#30028;&amp; &copy;&nbsp;&euro; &amp;lt;\r\n&unknown;";
  assert.equal((await result("unicode", source, { unicodeMode: "htmlDecode" })).output, "<tag> A🚀界& ©\u00a0€ &lt;\r\n&unknown;");
});

test("Markdown TXT export uses readable text, including image alt text, code blocks and table cells", async () => {
  const markdown = "# Title\n\n**Bold** &amp; `x` [site](https://outside.invalid) ![alt](image.png)\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n```js\nlet n = 2;\n```";
  const { plainText } = await result("markdown", markdown);
  assert.equal(plainText, "Title\nBold & x site alt\nA\tB\n1\t2\nlet n = 2;");
  assert.equal((await result("markdown", "x".repeat(50_000))).plainText.length, 50_000);
});

test("regex replacement respects custom flags, captures, empty matches and bounded expansion", async () => {
  const base = { regexMode: "replace", pattern: "^(?<key>[a-z]+):(\\d+)", flags: "gim", replacement: "$2 $<key> $$" };
  const reply = await result("regex", "A:42\nb:17", base);
  assert.equal(reply.output, "42 A $\n17 b $");
  assert.equal(reply.metrics.replacements, 2);
  assert.equal((await result("regex", "A:42\nb:17", { ...base, flags: "i" })).output, "42 A $\nb:17");
  assert.equal((await result("regex", "🚀", { ...base, pattern: "(?=)", flags: "gu", replacement: "_" })).output, "_🚀_");
  assert.equal((await process("regex", "a".repeat(3000), { ...base, pattern: "a", replacement: "$'" })).issue, "tooLarge");
});

test("character diff counts code points, groups adjacent changes and exports a complete line patch", async () => {
  const options = { diffMode: "characters" };
  const before = "👋abc\nmore";
  const after = "🎯abx\nmore";
  const reply = await result("diff", before, options, { other: after });
  assert.deepEqual(reply.metrics, { added: 2, removed: 2 });
  assert.deepEqual(reply.segments.map(({ kind, value, group }) => [kind, value, group]), [
    ["removed", "👋", 1], ["added", "🎯", 1], ["same", "ab", undefined],
    ["removed", "c", 2], ["added", "x", 2], ["same", "\nmore", undefined],
  ]);
  assert.equal(applyPatch(before, reply.output), after);
  assert.ok((await result("diff", " x \n", { ...options, ignoreWhitespace: true }, { other: "x\n" })).identical);
  const prefix = "x".repeat(105_000);
  const large = await result("diff", prefix + "a", options, { other: prefix + "b" });
  assert.equal(large.diffTruncated, true);
  assert.equal(large.segments.at(-1).value, "b");
  assert.equal(applyPatch(prefix + "a", large.output), prefix + "b");
});

test("all additional workspace controls have localized text in ten languages", () => {
  for (const key of ["tree", "jsonSource", "isolated", "random", "htmlDecimal", "htmlHex", "htmlDecode", "downloadText", "matchMode", "byLine", "byCharacter"]) {
    for (const lang of Object.keys(locales)) assert.ok(getTranslator(lang)(key)?.trim(), `${lang}/${key}`);
  }
});
