import { categoryOf, groups, ids } from "./registry.ts";

// Ordered related tools per tool id, shown in the "Related tools" block of each tool page and its
// variant pages. Tools missing here keep the default: the first five other tools of the category.
export const related: Readonly<Record<string, readonly string[]>> = {};

export function relatedTo(id: string): string[] {
  const list = [...new Set(related[id] ?? [])].filter(
    (k) => k !== id && ids.includes(k),
  );
  return list.length
    ? list
    : groups[categoryOf(id)].filter((k) => k !== id).slice(0, 5);
}
