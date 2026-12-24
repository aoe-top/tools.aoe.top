import { Download, FileImage, ImagePlus, Settings2, ShieldCheck, X } from "lucide-react";
import { cloneElement, useEffect, useId, useRef, useState, type ReactElement, type ReactNode } from "react";
import { extensions, imageFormats, type ImageFormat } from "./canvas";
import { ImageError, imageTypes, inspect, packageResults, TargetMissed, type Result, type Source, type TargetReport } from "./image-core";
import { fill, type ImageMessage, type ImageTranslate } from "./image-messages";
import { MediaError, useBlobUrl } from "./shared";

export type Entry = { id: number; file: File; source?: Source; issue?: ImageMessage; result?: Result; failure?: ImageMessage;
  miss?: TargetReport };
type Activity = { completed: number; total: number; packaging?: boolean };

export function errorKey(error: unknown, fallback: ImageMessage = "invalidData"): ImageMessage {
  if (error instanceof ImageError) return error.key;
  if (error instanceof MediaError) return error.messageKey;
  return fallback;
}

export function useQueue(multiple: boolean) {
  const [files, setFiles] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<number>();
  const [reading, setReading] = useState(false);
  const [activity, setActivity] = useState<Activity>();
  const [archive, setArchive] = useState<Blob>();
  const [notice, setNotice] = useState<ImageMessage>();
  const id = useRef(0);
  const inputTask = useRef<AbortController | null>(null);
  const workTask = useRef<AbortController | null>(null);
  const active = files.find((entry) => entry.id === selected) ?? files[0];
  const results = files.flatMap((entry) => entry.result ? [entry.result] : []);

  useEffect(() => () => {
    inputTask.current?.abort();
    workTask.current?.abort();
  }, []);

  function update(id: number, changes: Partial<Entry>) {
    setFiles((current) => current.map((entry) => entry.id === id ? { ...entry, ...changes } : entry));
  }

  async function add(incoming: File[]) {
    if (!incoming.length || inputTask.current || workTask.current) return;
    const controller = new AbortController();
    inputTask.current = controller;
    const created = (multiple ? incoming : incoming.slice(0, 1)).map((file) => ({ file, id: ++id.current }));
    setFiles((current) => multiple ? [...current, ...created] : created);
    if (!multiple || !active) setSelected(created[0].id);
    setNotice(undefined);
    setArchive(undefined);
    setReading(true);
    try {
      for (const entry of created) {
        try {
          const source = await inspect(entry.file, controller.signal);
          if (!controller.signal.aborted) update(entry.id, { source });
        } catch (error) {
          if (!controller.signal.aborted) update(entry.id, { issue: errorKey(error, "invalidImage") });
        }
        if (controller.signal.aborted) break;
      }
    } finally {
      if (inputTask.current === controller) {
        inputTask.current = null;
        setReading(false);
      }
    }
  }

  function remove(id?: number) {
    setFiles((current) => id === undefined ? [] : current.filter((entry) => entry.id !== id));
    setArchive(undefined);
    setNotice(undefined);
  }

  function clearResults() {
    setFiles((current) => current.map((entry) => ({ ...entry, result: undefined, failure: undefined, miss: undefined })));
    setArchive(undefined);
    setNotice(undefined);
  }

  /** Runs `transform` on every readable file and resolves to the number of results. */
  async function run(transform: (source: Source, signal: AbortSignal) => Promise<Result>) {
    const sources = files.filter((entry): entry is Entry & { source: Source } => Boolean(entry.source));
    if (!sources.length || inputTask.current || workTask.current) return 0;
    let made = 0;
    const controller = new AbortController();
    workTask.current = controller;
    clearResults();
    setActivity({ completed: 0, total: sources.length });
    try {
      for (const [index, entry] of sources.entries()) {
        // Let the browser paint progress and dispatch cancellation before the next canvas job.
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (controller.signal.aborted) break;
        try {
          const result = await transform(entry.source, controller.signal);
          if (!controller.signal.aborted) {
            update(entry.id, { result });
            made++;
          }
        } catch (error) {
          if (!controller.signal.aborted) {
            update(entry.id, { failure: errorKey(error), miss: error instanceof TargetMissed ? error.report : undefined });
          }
        }
        if (!controller.signal.aborted) setActivity({ completed: index + 1, total: sources.length });
      }
    } finally {
      workTask.current = null;
      setActivity(undefined);
    }
    return controller.signal.aborted ? 0 : made;
  }

  async function pack() {
    if (results.length < 2 || workTask.current || inputTask.current) return undefined;
    const controller = new AbortController();
    workTask.current = controller;
    setNotice(undefined);
    setActivity({ completed: 0, total: results.length, packaging: true });
    try {
      const blob = await packageResults(results, controller.signal);
      if (!controller.signal.aborted) {
        setArchive(blob);
        return blob;
      }
    } catch (error) {
      if (!controller.signal.aborted) setNotice(errorKey(error));
    } finally {
      workTask.current = null;
      setActivity(undefined);
    }
  }

  function cancel() {
    workTask.current?.abort();
    if (inputTask.current) {
      inputTask.current.abort();
      inputTask.current = null;
      setFiles((current) => current.filter((entry) => entry.source || entry.issue));
      setReading(false);
    }
    setNotice("canceled");
  }

  return { files, active, setSelected, add, remove, clearResults, run, activity, reading,
    busy: Boolean(activity || reading), results, pack, archive, cancel, notice };
}

export type Queue = ReturnType<typeof useQueue>;

export function Layout({ t, main, children }: { t: ImageTranslate; main: ReactNode; children: ReactNode }) {
  return <div className="xm-image">
    <div className="xm-image-privacy"><ShieldCheck size={16} strokeWidth={1.8} />{t("local")}</div>
    <div className="xm-image-layout">
      <div className="xm-image-main">{main}</div>
      <section className="xm-image-settings" aria-label={t("settings")}>
        <h2><Settings2 size={19} strokeWidth={1.8} />{t("settings")}</h2>
        {children}
      </section>
    </div>
  </div>;
}

export function DropZone({ t, onFiles, multiple, disabled }: {
  t: ImageTranslate; onFiles: (files: File[]) => void; multiple: boolean; disabled: boolean;
}) {
  const id = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [depth, setDepth] = useState(0);
  return <div className="xm-image-drop" data-dragging={depth > 0 || undefined}
    onDragEnter={(event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      if (!disabled) setDepth((value) => value + 1);
    }}
    onDragOver={(event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    }}
    onDragLeave={() => setDepth((value) => Math.max(0, value - 1))}
    onDrop={(event) => {
      event.preventDefault();
      setDepth(0);
      if (!disabled) onFiles(Array.from(event.dataTransfer.files));
    }}>
    <span className="xm-image-drop-icon"><ImagePlus size={23} strokeWidth={1.8} /></span>
    <div><strong>{t("drop")}</strong><p className="xm-image-note" id={id}>{t("supported")}</p></div>
    <input ref={picker} type="file" accept={imageTypes} multiple={multiple} disabled={disabled} hidden
      aria-label={t("files")} onChange={(event) => {
        onFiles(Array.from(event.currentTarget.files ?? []));
        event.currentTarget.value = "";
      }} />
    <button type="button" disabled={disabled} aria-describedby={id} onClick={() => picker.current?.click()}>{t("choose")}</button>
  </div>;
}

export function sizeLabel(bytes: number, lang: string) {
  const multiple = bytes >= 1024 ** 2 ? 1024 ** 2 : bytes >= 1024 ? 1024 : 1;
  const number = new Intl.NumberFormat(lang === "jp" ? "ja" : lang, { maximumFractionDigits: 1 });
  return `${number.format(bytes / multiple)} ${multiple === 1 ? "B" : multiple === 1024 ? "KB" : "MB"}`;
}

export function formatLabel(format: string) {
  const name = extensions[format as ImageFormat] ?? format.split("/")[1];
  return name?.toUpperCase() ?? "";
}

export function localeOf(lang: string) {
  return lang === "jp" ? "ja" : lang;
}

/** Per-image summary of a target-size run, with exact byte counts. */
export function targetLines(report: TargetReport, t: ImageTranslate, lang: string, reached = true) {
  const number = new Intl.NumberFormat(localeOf(lang));
  const size = `${report.size.width} × ${report.size.height}`;
  const values = { bytes: number.format(report.bytes), quality: report.quality, size };
  if (!reached) return [fill(t("targetMissed"), values)];
  const lines = [`${fill(t("targetResult"), values)} · ${report.resized ? fill(t("targetResized"), values) : t("targetKept")}`];
  if (report.alreadyUnder) {
    lines.push(fill(t(report.bytes > report.sourceBytes ? "targetLarger" : "targetAlready"), { bytes: number.format(report.sourceBytes) }));
  }
  return lines;
}

/** Exact byte count, for target mode, where "KB" means 1,000 bytes while sizeLabel divides by 1,024. */
export function bytesLabel(bytes: number, t: ImageTranslate, lang: string) {
  return fill(t("bytes"), { bytes: new Intl.NumberFormat(localeOf(lang)).format(bytes) });
}

export function FileQueue({ queue, t, lang, exact, onDownload }: {
  queue: Queue; t: ImageTranslate; lang: string; exact?: boolean; onDownload?: (result: Result) => void;
}) {
  if (!queue.files.length) return null;
  return <div className="xm-image-file-list">
    <div className="xm-image-row xm-image-list-header">
      <strong>{t("files")} ({queue.files.length})</strong>
      {queue.files.length > 1 && <button type="button" disabled={queue.busy} onClick={() => queue.remove()}>{t("clearFiles")}</button>}
    </div>
    <ul aria-label={t("files")}>
      {queue.files.map((entry) => <li key={entry.id}>
        <button type="button" className="xm-image-file" aria-pressed={entry.id === queue.active?.id}
          onClick={() => queue.setSelected(entry.id)}>
          <FileImage size={18} />
          <span><strong>{entry.file.name}</strong><small>{entry.source && `${formatLabel(entry.source.format)} · `}
            {exact ? bytesLabel(entry.file.size, t, lang) : sizeLabel(entry.file.size, lang)}{entry.source && ` · ${entry.source.width} × ${entry.source.height}`}</small></span>
        </button>
        {entry.result && <DownloadLink result={entry.result} t={t} compact
          onClick={onDownload && (() => onDownload(entry.result!))} />}
        <button className="xm-image-icon-button" type="button" disabled={queue.busy}
          aria-label={`${t("remove")} ${entry.file.name}`} onClick={() => queue.remove(entry.id)}><X size={18} /></button>
        {entry.result?.target && targetLines(entry.result.target, t, lang).map((line) => <p key={line} className="xm-image-note">{line}</p>)}
        {(entry.issue || entry.failure) && <p className="xm-image-error" role="alert">
          {entry.miss ? targetLines(entry.miss, t, lang, false)[0] : t((entry.issue ?? entry.failure)!)}</p>}
      </li>)}
    </ul>
  </div>;
}

export function Preview({ title, blob, format, size, lang, accent, change, label }: {
  title: string; blob: Blob; format: string; size: { width: number; height: number }; lang: string;
  accent?: boolean; change?: number; label?: string;
}) {
  const url = useBlobUrl(blob);
  return <figure className="xm-image-preview" data-result={accent || undefined}>
    <figcaption className="xm-image-row"><strong>{title}</strong><span className="xm-image-format">{formatLabel(format)}</span></figcaption>
    {url && <img className="xm-image-preview-photo" src={url} alt={title} />}
    <div className="xm-image-row"><strong>{label ?? sizeLabel(blob.size, lang)} {change !== undefined && <small>
      ({new Intl.NumberFormat(lang === "jp" ? "ja" : lang, { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 1 }).format(change)})
    </small>}</strong><small>{size.width} × {size.height}</small></div>
  </figure>;
}

export function DownloadLink({ result, t, compact, label, onClick }: {
  result: Pick<Result, "blob" | "name">; t: ImageTranslate; compact?: boolean; label?: ImageMessage; onClick?: () => void;
}) {
  const url = useBlobUrl(result.blob);
  return url && <a className={compact ? "xm-image-icon-button" : "xm-image-button"} href={url} download={result.name} onClick={onClick}
    aria-label={`${t(label ?? "download")} ${result.name}`} title={result.name}><Download size={17} />
    {!compact && t(label ?? "download")}</a>;
}

export function Field({ label, children }: { label: string; children: ReactElement<{ "aria-labelledby"?: string }> }) {
  const id = useId();
  return <label className="xm-image-field"><span id={id}>{label}</span>
    {cloneElement(children, { "aria-labelledby": id })}</label>;
}

export function Range({ label, value, onChange, disabled, ends }: {
  label: string; value: number; onChange: (value: number) => void; disabled?: boolean; ends?: [string, string];
}) {
  return <div className="xm-image-range">
    <label className="xm-image-field"><span className="xm-image-row">{label}<output>{value}%</output></span>
      <input aria-label={label} type="range" min="0" max="100" value={value} disabled={disabled}
        onChange={(event) => onChange(Number(event.currentTarget.value))} />
    </label>
    {ends && <div className="xm-image-row xm-image-note"><span>{ends[0]}</span><span>{ends[1]}</span></div>}
  </div>;
}

export function FormatField({ format, onChange, t, same, unavailable }: {
  format: ImageFormat | "original"; onChange: (value: ImageFormat | "original") => void; t: ImageTranslate; same?: boolean;
  unavailable?: readonly ImageFormat[];
}) {
  return <Field label={t("format")}><select value={format} onChange={(event) => onChange(event.currentTarget.value as ImageFormat | "original")}>
    {same && <option value="original">{t("sameFormat")}</option>}
    {imageFormats.map((value) => <option key={value} value={value} disabled={unavailable?.includes(value)}>{formatLabel(value)}</option>)}
  </select></Field>;
}

export function Status({ queue, t }: { queue: Queue; t: ImageTranslate }) {
  const { activity } = queue;
  return <>
    {queue.busy && <div className="xm-image-status">
      <div className="xm-image-row"><span role="status">{t("working")} {activity && !activity.packaging &&
        `${activity.completed} / ${activity.total}`}</span><button type="button" onClick={queue.cancel}>{t("cancel")}</button></div>
      <progress aria-label={t("working")} value={activity && !activity.packaging ? activity.completed : undefined} max={activity?.total ?? 1} />
    </div>}
    {queue.notice && <p className={queue.notice === "canceled" ? "xm-image-note" : "xm-image-error"} role="status">{t(queue.notice)}</p>}
  </>;
}

export function Batch({ queue, t, name, onDownload }: {
  queue: Queue; t: ImageTranslate; name: string; onDownload?: (count: number) => void;
}) {
  if (queue.results.length < 2) return null;
  return <button disabled={queue.busy} type="button" onClick={async () => {
    const archive = queue.archive ?? await queue.pack();
    if (!archive) return;
    const url = URL.createObjectURL(archive);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}.zip`;
    document.body.append(link);
    link.click();
    link.remove();
    onDownload?.(queue.results.length);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }}><Download size={17} />{t("batch")}</button>;
}

export function CopyValue({ value, t }: { value: string; t: ImageTranslate }) {
  const [feedback, setFeedback] = useState<{ value: string; message: "copied" | "copyError" }>();
  return <div className="xm-image-row xm-image-copy">
    <button type="button" onClick={async () => {
      try {
        await navigator.clipboard.writeText(value);
        setFeedback({ value, message: "copied" });
      } catch {
        setFeedback({ value, message: "copyError" });
      }
    }}>{t("copy")}</button>
    <span aria-live="polite" className="xm-image-note">{feedback?.value === value ? t(feedback.message) : ""}</span>
  </div>;
}
