import { entryOf, ids } from "./registry.ts";

// Product events. NEVER pass file contents, file names, passwords, keys, input or output text,
// URLs the user typed, or anything else the user entered: only the coarse fields below.
// Nothing is sent until components/privacy.tsx loads Google Analytics after consent and calls
// setSender(). Pages without analytics (sensitive tools, PDF, image, JSON) never get a sender.
export type TrackEvent = "tool_use" | "tool_success" | "download" | "copy";
export type SizeBucket =
  "<100KB" | "100KB-1MB" | "1-10MB" | "10-50MB" | ">50MB";
export type TrackProps = {
  /** Registry tool id. */
  tool: string;
  /** Variant slug when the event happens on /tools/{tool}/{variant}. */
  variant?: string;
  /** Output format as a lowercase extension or short id, e.g. "png", "csv", "sha256". */
  format?: string;
  /** Input format, same rule as format. */
  from?: string;
  /** Number of files or items processed; clean() sends the lower bound of its range. */
  count?: number;
  /** Total input size, bucketed with sizeBucket(). */
  size?: SizeBucket;
};

const buckets: [number, SizeBucket][] = [
  [100 * 1024, "<100KB"],
  [1024 * 1024, "100KB-1MB"],
  [10 * 1024 * 1024, "1-10MB"],
  [50 * 1024 * 1024, "10-50MB"],
];
export function sizeBucket(bytes: number): SizeBucket {
  return buckets.find(([max]) => bytes < max)?.[1] ?? ">50MB";
}

// Starts with a letter, so a number the user typed can never pass as a format.
const code = /^[a-z][a-z0-9-]{0,15}$/;
// count is sent as the lower bound of its range: 0, 1, 2–5, 6–20, 21–100, more than 100.
const counts = [101, 21, 6, 2, 1, 0];
/** Keeps only the allowed fields with safe values, so a careless call cannot leak user data. */
export function clean(props: TrackProps): TrackProps | null {
  if (!ids.includes(props.tool)) return null;
  const out: TrackProps = { tool: props.tool };
  if (props.variant && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(props.variant))
    out.variant = props.variant;
  if (props.format && code.test(props.format)) out.format = props.format;
  if (props.from && code.test(props.from)) out.from = props.from;
  if (Number.isInteger(props.count) && props.count! >= 0)
    out.count = counts.find((low) => props.count! >= low);
  if (buckets.some(([, b]) => b === props.size) || props.size === ">50MB")
    out.size = props.size;
  return out;
}

const events: readonly TrackEvent[] = [
  "tool_use",
  "tool_success",
  "download",
  "copy",
];
export type Sender = (event: TrackEvent, params: TrackProps) => void;
let sender: Sender | null = null;
/** Called by privacy.tsx once analytics consent is granted; null stops sending. */
export function setSender(next: Sender | null) {
  sender = next;
}
/** Variant slug of the current /{lang}/tools/{tool}/{variant} page when the manifest has it. */
function pathVariant(tool: string) {
  const [, , part, id, variant] =
    globalThis.location?.pathname.split("/") ?? [];
  return part === "tools" && id === tool && variant && entryOf(tool, variant)
    ? variant
    : undefined;
}

export function track(event: TrackEvent, props: TrackProps): void {
  if (!sender || !events.includes(event)) return;
  const data = clean({ ...props, variant: pathVariant(props.tool) });
  if (data) sender(event, data);
}
