import { EditError, inputLimit, outputLimit, type Job, type Reply, type Result, previewLimit } from "./model.ts";
import { runText } from "./text.ts";
import { jsonTree } from "./json-tree.ts";
import { markdownText } from "./markdown.ts";

function formatJson(source: string, indent: string): Result {
  // Validate first; formatting the original tokens preserves duplicate keys and number literals.
  const tokens = source.match(/"(?:\\[\s\S]|[^"\\])*"|[{}\[\],:]|[^ \t\r\n{}\[\],:]+/gu) ?? [];
  let depth = 0;
  let length = 0;
  const parts: string[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    const prev = tokens[i - 1];
    const closing = token === "}" || token === "]";
    const opening = prev === "{" || prev === "[";
    if (closing) depth--;
    const newline = indent && ((opening && !closing) || prev === "," || (closing && !opening));
    length += token.length + (newline ? 1 + indent.length * depth : Number(!!indent && prev === ":"));
    if (length > outputLimit) throw new EditError("tooLarge");
    if (newline) parts.push("\n", indent.repeat(depth));
    else if (indent && prev === ":") parts.push(" ");
    parts.push(token);
    if (token === "{" || token === "[") depth++;
  }
  return { output: parts.join(""), ...jsonTree(tokens) };
}

function plainJson(_key: string, value: unknown) {
  if (typeof value === "number" && !Number.isFinite(value)) throw new EditError("unrepresentable");
  if (typeof value === "bigint") {
    const integer = Number(value);
    if (!Number.isSafeInteger(integer)) throw new EditError("unrepresentable");
    return integer;
  }
  return value;
}

async function run(job: Job): Promise<Result> {
  const { id, source, other, options, action } = job;
  if (source.length + other.length > inputLimit ||
      options.pattern.length + options.flags.length + options.replacement.length > inputLimit) {
    throw new EditError("tooLarge");
  }
  if (id === "unicode" && options.unicodeMode === "htmlDecode") {
    const { decodeEntities } = await import("./html.ts");
    return { output: decodeEntities(source) };
  }
  const simple = runText(job);
  if (simple) return simple;
  const tabWidth = options.indent === "4" ? 4 : 2;
  const indent = options.indent === "tab" ? "\t" : " ".repeat(tabWidth);

  switch (id) {
    case "json-formatter":
      JSON.parse(source);
      return action === "validate" ? { valid: true } : formatJson(source, action === "minify" ? "" : indent);
    case "xml-formatter": {
      const { SaxesParser } = await import("saxes");
      try {
        new SaxesParser({ xmlns: true }).write(source).close();
      } catch (error) {
        const detail = error instanceof Error ? error.message : undefined;
        throw new EditError("invalidXml", detail);
      }
      if (action === "validate") return { valid: true };
      const { default: format } = await import("xml-formatter");
      const xmlOptions = { indentation: indent, collapseContent: true, lineSeparator: "\n" };
      return { output: action === "minify" ? format.minify(source, xmlOptions) : format(source, xmlOptions) };
    }
    case "html-formatter": {
      const { minifyHtml, previewHtml } = await import("./html.ts");
      const preview = previewHtml(source);
      if (action === "minify") return { output: minifyHtml(source), preview };
      const [prettier, html] = await Promise.all([import("prettier/standalone"), import("prettier/plugins/html")]);
      return { preview, output: await prettier.format(source, {
        parser: "html", plugins: [html.default], tabWidth, useTabs: options.indent === "tab",
        embeddedLanguageFormatting: "off",
      }) };
    }
    case "css-formatter": {
      if (action === "minify") {
        const { minify } = await import("csso");
        return { output: minify(source, { restructure: false }).css };
      }
      const [prettier, postcss] = await Promise.all([import("prettier/standalone"), import("prettier/plugins/postcss")]);
      return { output: await prettier.format(source, {
        parser: "css", plugins: [postcss.default], tabWidth, useTabs: options.indent === "tab",
      }) };
    }
    case "js-formatter": {
      if (action === "minify") {
        const { minify } = await import("terser");
        const result = await minify(source, { module: options.module });
        return { output: result.code ?? "" };
      }
      const [prettier, babel, estree] = await Promise.all([
        import("prettier/standalone"), import("prettier/plugins/babel"), import("prettier/plugins/estree"),
      ]);
      return { output: await prettier.format(source, {
        parser: "babel", plugins: [babel.default, estree.default], tabWidth, useTabs: options.indent === "tab",
      }) };
    }
    case "sql-formatter": {
      const { format, supportedDialects } = await import("sql-formatter");
      const language = supportedDialects.includes(options.dialect)
        ? options.dialect as import("sql-formatter").SqlLanguage : "sql";
      const keywordCase = options.keywords === "upper" || options.keywords === "lower" ? options.keywords : "preserve";
      return { output: format(source, { language, keywordCase, tabWidth, useTabs: options.indent === "tab" }) };
    }
    case "json-yaml": {
      const yaml = await import("yaml");
      if (options.direction === "yamlToJson") {
        const doc = yaml.parseDocument(source, { stringKeys: true, intAsBigInt: true });
        if (doc.errors.length) throw doc.errors[0];
        return { output: JSON.stringify(doc.toJS({ maxAliasCount: 30 }), plainJson, indent) };
      }
      JSON.parse(source);
      const doc = yaml.parseDocument(source, { schema: "json", intAsBigInt: true });
      if (doc.errors.length) throw doc.errors[0];
      return { output: yaml.stringify(doc.toJS({ maxAliasCount: 0 }), { indent: tabWidth }) };
    }
    case "diff": {
      const { compareLines, compareCharacters } = await import("./diff.ts");
      return options.diffMode === "characters" ? compareCharacters(source, other, options.ignoreWhitespace)
        : compareLines(source, other, options.ignoreWhitespace);
    }
    case "markdown": {
      const { default: MarkdownIt } = await import("markdown-it");
      const markdown = new MarkdownIt({ html: false, linkify: true });
      const tokens = markdown.parse(source, {});
      const output = markdown.renderer.render(tokens, markdown.options, {});
      const plainText = markdownText(tokens);
      if (output.length > outputLimit || plainText.length > outputLimit) throw new EditError("tooLarge");
      if (output.length > previewLimit) return { output, plainText };
      // The downloadable HTML keeps its links and images. The preview has no URL-bearing elements.
      markdown.renderer.rules.link_open = () => '<span class="xm-edit-preview-link">';
      markdown.renderer.rules.link_close = () => "</span>";
      markdown.renderer.rules.image = (nodes, index, settings, env, renderer) =>
        markdown.utils.escapeHtml(renderer.renderInlineAsText(nodes[index].children ?? [], settings, env));
      const preview = markdown.renderer.render(tokens, markdown.options, {});
      return { output, plainText, preview: preview.length <= previewLimit ? preview : undefined };
    }
    default: throw new EditError("workerError");
  }
}

export async function processEdit(job: Job): Promise<Reply> {
  try {
    const result = await run(job);
    if (result.output !== undefined && result.output.length > outputLimit) throw new EditError("tooLarge");
    return { result };
  } catch (error) {
    const detail = error instanceof Error ? error.message.slice(0, 1200) : undefined;
    if (error instanceof EditError) {
      return { issue: error.issue, detail: error.detail?.slice(0, 1200) };
    }
    if (job.id === "json-formatter" && error instanceof SyntaxError) {
      const { jsonLanguage } = await import("@codemirror/lang-json");
      let offset: number | undefined;
      jsonLanguage.parser.parse(job.source).iterate({
        enter(node) {
          if (offset === undefined && node.type.isError) offset = node.from;
          return offset === undefined;
        },
      });
      return { issue: "invalidJson", detail, offset };
    }
    return { issue: "failed", detail };
  }
}
