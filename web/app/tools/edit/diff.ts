import { createTwoFilesPatch, diffChars, diffLines } from "diff";
import { EditError, displayLimit, type CharSegment, type DiffLine, type DiffRow, type Result } from "./model.ts";

const rowLimit = 1000;
const lineLimit = 1000;

function patch(before: string, after: string) {
  const output = createTwoFilesPatch("before", "after", before, after, undefined, undefined, { timeout: 1200 });
  if (output === undefined) throw new EditError("timeout");
  return output;
}

export function compareCharacters(before: string, after: string, ignoreWhitespace: boolean): Result {
  function normalize(text: string) {
    const lines = text.replace(/\r\n?/gu, "\n");
    return ignoreWhitespace ? lines.split("\n").map((line) => line.trim()).join("\n") : lines;
  }
  const changes = diffChars(normalize(before), normalize(after), { timeout: 1200 });
  if (!changes) throw new EditError("timeout");
  const segments: CharSegment[] = [];
  let group = 0;
  let added = 0;
  let removed = 0;
  let inChange = false;
  let remaining = displayLimit;
  let diffTruncated = false;
  for (const change of changes) {
    const kind = change.added ? "added" : change.removed ? "removed" : "same";
    if (kind === "added") added += change.count;
    if (kind === "removed") removed += change.count;
    if (kind !== "same" && !inChange) group++;
    inChange = kind !== "same";
    if (segments.length >= rowLimit || remaining <= 0) {
      diffTruncated = true;
      continue;
    }
    // Keep both ends of long shared context, including late edits in large files.
    const limit = Math.min(remaining, !inChange && before.length + after.length > displayLimit ? 400 : displayLimit);
    let value = change.value;
    if (value.length > limit) {
      const prefix = Math.floor(limit / 2);
      value = value.slice(0, prefix).replace(/[\ud800-\udbff]$/u, "") + "…" +
        value.slice(prefix - limit).replace(/^[\udc00-\udfff]/u, "");
      diffTruncated = true;
    }
    remaining -= value.length;
    segments.push({ kind, value, group: inChange ? group : undefined });
  }
  return { segments, output: patch(before, after), metrics: { added, removed }, identical: group === 0, diffTruncated };
}

export function compareLines(before: string, after: string, ignoreWhitespace: boolean): Result {
  if (before === after) return { identical: true, metrics: { added: 0, removed: 0 } };

  const beforeLines = before.replace(/\r\n?/gu, "\n");
  const afterLines = after.replace(/\r\n?/gu, "\n");
  const segments = diffLines(beforeLines, afterLines, { timeout: 1200, ignoreWhitespace });
  if (!segments) throw new EditError("timeout");

  const beforePreview = beforeLines.split("\n");
  const afterPreview = afterLines.split("\n");
  const rows: DiffRow[] = [];
  let added = 0;
  let removed = 0;
  let left = 0;
  let right = 0;
  let group = 0;
  let pendingBefore: DiffLine[] = [];
  let pendingAfter: DiffLine[] = [];
  let diffTruncated = false;

  const line = (number: number, value: string): DiffLine => {
    if (value.length > lineLimit) diffTruncated = true;
    return { number, value: value.slice(0, lineLimit) + (value.length > lineLimit ? "…" : "") };
  };
  function flushChanges() {
    if (!pendingBefore.length && !pendingAfter.length) return;
    group++;
    const total = Math.max(pendingBefore.length, pendingAfter.length);
    for (let i = 0; i < total && rows.length < rowLimit; i++) {
      rows.push({ before: pendingBefore[i], after: pendingAfter[i], group });
    }
    pendingBefore = [];
    pendingAfter = [];
  }

  for (const segment of segments) {
    const count = segment.count ?? 0;
    if (segment.added) added += count;
    if (segment.removed) removed += count;
    if (!segment.added && !segment.removed) flushChanges();

    const remaining = rowLimit - rows.length;
    const unchanged = !segment.added && !segment.removed;
    const context = unchanged && beforePreview.length + afterPreview.length > rowLimit ? 6 : count;
    const visible = Math.min(remaining, count, context);
    if (count > visible) diffTruncated = true;
    if (segment.removed) {
      pendingBefore = beforePreview.slice(left, left + visible).map((value, i) => line(left + i + 1, value));
    } else if (segment.added) {
      pendingAfter = afterPreview.slice(right, right + visible).map((value, i) => line(right + i + 1, value));
    } else {
      for (let i = 0; i < visible; i++) {
        const index = i < Math.ceil(visible / 2) ? i : count - visible + i;
        rows.push({
          before: line(left + index + 1, beforePreview[left + index]),
          after: line(right + index + 1, afterPreview[right + index]),
        });
      }
    }
    if (!segment.added) left += count;
    if (!segment.removed) right += count;
  }
  flushChanges();

  return { rows, output: patch(before, after), metrics: { added, removed }, identical: added === 0 && removed === 0, diffTruncated };
}
