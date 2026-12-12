import { ArrowDown, ArrowUp, Copy, Download, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Message, Translate } from "./i18n";

export class MediaError extends Error {
  constructor(readonly messageKey: Message) {
    super(messageKey);
  }
}

export function check(condition: unknown, message: Message = "invalidData"): asserts condition {
  if (!condition) throw new MediaError(message);
}

export type Output = { blob: Blob; name: string; text?: string; preview?: boolean; detail?: string };
export type Operation = ReturnType<typeof useOperation>;

export function useOperation() {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Output | null>(null);
  const [error, setError] = useState<Message>();
  const lock = useRef(false);

  function clear() {
    setError(undefined);
    setResult(null);
  }

  async function run(work: () => Promise<Output> | Output, fallback: Message = "invalidData") {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    clear();
    try {
      setResult(await work());
    } catch (err) {
      setError(err instanceof MediaError ? err.messageKey : fallback);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return { busy, result, error, clear, run };
}

export function useBlobUrl(blob: Blob | null | undefined) {
  const [entry, setEntry] = useState<{ blob: Blob; url: string }>();
  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setEntry({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return entry?.blob === blob ? entry?.url : undefined;
}

export function binaryBlob(bytes: Uint8Array, type: string) {
  return new Blob([Uint8Array.from(bytes)], { type });
}

export function baseName(name: string) {
  return name.replace(/\.[^.]+$/, "") || "output";
}

export function archiveName(name: string) {
  return name.replace(/[/\\\u0000-\u001f\u007f<>:"|?*]/g, "_").replace(/^\.+|[. ]+$/g, "") || "output";
}

export async function zipFiles(files: { name: string; bytes: Uint8Array }[]) {
  const { zip } = await import("fflate");
  return new Promise<Blob>((resolve, reject) => {
    const entries = Object.fromEntries(files.map(({ name, bytes }) => [name, bytes]));
    zip(entries, { level: 0 }, (error, bytes) => {
      if (error) reject(error);
      else resolve(binaryBlob(bytes, "application/zip"));
    });
  });
}

export function FileField({ t, accept, multiple, onFiles }: {
  t: Translate; accept: string; multiple?: boolean; onFiles: (files: File[]) => void;
}) {
  return <label className="media-field">{t(multiple ? "files" : "file")}
    <input type="file" accept={accept} multiple={multiple} onChange={(event) => {
      const files = Array.from(event.currentTarget.files ?? []);
      onFiles(files);
      if (multiple) event.currentTarget.value = "";
    }} />
  </label>;
}

export function FileList({ files, onChange, t }: { files: File[]; onChange: (files: File[]) => void; t: Translate }) {
  function move(index: number, offset: number) {
    const updated = [...files];
    [updated[index], updated[index + offset]] = [updated[index + offset], updated[index]];
    onChange(updated);
  }

  if (!files.length) return null;
  return <ol className="media-files">
    {files.map((file, index) => <li key={index}>
      <span>{file.name}</span>
      <div className="media-file-actions">
        <button type="button" disabled={!index} onClick={() => move(index, -1)} aria-label={t("up")} title={t("up")}><ArrowUp size={16} /></button>
        <button type="button" disabled={index === files.length - 1} onClick={() => move(index, 1)} aria-label={t("down")} title={t("down")}><ArrowDown size={16} /></button>
        <button type="button" onClick={() => onChange(files.filter((_, i) => i !== index))} aria-label={t("remove")} title={t("remove")}><X size={16} /></button>
      </div>
    </li>)}
  </ol>;
}

export function CopyButton({ value, t }: { value: string; t: Translate }) {
  const [feedback, setFeedback] = useState<{ value: string; message: Message }>();
  const message = feedback?.value === value ? feedback.message : undefined;
  return <div className="row">
    <button type="button" className="media-icon-text" onClick={async () => {
      try {
        await navigator.clipboard.writeText(value);
        setFeedback({ value, message: "copied" });
      } catch {
        setFeedback({ value, message: "copyError" });
      }
    }}><Copy size={16} />{t("copy")}</button>
    <span role="status" className={message === "copyError" ? "error" : "muted"}>{message ? t(message) : ""}</span>
  </div>;
}

export function Results({ operation, t }: { operation: Operation; t: Translate }) {
  const { error, result } = operation;
  const url = useBlobUrl(result?.blob);
  return <>
    {error && <p className="error" role="alert">{t(error)}</p>}
    {result && url && <div className="output stack">
      {result.preview && <img className="media-preview" src={url} alt={t("result")} />}
      {result.text !== undefined && <label className="media-field">{t("result")}
        <textarea readOnly rows={8} value={result.text} />
      </label>}
      {result.detail && <small className="muted">{result.detail}</small>}
      <div className="row">
        <a className="media-download media-icon-text" href={url} download={result.name}><Download size={16} />{t("download")}: {result.name}</a>
        {result.text !== undefined && <CopyButton value={result.text} t={t} />}
      </div>
    </div>}
  </>;
}

export function ToolForm({ t, operation, label = "run", blocked, onRun, children }: {
  t: Translate; operation: Operation; label?: Message; blocked?: boolean; onRun: () => void; children: ReactNode;
}) {
  return <>
    <form className="media-form" onSubmit={(event) => {
      event.preventDefault();
      if (!blocked && !operation.busy) onRun();
    }} aria-busy={operation.busy}>
      <fieldset className="media-fields stack" disabled={operation.busy}>
        {children}
        <div className="row"><button type="submit" className="primary" disabled={blocked}>
          {t(operation.busy ? "working" : label)}
        </button></div>
      </fieldset>
    </form>
    <Results operation={operation} t={t} />
  </>;
}
