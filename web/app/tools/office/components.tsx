import {
  ArrowDown, ArrowUp, CircleAlert, CloudUpload, Copy, Download, FileArchive, FileImage, FileText,
  GripVertical, RotateCw, Settings2, X,
} from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useBlobUrl, zipFiles } from "../media/shared";
import { imageMimes } from "./model";
import type { OfficeFailure, OfficeOutput, PageSelection, ToolId } from "./model";
import type { T } from "./i18n";

export type Entry = { key: number; file: File; pages?: number; bad?: boolean };

export function moveItem<T>(items: T[], from: number, to: number) {
  const updated = [...items];
  const [item] = updated.splice(from, 1);
  if (item !== undefined) updated.splice(to, 0, item);
  return updated;
}

function readableSize(size: number, locale: string) {
  const unit = size < 1024 ? "B" : size < 1048576 ? "KB" : "MB";
  const divisor = unit === "B" ? 1 : unit === "KB" ? 1024 : 1048576;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: unit === "B" ? 0 : 1 }).format(size / divisor)} ${unit}`;
}

export function FilePicker({ id, t, multiple, exts, onFiles }: {
  id: ToolId; t: T; multiple: boolean; exts: readonly string[]; onFiles: (files: File[]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const depth = useRef(0);
  const [dragging, setDragging] = useState(false);
  return <div className={`office-drop${dragging ? " office-drop-active" : ""}`}
    onDragEnter={(event) => {
      if (event.dataTransfer.types.includes("Files") && !input.current?.matches(":disabled")) {
        event.preventDefault();
        depth.current += 1;
        setDragging(true);
      }
    }}
    onDragOver={(event) => {
      if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    }}
    onDragLeave={(event) => {
      if (event.dataTransfer.types.includes("Files")) depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setDragging(false);
    }}
    onDrop={(event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault();
      depth.current = 0;
      setDragging(false);
      if (!input.current?.matches(":disabled")) onFiles(Array.from(event.dataTransfer.files));
    }}>
    <span className="office-drop-icon"><CloudUpload size={23} strokeWidth={1.8} aria-hidden="true" /></span>
    <div className="office-drop-caption"><strong>{t(id.startsWith("pdf-") ? "dropPdf" : "drop")}</strong>
      <span className="office-note">{exts.map((ext) => ext.toUpperCase()).join(" · ")}</span>
    </div>
    <button type="button" className="office-button" onClick={() => input.current?.click()}>{t(multiple ? "choose" : "fromFile")}</button>
    <input ref={input} type="file" aria-label={t(multiple ? "choose" : "fromFile")} hidden
      accept={[...exts.map((ext) => `.${ext}`), ...(id === "image-pdf" ? imageMimes : [])].join(",")}
      multiple={multiple} onChange={(event) => {
        onFiles(Array.from(event.currentTarget.files ?? []));
        event.currentTarget.value = "";
      }} />
  </div>;
}

function PdfThumbnail({ file, page = 1, active = true }: { file: File; page?: number; active?: boolean }) {
  const [thumb, setThumb] = useState<{ file: File; page: number; blob: Blob }>();
  const cached = thumb?.file === file && thumb.page === page;
  const url = useBlobUrl(cached ? thumb.blob : undefined);
  useEffect(() => {
    if (!active || cached) return;
    const controller = new AbortController();
    // Defer optional thumbnails so a queue of files does not delay the controls.
    const timer = window.setTimeout(async () => {
      try {
        const { withRenderPdf, renderPage } = await import("./pdf-render");
        const blob = await withRenderPdf(file, controller.signal,
          (document) => renderPage(document, page, 1, "image/png", controller.signal, true));
        if (!controller.signal.aborted) setThumb({ file, page, blob });
      } catch {
        // Invalid PDFs retain the document icon and are reported separately.
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [file, page, active, cached]);
  return url ? <img src={url} alt="" draggable={false} /> : <FileText size={18} aria-hidden="true" />;
}

function ImageThumbnail({ file }: { file: File }) {
  const url = useBlobUrl(file);
  const [failed, setFailed] = useState<File>();
  return url && failed !== file
    ? <img src={url} alt="" draggable={false} onError={() => setFailed(file)} />
    : <FileImage size={18} aria-hidden="true" />;
}

function Action({ label, subject, icon, onClick, disabled, remove = false }: {
  label: string; subject: string; icon: ReactNode; onClick: () => void; disabled?: boolean; remove?: boolean;
}) {
  const name = `${label}: ${subject}`;
  return <button type="button" className={`office-icon-button${remove ? " office-remove" : ""}`} aria-label={name}
    title={name} disabled={disabled} onClick={onClick}>{icon}</button>;
}

export function FileList({ id, entries, t, locale, busy, onChange }: {
  id: ToolId; entries: Entry[]; t: T; locale: string; busy: boolean; onChange: (entries: Entry[]) => void;
}) {
  const dragging = useRef<number>(undefined);
  const [target, setTarget] = useState<number>();
  const sortable = id === "pdf-merge" || id === "image-pdf";
  if (!entries.length) return null;
  return <section aria-label={t(sortable ? "order" : "files")}>
    <div className="office-heading">
      <strong>{t(id === "pdf-merge" ? "mergeOrder" : sortable ? "order" : "files")}</strong>
      <span className="office-note">{t("qtyFiles", new Intl.NumberFormat(locale).format(entries.length))}</span>
    </div>
    <ol className="office-list" role="list">
      {entries.map(({ key, file, pages, bad }, index) => <li key={key}
        className={`office-file${target === key ? " office-file-target" : ""}`}
        onDragOver={(event) => {
          if (dragging.current === undefined || busy) return;
          event.preventDefault();
          setTarget(key);
        }}
        onDrop={(event) => {
          if (dragging.current === undefined || busy) return;
          event.preventDefault();
          const from = entries.findIndex((entry) => entry.key === dragging.current);
          if (from !== -1 && from !== index) onChange(moveItem(entries, from, index));
          dragging.current = undefined;
          setTarget(undefined);
        }}>
        {sortable && <span className="office-grip" draggable={!busy} aria-hidden="true"
          onDragStart={(event) => {
            dragging.current = key;
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData("text/plain", String(index + 1));
          }} onDragEnd={() => {
            setTarget(undefined);
            dragging.current = undefined;
          }}><GripVertical size={17} /></span>}
        <span className="office-order" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        <span className="office-thumb">
          {id === "image-pdf" ? <ImageThumbnail file={file} /> :
            id.startsWith("pdf-") && pages && index < 6 ? <PdfThumbnail file={file} active={!busy} /> :
              <FileText size={18} aria-hidden="true" />}
        </span>
        <div className="office-file-details">
          <strong>{file.name}</strong>
          <span className={bad ? "office-error-text" : "office-note"}>
            {bad ? t("invalidPdf") : `${pages ? `${t("qtyPages", new Intl.NumberFormat(locale).format(pages))} · ` : ""}${readableSize(file.size, locale)}`}
          </span>
        </div>
        <div className="office-file-actions">
          {sortable && <>
            <Action label={t("up")} subject={file.name} icon={<ArrowUp aria-hidden="true" />} disabled={index === 0}
              onClick={() => onChange(moveItem(entries, index, index - 1))} />
            <Action label={t("down")} subject={file.name} icon={<ArrowDown aria-hidden="true" />} disabled={index + 1 === entries.length}
              onClick={() => onChange(moveItem(entries, index, index + 1))} />
          </>}
          <Action label={t("remove")} subject={file.name} icon={<X aria-hidden="true" />} remove
            onClick={() => onChange(entries.filter((entry) => entry.key !== key))} />
        </div>
      </li>)}
    </ol>
  </section>;
}

export function PageList({ file, t, locale, pages, onChange, busy }: {
  file: File; t: T; locale: string; pages: PageSelection[]; onChange: (pages: PageSelection[]) => void; busy: boolean;
}) {
  return <ol className="office-list office-pages" role="list" aria-label={t("pageOrder")}>
    {pages.map((page, index) => {
      const title = t("pageNumber", new Intl.NumberFormat(locale).format(page.index + 1));
      return <li className="office-file" key={page.index}>
        <span className="office-thumb office-page-thumb" style={{ transform: `rotate(${page.rotation}deg)` }}>
          {index < 6 ? <PdfThumbnail file={file} page={page.index + 1} active={!busy} /> : <FileText size={18} aria-hidden="true" />}
        </span>
        <div className="office-file-details"><strong>{title}</strong><span className="office-note">{page.rotation}°</span></div>
        <div className="office-file-actions">
          <Action label={t("up")} subject={title} icon={<ArrowUp aria-hidden="true" />} disabled={index === 0}
            onClick={() => onChange(moveItem(pages, index, index - 1))} />
          <Action label={t("down")} subject={title} icon={<ArrowDown aria-hidden="true" />} disabled={index + 1 === pages.length}
            onClick={() => onChange(moveItem(pages, index, index + 1))} />
          <Action label={t("rotate")} subject={title} icon={<RotateCw aria-hidden="true" />}
            onClick={() => onChange(pages.map((item, i) => i === index ? { ...item, rotation: (item.rotation + 90) % 360 } : item))} />
          <Action label={t("remove")} subject={title} icon={<X aria-hidden="true" />} remove disabled={pages.length <= 1}
            onClick={() => onChange(pages.filter((_, i) => i !== index))} />
        </div>
      </li>;
    })}
  </ol>;
}

export function SettingsHeading({ children }: { children: ReactNode }) {
  return <strong className="office-settings-heading"><Settings2 size={18} aria-hidden="true" />{children}</strong>;
}

export function Failures({ failures, t }: { failures: OfficeFailure[]; t: T }) {
  if (!failures.length) return null;
  return <ul className="office-errors" role="alert">{failures.map(({ message, name }, index) =>
    <li key={index}><CircleAlert size={17} aria-hidden="true" /><span>{name ? `${name}: ` : ""}{t(message)}</span></li>)}</ul>;
}

function DownloadLink({ file, t, locale, onClick }: { file: OfficeOutput; t: T; locale: string; onClick?: () => void }) {
  const url = useBlobUrl(file.blob);
  return <a className="office-button" href={url} download={file.name}
    aria-label={`${t("download")}: ${file.name}`} onClick={onClick}>
    <Download size={17} aria-hidden="true" />
    <span>{file.name}</span><small>{readableSize(file.blob.size, locale)}</small>
  </a>;
}

// onDownload and onCopy feed track(); they receive counts only, never names or contents.
export function Downloads({ files, t, locale, onDownload, onCopy }: {
  files: OfficeOutput[]; t: T; locale: string;
  onDownload?: (zip: boolean, count: number) => void; onCopy?: () => void;
}) {
  const [archive, setArchive] = useState<Blob>();
  const [archiveState, setArchiveState] = useState<"idle" | "working" | "error">("idle");
  const zipRef = useRef<HTMLAnchorElement>(null);
  const archiveUrl = useBlobUrl(archive);
  const pending = useRef(false);
  const [preview, setPreview] = useState<number>();
  const [copied, setCopied] = useState<"copied" | "copyError">();
  const selected = preview === undefined ? undefined : files[preview];
  const previewUrl = useBlobUrl(selected?.blob);
  const previewId = useId();
  const previewable = (file: OfficeOutput) => file.text !== undefined || file.blob.type.startsWith("image/");

  useEffect(() => {
    if (archiveUrl && pending.current) {
      pending.current = false;
      zipRef.current?.click();
    }
  }, [archiveUrl]);

  async function downloadZip() {
    if (archiveState === "working") return;
    setArchiveState("working");
    try {
      const entries = await Promise.all(files.map(async (file) => ({ name: file.name, bytes: new Uint8Array(await file.blob.arrayBuffer()) })));
      const blob = await zipFiles(entries);
      pending.current = true;
      setArchive(blob);
      setArchiveState("idle");
    } catch {
      setArchiveState("error");
    }
  }

  return <section className="office-downloads" aria-label={t("result")}>
    <div className="office-heading"><strong>{t("result")}</strong>
      <span role="status" className="office-note">{t("qtyFiles", new Intl.NumberFormat(locale).format(files.length))}</span></div>
    <ul className="office-list" role="list">{files.map((file, index) =>
      <li key={file.name} className="office-result-row">
        <DownloadLink file={file} t={t} locale={locale} onClick={() => onDownload?.(false, 1)} />
        {previewable(file) && <button type="button" className="office-button" aria-expanded={preview === index} aria-controls={previewId}
          aria-label={`${t("preview")}: ${file.name}`} onClick={() => {
            setPreview(preview === index ? undefined : index);
            setCopied(undefined);
          }}>{t("preview")}</button>}
      </li>)}</ul>
    <div id={previewId} hidden={!selected} className="office-result-preview">
      {selected?.blob.type.startsWith("image/") && previewUrl && <img src={previewUrl} alt={selected.name} />}
      {selected?.blob.type.startsWith("text/html") && previewUrl && <iframe src={previewUrl} sandbox="" title={t("preview")} />}
      {selected?.text !== undefined && <>
        <label className="office-field">{selected.name}<textarea readOnly rows={8} value={selected.text} /></label>
        <div className="office-copy">
          <button type="button" className="office-button" onClick={async () => {
            try {
              await navigator.clipboard.writeText(selected.text ?? "");
              setCopied("copied");
              onCopy?.();
            } catch {
              setCopied("copyError");
            }
          }}><Copy size={16} aria-hidden="true" />{t("copy")}</button>
          {copied && <span role="status" className={copied === "copyError" ? "office-error-text" : "office-note"}>{t(copied)}</span>}
        </div>
      </>}
    </div>
    {files.length > 1 && <div className="office-zip">
      <a ref={zipRef} href={archiveUrl ?? "#"} download="office-results.zip" className="office-button office-primary"
        aria-busy={archiveState === "working"} onClick={(event) => {
          if (archiveUrl) {
            onDownload?.(true, files.length);
            return;
          }
          event.preventDefault();
          void downloadZip();
        }}>
        <FileArchive size={17} aria-hidden="true" />{t(archiveState === "working" ? "working" : "zip")}
      </a>
      {archiveState === "error" && <p role="alert" className="office-error-text">{t("archiveError")}</p>}
    </div>}
  </section>;
}
