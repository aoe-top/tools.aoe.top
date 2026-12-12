import type { JsonNode } from "./model.ts";

// Consume the already validated token stream so numbers, key order, duplicate keys
// and escape sequences stay exactly as entered. Bound the tree independently of export.
export function jsonTree(tokens: string[]) {
  const stack: JsonNode[] = [];
  let root: JsonNode | undefined;
  let key: string | undefined;
  let nodes = 0;
  let length = 0;
  for (let i = 0; i < tokens.length; i++) {
    const value = tokens[i];
    if (value === "}" || value === "]") {
      stack.pop();
      continue;
    }
    if (value === "," || value === ":") continue;
    if (tokens[i + 1] === ":") {
      key = value;
      continue;
    }
    length += (key?.length ?? 0) + value.length;
    if (++nodes > 1000 || stack.length > 40 || length > 60_000) return { tree: root, treeTruncated: true };
    const parent = stack.at(-1);
    const node: JsonNode = { value, key: key ?? (parent ? String(parent.children!.length) : undefined) };
    key = undefined;
    if (parent) parent.children!.push(node);
    else root = node;
    if (value === "{" || value === "[") {
      node.children = [];
      stack.push(node);
    }
  }
  return { tree: root };
}
