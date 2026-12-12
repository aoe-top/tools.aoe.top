import type { Token } from "markdown-it";

function inlineText(tokens: Token[]): string {
  const parts: string[] = [];
  for (const token of tokens) {
    switch (token.type) {
      case "text": case "code_inline": parts.push(token.content); break;
      case "hardbreak": case "softbreak": parts.push("\n"); break;
      case "image": parts.push(inlineText(token.children ?? [])); break;
    }
  }
  return parts.join("");
}

export function markdownText(tokens: Token[]) {
  const blocks: string[] = [];
  let row: string[] | undefined;
  for (const token of tokens) {
    switch (token.type) {
      case "inline": (row ?? blocks).push(inlineText(token.children ?? [])); break;
      case "code_block": case "fence": blocks.push(token.content.replace(/\n$/u, "")); break;
      case "tr_open": row = []; break;
      case "tr_close": blocks.push(row?.join("\t") ?? ""); row = undefined; break;
    }
  }
  return blocks.join("\n");
}
