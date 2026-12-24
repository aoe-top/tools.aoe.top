import { Clipboard, QrCode, ScanLine } from "lucide-react";
import { colord } from "colord";
import { useEffect, useRef, useState } from "react";
import { canvasBlob, clearCanvas, makeCanvas } from "./canvas";
import { ImageError, scanImage, withSource, type Result, type Source } from "./image-core";
import type { ImageMessage, ImageTranslate } from "./image-messages";
import { CopyValue, DownloadLink, DropZone, Field, FileQueue, Layout, Preview, Status, useQueue } from "./image-ui";
import { track } from "../../track";
import { useBlobUrl } from "./shared";

type Props = { t: ImageTranslate; lang: string };
type Pixel = { x: number; y: number; rgba: [number, number, number, number] };

function PixelPreview({ source, t, onSample }: {
  source: Source; t: ImageTranslate; onSample: (pixel: Pixel) => void;
}) {
  const url = useBlobUrl(source.blob);
  const sampler = useRef<HTMLCanvasElement | null>(null);
  const image = useRef<HTMLImageElement>(null);
  const [point, setPoint] = useState<{ x: number; y: number }>();
  const [error, setError] = useState(false);
  useEffect(() => () => { if (sampler.current) clearCanvas(sampler.current); }, []);
  function sample(x: number, y: number) {
    if (!image.current?.complete || !image.current.naturalWidth) return;
    x = Math.max(0, Math.min(source.width - 1, x));
    y = Math.max(0, Math.min(source.height - 1, y));
    try {
      sampler.current ??= makeCanvas(1, 1, true).canvas;
      const context = sampler.current.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, 1, 1);
      context.drawImage(image.current, x, y, 1, 1, 0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      setPoint({ x, y });
      setError(false);
      onSample({ x, y, rgba: [r, g, b, a] });
    } catch {
      setError(true);
    }
  }
  const instructions = `${t("sample")}. ${t("pickHint")}`;
  return <figure className="xm-image-preview xm-image-pixels">
    <figcaption className="xm-image-row"><strong>{t("preview")}</strong><small>{source.width} × {source.height}</small></figcaption>
    {url && <button type="button" className="xm-image-pixel-surface" aria-label={instructions} onClick={(event) => {
      if (event.detail === 0) { sample(point?.x ?? Math.floor(source.width / 2), point?.y ?? Math.floor(source.height / 2)); return; }
      const rect = event.currentTarget.getBoundingClientRect();
      sample(Math.floor((event.clientX - rect.left) / rect.width * source.width),
        Math.floor((event.clientY - rect.top) / rect.height * source.height));
    }} onKeyDown={(event) => {
      const vectors: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
      if (!Object.hasOwn(vectors, event.key)) return;
      const move = vectors[event.key];
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      sample((point?.x ?? Math.floor(source.width / 2)) + move[0] * step,
        (point?.y ?? Math.floor(source.height / 2)) + move[1] * step);
    }}>
      <img ref={image} src={url} alt={t("original")} />
      {point && <span className="xm-image-reticle" style={{
        left: `${(point.x + 0.5) / source.width * 100}%`, top: `${(point.y + 0.5) / source.height * 100}%`,
      }} />}
    </button>}
    {error && <p className="xm-image-error" role="alert">{t("invalidImage")}</p>}
    {point && <small>{point.x}, {point.y}</small>}
  </figure>;
}

export function ColorTool({ t, lang }: Props) {
  const queue = useQueue(false);
  const [value, setValue] = useState("#2563eb");
  const [selected, setSelected] = useState<{ source: Source; pixel: Pixel }>();
  const source = queue.active?.source;
  const rgba = selected && selected.source === source ? selected.pixel.rgba : undefined;
  const color = rgba ? colord({ r: rgba[0], g: rgba[1], b: rgba[2], a: rgba[3] / 255 }) : colord(value);
  return <Layout t={t} main={<>
    <DropZone t={t} onFiles={queue.add} multiple={false} disabled={queue.busy} />
    <FileQueue t={t} lang={lang} queue={queue} />
    {source && <PixelPreview key={queue.active?.id} source={source} t={t} onSample={(pixel) => setSelected({ source, pixel })} />}
  </>}>
    <Field label={t("color")}><input type="color" value={color.alpha(1).toHex()} onChange={(event) => {
      setValue(event.currentTarget.value); setSelected(undefined);
    }} /></Field>
    <div className="xm-image-swatch" aria-hidden="true"><div style={{ background: color.toRgbString() }} /></div>
    <div className="xm-image-colors">
      {[["HEX", color.toHex()], ["RGB", color.toRgbString()], ["HSL", color.toHslString()]].map(([name, value]) => <div key={name}>
        <Field label={name}><input value={value} readOnly /></Field><CopyValue value={value} t={t} />
      </div>)}
    </div>
    <Status queue={queue} t={t} />
  </Layout>;
}

type Correction = "L" | "M" | "Q" | "H";

function QRPreview({ result, t, lang }: { result?: Result; t: ImageTranslate; lang: string }) {
  return result?.size ? <Preview title={t("result")} blob={result.blob} format={result.blob.type}
    size={result.size} lang={lang} accent /> : <div className="xm-image-qr-empty" aria-hidden="true"><QrCode size={48} strokeWidth={1.3} /></div>;
}

export function QRGenerator({ t, lang }: Props) {
  const [text, setText] = useState("");
  const [size, setSize] = useState("320");
  const [foreground, setForeground] = useState("#000000");
  const [background, setBackground] = useState("#ffffff");
  const [correction, setCorrection] = useState<Correction>("M");
  const [result, setResult] = useState<Result>();
  const [error, setError] = useState<ImageMessage>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const edit = (fn: () => void) => { fn(); setResult(undefined); setError(undefined); };
  async function generate() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setResult(undefined);
    setError(undefined);
    try {
      track("tool_use", { tool: "qr-generator", format: "png" });
      const QRCode = await import("qrcode");
      const width = Number(size);
      const code = QRCode.create(text, { errorCorrectionLevel: correction });
      if (foreground === background || width < code.modules.size + 8) throw new ImageError("qrInvalid");
      const { canvas } = makeCanvas(width, width);
      try {
        await QRCode.toCanvas(canvas, text, { width, margin: 4, errorCorrectionLevel: correction,
          color: { dark: foreground, light: background } });
        const blob = await canvasBlob(canvas, "image/png");
        setResult({ blob, name: "qrcode.png", size: { width: canvas.width, height: canvas.height } });
        track("tool_success", { tool: "qr-generator", format: "png" });
      } finally { clearCanvas(canvas); }
    } catch {
      setError("qrInvalid");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return <Layout t={t} main={<div className="xm-image-qr-main">
    <Field label={t("qrInput")}><textarea value={text} rows={5} disabled={busy} onChange={(event) => edit(() => setText(event.currentTarget.value))} /></Field>
    <QRPreview result={result} t={t} lang={lang} />
  </div>}>
    <form onSubmit={(event) => { event.preventDefault(); if (text.trim()) void generate(); }}>
      <fieldset disabled={busy}>
        <Field label={t("size")}><input type="number" min="64" max="2048" required value={size}
          onChange={(event) => edit(() => setSize(event.currentTarget.value))} /></Field>
        <div className="xm-image-pair">
          <Field label={t("foreground")}><input type="color" value={foreground}
            onChange={(event) => edit(() => setForeground(event.currentTarget.value))} /></Field>
          <Field label={t("background")}><input type="color" value={background}
            onChange={(event) => edit(() => setBackground(event.currentTarget.value))} /></Field>
        </div>
        <Field label={t("correction")}><select value={correction}
          onChange={(event) => edit(() => setCorrection(event.currentTarget.value as Correction))}>
          {["L", "M", "Q", "H"].map((value) => <option key={value}>{value}</option>)}
        </select></Field>
        <p className="xm-image-note">{t("qrColors")}</p>
        <div className="xm-image-actions">
          <button type="submit" className="xm-image-primary" disabled={!text.trim() || busy}><QrCode size={17} />{t(busy ? "working" : "generate")}</button>
          {result && <DownloadLink result={result} t={t}
            onClick={() => track("download", { tool: "qr-generator", format: "png", count: 1 })} />}
        </div>
      </fieldset>
    </form>
    {error && <p className="xm-image-error" role="alert">{t(error)}</p>}
  </Layout>;
}

export function QRReader({ t, lang }: Props) {
  const queue = useQueue(false);
  const [pasteError, setPasteError] = useState(false);
  const [pasting, setPasting] = useState(false);
  const { source, result } = queue.active ?? {};
  function add(files: File[]) {
    setPasteError(false);
    void queue.add(files);
  }
  const pasteHandler = useRef<(event: ClipboardEvent) => void>(() => {});
  useEffect(() => {
    pasteHandler.current = (event) => {
      if (queue.busy || pasting) return;
      const file = Array.from(event.clipboardData?.files ?? []).find((file) => file.type.startsWith("image/"))
        ?? Array.from(event.clipboardData?.items ?? []).find((item) => item.type.startsWith("image/"))?.getAsFile();
      if (!file) return;
      event.preventDefault();
      setPasteError(false);
      void queue.add([file]);
    };
  }, [queue, pasting]);
  useEffect(() => {
    const paste = (event: ClipboardEvent) => pasteHandler.current(event);
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  }, []);
  return <Layout t={t} main={<>
    <DropZone t={t} onFiles={add} multiple={false} disabled={queue.busy || pasting} />
    <div className="xm-image-row xm-image-paste">
      <button type="button" disabled={queue.busy || pasting} onClick={async () => {
        setPasting(true);
        setPasteError(false);
        try {
          const items = await navigator.clipboard.read();
          for (const item of items) {
            const type = item.types.find((type) => type.startsWith("image/"));
            if (!type) continue;
            const blob = await item.getType(type);
            add([new File([blob], `clipboard.${type.split("/")[1]}`, { type })]);
            return;
          }
          setPasteError(true);
        } catch {
          setPasteError(true);
        } finally {
          setPasting(false);
        }
      }}><Clipboard size={17} />{t("paste")}</button>
      <span className="xm-image-note">{t("pasteHint")}</span>
    </div>
    {pasteError && <p className="xm-image-error" role="alert">{t("pasteError")}</p>}
    <FileQueue t={t} lang={lang} queue={queue} />
    {source && <Preview title={t("original")} blob={source.blob} format={source.format} size={source} lang={lang} />}
  </>}>
    <Status queue={queue} t={t} />
    <div className="xm-image-actions">
      <button type="button" className="xm-image-primary" disabled={!source || queue.busy || pasting}
        onClick={() => void queue.run(scanImage)}><ScanLine size={17} />{t("scan")}</button>
    </div>
    {result?.text !== undefined && <>
      <Field label={t("result")}><textarea readOnly rows={5} value={result.text} /></Field>
      <div className="xm-image-actions"><CopyValue value={result.text} t={t} /><DownloadLink result={result} t={t} /></div>
    </>}
  </Layout>;
}
