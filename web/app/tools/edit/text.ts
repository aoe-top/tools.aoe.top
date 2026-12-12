import { EditError, outputLimit, type Job, type Match, type Result } from "./model.ts";

function linesOf(source: string) {
  const separator = source.match(/\r\n|[\r\n]/)?.[0] ?? "\n";
  const lines = source ? source.split(/\r\n|[\r\n]/) : [];
  const ending = /[\r\n]$/.test(source) ? separator : "";
  if (ending) lines.pop();
  return { lines, separator, ending };
}

function count(source: string, locale: string): Result {
  const words = new Intl.Segmenter(locale, { granularity: "word" });
  const graphemes = new Intl.Segmenter(locale, { granularity: "grapheme" });
  let wordCount = 0;
  let characters = 0;
  let noSpaces = 0;
  for (const word of words.segment(source)) {
    if (word.isWordLike) wordCount++;
  }
  for (const { segment } of graphemes.segment(source)) {
    characters++;
    if (/\S/u.test(segment)) noSpaces++;
  }
  const { lines } = linesOf(source);
  let paragraphs = 0;
  let insideParagraph = false;
  for (const line of lines) {
    const nonEmpty = !!line.trim();
    if (nonEmpty && !insideParagraph) paragraphs++;
    insideParagraph = nonEmpty;
  }
  return { metrics: {
    words: wordCount, characters, noSpaces, lines: lines.length, paragraphs,
    bytes: new TextEncoder().encode(source).length,
    readingTime: Math.ceil(wordCount * 60 / 200),
  } };
}

function* matchesOf(re: RegExp, source: string): Generator<RegExpExecArray> {
  let match: RegExpExecArray | null;
  while ((match = re.exec(source)) !== null) {
    yield match;
    if (!re.global) break;
    if (!match[0]) {
      const unicode = re.flags.includes("u") || re.flags.includes("v");
      const point = source.codePointAt(re.lastIndex);
      re.lastIndex += unicode && point !== undefined && point > 0xffff ? 2 : 1;
    }
  }
}

function regex({ source, options }: Job): Result {
  if (!options.pattern) throw new EditError("emptyPattern");
  const re = new RegExp(options.pattern, options.flags);
  const matches: Match[] = [];
  let size = 0;
  let captures = 0;
  let truncated = false;
  for (const match of matchesOf(re, source)) {
    const [value, ...groups] = match;
    size += value.length + groups.reduce((n, group) => n + (group?.length ?? 0) + 8, 0);
    captures += groups.length;
    if (matches.length >= 200 || captures > 1000 || size > outputLimit / 12) {
      truncated = true;
      break;
    }
    matches.push({ index: match.index, value, groups, named: match.groups });
  }
  return {
    metrics: { matches: matches.length + Number(truncated) },
    matches,
    truncated,
    output: matches.map((match) => match.value).join("\n"),
  };
}

function boundedOutput() {
  const parts: string[] = [];
  let length = 0;
  return {
    append(value: string) {
      length += value.length;
      if (length > outputLimit) throw new EditError("tooLarge");
      if (value) parts.push(value);
    },
    value: () => parts.join(""),
  };
}

function substitute(append: (part: string) => void, template: string, match: RegExpExecArray, source: string) {
  const tokens = /\$([$&'\x60]|[0-9]{1,2}|<[^>]*>)/gu;
  let position = 0;
  for (const token of template.matchAll(tokens)) {
    append(template.slice(position, token.index));
    const key = token[1];
    if (key === "$") append("$");
    else if (key === "&") append(match[0]);
    else if (key === "'") append(source.slice(match.index + match[0].length));
    else if (key === "\x60") append(source.slice(0, match.index));
    else if (key.startsWith("<")) append(match.groups ? match.groups[key.slice(1, -1)] ?? "" : token[0]);
    else if (+key > 0 && +key < match.length) append(match[+key] ?? "");
    else if (key.length === 2 && +key[0] > 0 && +key[0] < match.length) {
      append(match[+key[0]] ?? "");
      append(key[1]);
    } else append(token[0]);
    position = token.index + token[0].length;
  }
  append(template.slice(position));
}

function replace({ source, options, id }: Job): Result {
  if (!options.pattern) throw new EditError("emptyPattern");
  const useRegex = id === "regex" || options.regex;
  const pattern = useRegex ? options.pattern : options.pattern.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");
  const flags = id === "regex" ? options.flags : "u" + (options.replaceAll ? "g" : "") + (options.ignoreCase ? "i" : "");
  const re = new RegExp(pattern, flags);
  const output = boundedOutput();
  let position = 0;
  let replacements = 0;
  for (const match of matchesOf(re, source)) {
    output.append(source.slice(position, match.index));
    if (useRegex) substitute(output.append, options.replacement, match, source);
    else output.append(options.replacement);
    position = match.index + match[0].length;
    replacements++;
  }
  output.append(source.slice(position));
  return { output: output.value(), metrics: { replacements } };
}

function transformLines({ source, options, locale, id }: Job): Result {
  const { lines, separator, ending } = linesOf(source);
  let items = options.trim ? lines.map((line) => line.trim()) : lines;
  if (options.skipEmpty) items = items.filter((line) => line.trim() !== "");
  if (id === "deduplicate") {
    const seen = new Set<string>();
    items = items.filter((item) => {
      const key = (options.ignoreCase ? item.toLocaleLowerCase(locale) : item).normalize("NFC");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  } else if (options.order === "random") {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
  } else {
    const collator = new Intl.Collator(locale, {
      numeric: options.sortMode === "natural",
      sensitivity: options.ignoreCase ? "accent" : "variant",
    });
    const scale = options.order === "desc" ? -1 : 1;
    if (options.sortMode === "numeric") {
      const ranked = items.map((item) => {
        const raw = item.trim();
        const value = raw === "" ? NaN : Number(raw);
        return { item, number: Number.isFinite(value) ? value : null };
      });
      ranked.sort((a, b) => {
        if (a.number === null && b.number !== null) return 1;
        if (b.number === null && a.number !== null) return -1;
        return scale * (a.number === null || b.number === null
          ? collator.compare(a.item, b.item) : a.number - b.number);
      });
      items = ranked.map(({ item }) => item);
    } else items.sort((a, b) => scale * collator.compare(a, b));
  }
  return { output: items.length ? items.join(separator) + ending : "" };
}

function changeCase({ source, options, locale }: Job): Result {
  const lower = (value: string) => value.toLocaleLowerCase(locale);
  const upper = (value: string) => value.toLocaleUpperCase(locale);
  const capitalize = (value: string) => value.replace(/^\p{L}/u, upper);
  const mode = options.caseMode;
  let output: string;
  if (mode === "upper") output = upper(source);
  else if (mode === "lower") output = lower(source);
  else if (mode === "title") output = lower(source).replace(/\p{L}[\p{L}\p{M}]*(?:['\u2019][\p{L}\p{M}]+)*/gu, capitalize);
  else if (mode === "sentence") {
    const segmenter = new Intl.Segmenter(locale, { granularity: "sentence" });
    output = Array.from(segmenter.segment(lower(source)), ({ segment }) => segment.replace(/\p{L}/u, upper)).join("");
  } else {
    const separator = mode === "snake" || mode === "constant" ? "_" : mode === "kebab" ? "-" : "";
    output = source.split(/(\r\n|[\r\n])/u).map((line) => {
      if (/^[\r\n]/u.test(line)) return line;
      const parts = line.replace(/(\p{Ll}|\p{N})(\p{Lu})/gu, "$1 $2")
        .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
        .match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
      return parts.map((part, i) => {
        if (mode === "constant") return upper(part);
        if (mode === "pascal" || (mode === "camel" && i !== 0)) return capitalize(lower(part));
        return lower(part);
      }).join(separator);
    }).join("");
  }
  return { output };
}

function unicode({ source, options }: Job): Result {
  const mode = options.unicodeMode;
  const output = boundedOutput();
  if (mode === "decode") {
    if (/^(?:\s*U\+[0-9a-f]{1,6}(?=\s|$))+\s*$/iu.test(source)) {
      for (const [point] of source.matchAll(/U\+[0-9a-f]{1,6}/giu)) {
        const n = parseInt(point.slice(2), 16);
        if (n > 0x10ffff) throw new EditError("invalidUnicode");
        output.append(String.fromCodePoint(n));
      }
    } else {
      let position = 0;
      for (const token of source.matchAll(/\\(?:\\|u(?:\{[0-9a-f]{1,6}\}|[0-9a-f]{4})|u)/giu)) {
        output.append(source.slice(position, token.index));
        const value = token[0];
        if (value === "\\\\") output.append("\\");
        else {
          if (value.length === 2) throw new EditError("invalidUnicode");
          const hex = value[2] === "{" ? value.slice(3, -1) : value.slice(2);
          const n = parseInt(hex, 16);
          if (n > 0x10ffff) throw new EditError("invalidUnicode");
          output.append(String.fromCodePoint(n));
        }
        position = token.index + value.length;
      }
      output.append(source.slice(position));
    }
  } else if (mode === "htmlDecimal" || mode === "htmlHex") {
    for (const char of source) {
      const point = char.codePointAt(0)!;
      output.append(mode === "htmlHex" ? "&#x" + point.toString(16).toUpperCase() + ";" : "&#" + point + ";");
    }
  } else if (mode === "points") {
    let first = true;
    for (const char of source) {
      output.append((first ? "" : " ") + "U+" + char.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0"));
      first = false;
    }
  } else {
    for (let i = 0; i < source.length; i++) output.append("\\u" + source.charCodeAt(i).toString(16).padStart(4, "0"));
  }
  return { output: output.value() };
}

export function runText(job: Job): Result | undefined {
  switch (job.id) {
    case "word-count": return count(job.source, job.locale);
    case "regex": return job.options.regexMode === "replace" ? replace(job) : regex(job);
    case "replace": return replace(job);
    case "deduplicate":
    case "sort": return transformLines(job);
    case "case": return changeCase(job);
    case "unicode": return unicode(job);
  }
}
