import { parse, parseFragment, serialize, type DefaultTreeAdapterTypes as Tree } from "parse5";
import { previewLimit } from "./model.ts";

const preserveSpace = new Set(["pre", "textarea", "script", "style", "code", "title", "xmp", "noscript", "iframe", "plaintext"]);
const block = new Set(["html", "head", "body", "main", "section", "article", "aside", "nav", "header", "footer",
  "div", "p", "ul", "ol", "li", "dl", "dt", "dd", "table", "thead", "tbody", "tfoot", "tr", "td", "th", "form",
  "h1", "h2", "h3", "h4", "h5", "h6", "hr", "blockquote", "figure", "figcaption", "pre"]);

// Edit source ranges, never serialize the whole document for compression. This avoids
// injecting implicit html/body/tbody elements or normalizing raw scripts and entities.
export function minifyHtml(source: string) {
  const document = /^\s*(?:<!--[\s\S]*?-->\s*)*<(?:!doctype\b|html\b|head\b|body\b)/iu.test(source);
  const root = (document ? parse : parseFragment)(source, { sourceCodeLocationInfo: true });
  const changes: { start: number; end: number; replacement: string }[] = [];
  const pending: Tree.ParentNode[] = [root];
  const isBlock = (node?: Tree.ChildNode) => node && "tagName" in node && block.has(node.tagName);
  while (pending.length) {
    const parent = pending.pop()!;
    const children = parent.childNodes;
    for (const [i, node] of children.entries()) {
      const loc = node.sourceCodeLocation;
      if ("tagName" in node) {
        if (node.namespaceURI !== "http://www.w3.org/1999/xhtml") continue;
        const tag = node.sourceCodeLocation?.startTag;
        if (tag) {
          const original = source.slice(tag.startOffset, tag.endOffset);
          const compact = original.replace(/"[^"]*"|'[^']*'|[\t\n\r\f ]+/gu, (part, index) => {
            if (part[0] === '"' || part[0] === "'") return part;
            const next = original[index + part.length];
            return next === ">" || next === "=" || original[index - 1] === "=" ? "" : " ";
          });
          if (compact !== original) changes.push({ start: tag.startOffset, end: tag.endOffset, replacement: compact });
        }
        if (!preserveSpace.has(node.tagName)) pending.push("content" in node ? (node as Tree.Template).content : node);
      } else if (loc && node.nodeName === "#comment" && !/^\s*(?:!|\[if|<!\[endif|#)/iu.test(node.data)) {
        changes.push({ start: loc.startOffset, end: loc.endOffset, replacement: "" });
      } else if (loc && node.nodeName === "#text") {
        const original = source.slice(loc.startOffset, loc.endOffset);
        const compact = original.replace(/[\t\n\r\f ]+/gu, " ");
        const boundary = (i === 0 || isBlock(children[i - 1])) && (i + 1 === children.length || isBlock(children[i + 1]));
        const replacement = compact === " " && boundary && (children.length > 1 || parent === root) ? "" : compact;
        if (replacement !== original) changes.push({ start: loc.startOffset, end: loc.endOffset, replacement });
      }
    }
  }
  let end = 0;
  const parts: string[] = [];
  for (const change of changes.sort((a, b) => a.start - b.start)) {
    if (change.start < end) continue;
    parts.push(source.slice(end, change.start), change.replacement);
    end = change.end;
  }
  return parts.join("") + source.slice(end);
}

const previewTags = new Set([...block, "a", "abbr", "b", "bdi", "bdo", "br", "caption", "cite", "code", "col", "colgroup",
  "data", "del", "details", "em", "fieldset", "i", "img", "ins", "kbd", "label", "legend", "mark", "q", "s", "samp",
  "small", "span", "strong", "sub", "summary", "sup", "time", "u", "var", "wbr"]);
const previewAttrs = new Set(["alt", "dir", "lang", "title", "colspan", "rowspan", "start", "open"]);
const presentation = /^(?:color|background-color|text-align|font-weight|font-style|text-decoration|text-transform|white-space)\s*:\s*(?:[a-z-]+|[1-9]00|#[\da-f]{3,8})$/iu;

// Only passive HTML reaches srcdoc. The parser runs in a worker, so even transient
// resource-bearing DOM nodes are never constructed in the browser document.
export function previewHtml(source: string): string | undefined {
  if (source.length > previewLimit) return undefined;
  const document = parse(source);
  const root = document.childNodes.find((node): node is Tree.Element => "tagName" in node && node.tagName === "html");
  const body = root?.childNodes.find((node): node is Tree.Element => "tagName" in node && node.tagName === "body");
  if (!body) return "";
  let count = 0;
  function clean(parent: Tree.Element, depth: number): boolean {
    if (depth > 48) return false;
    const children: Tree.ChildNode[] = [];
    for (const node of parent.childNodes) {
      if (++count > 2000) return false;
      if (node.nodeName === "#text") children.push(node);
      else if ("tagName" in node && node.namespaceURI === "http://www.w3.org/1999/xhtml" && previewTags.has(node.tagName)) {
        if (node.tagName === "form") node.tagName = node.nodeName = "div";
        node.attrs = node.attrs.filter((attr) => {
          if (attr.name !== "style") return previewAttrs.has(attr.name);
          attr.value = attr.value.split(";").map((s) => s.trim()).filter((s) => presentation.test(s)).join(";");
          return !!attr.value;
        });
        if (!clean(node, depth + 1)) return false;
        children.push(node);
      }
    }
    parent.childNodes = children;
    return true;
  }
  if (!clean(body, 0)) return undefined;
  const safe = serialize(body);
  return safe.length <= previewLimit ? safe : undefined;
}

export function decodeEntities(source: string) {
  // Escape literal opening brackets first. Even tag-shaped text must remain text.
  const fragment = parseFragment(source.replaceAll("<", "&lt;").replaceAll("\r", "&#13;"));
  return fragment.childNodes.map((node) => "value" in node ? node.value : "").join("");
}
