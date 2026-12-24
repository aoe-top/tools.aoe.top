import { ids } from "./registry.ts";

// Product events. NEVER pass file contents, file names, passwords, keys, input or output text,
// URLs the user typed, or anything else the user entered: only the coarse fields below.
// track() is a no-op until it is wired to the existing consent logic in components/privacy.tsx.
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
  /** Number of files or items processed. */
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

const code = /^[a-z0-9-]{1,16}$/;
/** Keeps only the allowed fields with safe values, so a careless call cannot leak user data. */
export function clean(props: TrackProps): TrackProps | null {
  if (!ids.includes(props.tool)) return null;
  const out: TrackProps = { tool: props.tool };
  if (props.variant && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(props.variant))
    out.variant = props.variant;
  if (props.format && code.test(props.format)) out.format = props.format;
  if (props.from && code.test(props.from)) out.from = props.from;
  if (
    Number.isInteger(props.count) &&
    props.count! >= 0 &&
    props.count! <= 10000
  )
    out.count = props.count;
  if (buckets.some(([, b]) => b === props.size) || props.size === ">50MB")
    out.size = props.size;
  return out;
}

export function track(event: TrackEvent, props: TrackProps): void {
  const data = clean(props);
  if (!data) return;
  // shortcut: no sender yet; the next round sends `event` and `data` only after consent.
  void event;
}
