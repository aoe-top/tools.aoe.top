import { Crop as CropIcon, Maximize, RotateCcw, RotateCw, WandSparkles } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import ReactCrop, { centerCrop, makeAspectCrop, type PercentCrop } from "react-image-crop";
import "react-image-crop/dist/ReactCrop.css";
import type { ImageFormat } from "./canvas";
import { drawRotated, drawWatermark, ImageError, imageTypes, inspect, renderImage, rotatedPreview,
  rotatedSize, positions, withSource, type Position, type Size, type Source, type Watermark } from "./image-core";
import type { ImageMessage, ImageTranslate } from "./image-messages";
import { Batch, DownloadLink, DropZone, errorKey, Field, FileQueue, FormatField, Layout, Preview, Range, Status,
  useQueue, type Queue } from "./image-ui";
import { useBlobUrl } from "./shared";

type Props = { t: ImageTranslate; lang: string };
type TransformId = "image-converter" | "image-compressor" | "image-resize";

function WorkArea({ t, lang, queue, editor }: Props & { queue: Queue; editor?: ReactNode }) {
  const { source, result } = queue.active ?? {};
  return <>
    <DropZone t={t} onFiles={queue.add} multiple={!editor} disabled={queue.busy} />
    <FileQueue t={t} lang={lang} queue={queue} />
    {source && <section className="xm-image-previews" aria-label={t("preview")}>
      <h2>{t("preview")}</h2>
      <div className="xm-image-preview-grid">
        {editor || <Preview title={t("original")} blob={source.blob} format={source.format} size={source} lang={lang} />}
        {result?.size && <Preview title={t("result")} blob={result.blob} format={result.blob.type} size={result.size}
          lang={lang} accent change={source.file.size > 0 ? result.blob.size / source.file.size - 1 : undefined} />}
      </div>
    </section>}
  </>;
}

function NumberInput({ label, value, onChange, min = 1, max = 16384 }: {
  label: string; value: string | number; onChange: (value: string) => void; min?: number; max?: number;
}) {
  return <Field label={label}><input type="number" min={min} max={max} value={value}
    onChange={(event) => onChange(event.currentTarget.value)} /></Field>;
}

function validDimension(value: string) {
  return Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= 16384;
}

function Options({ label, value, options, onChange }: {
  label: string; value: string; options: [string, string][]; onChange: (value: string) => void;
}) {
  return <div className="xm-image-field"><span>{label}</span><div className="xm-image-segments" role="group" aria-label={label}>
    {options.map(([key, text]) => <button type="button" key={key} aria-pressed={key === value}
      onClick={() => onChange(key)}>{text}</button>)}
  </div></div>;
}

function Actions({ queue, t, label, name, onRun, blocked, icon }: {
  queue: Queue; t: ImageTranslate; label: ImageMessage; name: string; onRun: () => void; blocked?: boolean; icon: ReactNode;
}) {
  return <>
    <Status queue={queue} t={t} />
    <div className="xm-image-actions">
      <button type="button" className="xm-image-primary" disabled={blocked || queue.busy || !queue.files.some((entry) => entry.source)}
        onClick={onRun}>{icon}{t(label)}</button>
      {queue.active?.result && <DownloadLink result={queue.active.result} t={t} />}
      <Batch queue={queue} t={t} name={name} />
    </div>
  </>;
}

export function TransformTool({ id, t, lang }: Props & { id: TransformId }) {
  const queue = useQueue(true);
  const resize = id === "image-resize";
  const compress = id === "image-compressor";
  const [format, setFormat] = useState<ImageFormat | "original">(resize ? "original" : "image/webp");
  const [quality, setQuality] = useState(compress ? 82 : 90);
  const [mode, setMode] = useState("dimensions");
  const [ratio, setRatio] = useState(true);
  const [driver, setDriver] = useState<keyof Size>("width");
  const [width, setWidth] = useState<string>();
  const [height, setHeight] = useState<string>();
  const [percent, setPercent] = useState("50");
  const reference = queue.active?.source ?? queue.files.find((entry) => entry.source)?.source;
  const inputWidth = width ?? (reference ? String(reference.width) : "");
  const inputHeight = height ?? (reference ? String(reference.height) : "");
  const suffix = resize ? "-resized" : compress ? "-compressed" : "";
  function sizeFor(source: Source): Size {
    if (!resize) return source;
    if (mode === "percent") {
      const scale = Number(percent) / 100;
      return { width: Math.max(1, Math.round(source.width * scale)), height: Math.max(1, Math.round(source.height * scale)) };
    }
    if (!ratio) return { width: Number(inputWidth), height: Number(inputHeight) };
    return driver === "width" ? { width: Number(inputWidth), height: Math.max(1, Math.round(Number(inputWidth) * source.height / source.width)) }
      : { width: Math.max(1, Math.round(Number(inputHeight) * source.width / source.height)), height: Number(inputHeight) };
  }
  const target = reference && sizeFor(reference);
  const valid = !resize || (mode === "percent" ? Number(percent) >= 1 && Number(percent) <= 1600
    : (ratio && driver === "height" || validDimension(inputWidth)) && (ratio && driver === "width" || validDimension(inputHeight)));
  const edit = (fn: () => void) => { fn(); queue.clearResults(); };

  return <Layout t={t} main={<WorkArea queue={queue} t={t} lang={lang} />}>
    <fieldset disabled={queue.busy}>
      <FormatField format={format} onChange={(value) => edit(() => setFormat(value))} t={t} same={resize} />
      {format !== "image/png" ? <Range label={t("quality")} value={quality} onChange={(value) => edit(() => setQuality(value))}
        ends={[t("smaller"), t("higher")]} /> : <p className="xm-image-note">{t("lossless")}</p>}
      {format === "image/jpeg" && <p className="xm-image-note">{t("jpegBackground")}</p>}
      <p className="xm-image-note">{t("metadata")}</p>
      {resize && <>
        <Options label={t("resizeMode")} value={mode} options={[["dimensions", t("dimensions")], ["percent", t("percent")]]}
          onChange={(value) => edit(() => setMode(value))} />
        {mode === "percent" ? <NumberInput label={t("percent")} value={percent} max={1600} onChange={(value) => edit(() => setPercent(value))} />
          : <>
            <div className="xm-image-pair">
              <NumberInput label={t("width")} value={ratio && driver === "height" ? target?.width ?? "" : inputWidth}
                onChange={(value) => edit(() => { setWidth(value); setDriver("width"); })} />
              <NumberInput label={t("height")} value={ratio && driver === "width" ? target?.height ?? "" : inputHeight}
                onChange={(value) => edit(() => { setHeight(value); setDriver("height"); })} />
            </div>
            <label className="xm-image-checkbox"><input type="checkbox" checked={ratio} onChange={(event) => {
              if (!event.currentTarget.checked && target) { setWidth(String(target.width)); setHeight(String(target.height)); }
              edit(() => setRatio(event.currentTarget.checked));
            }} />{t("keepRatio")}</label>
          </>}
        {!!target && valid && <output className="xm-image-note">{target.width} × {target.height}</output>}
      </>}
    </fieldset>
    <Actions queue={queue} t={t} label={resize ? "resize" : compress ? "compress" : "run"} name={id} blocked={!valid}
      icon={resize ? <Maximize size={17} /> : <WandSparkles size={17} />} onRun={() => void queue.run((source) => {
        const target = sizeFor(source);
        return withSource(source, (image) => renderImage(source, format === "original" ? source.format : format, target,
          quality, suffix, (context) => context.drawImage(image, 0, 0, target.width, target.height)));
      })} />
  </Layout>;
}

const aspects = { free: undefined, "1:1": 1, "4:3": 4 / 3, "3:2": 3 / 2, "16:9": 16 / 9, "9:16": 9 / 16 } as const;
type Aspect = keyof typeof aspects;

function initialCrop(size: Size, aspect?: number): PercentCrop {
  if (!aspect) return { unit: "%", x: 10, y: 10, width: 80, height: 80 };
  return centerCrop(makeAspectCrop({ unit: "%", width: Math.min(80, 80 * size.height * aspect / size.width) },
    aspect, size.width, size.height), size.width, size.height);
}

export function CropTool({ t, lang }: Props) {
  const queue = useQueue(false);
  const [aspect, setAspect] = useState<Aspect>("free");
  const [angle, setAngle] = useState(0);
  const [selection, setSelection] = useState<{ source: Source; crop: PercentCrop }>();
  const [format, setFormat] = useState<ImageFormat | "original">("original");
  const [rotated, setRotated] = useState<{ source: Source; angle: number; blob?: Blob; error?: ImageMessage }>();
  const source = queue.active?.source;
  const size = source && rotatedSize(source, angle);
  const crop = (selection && selection.source === source ? selection.crop : undefined)
    ?? (size && initialCrop(size, aspects[aspect]));
  const turn = rotated?.source === source && rotated?.angle === angle ? rotated : undefined;
  const preview = useBlobUrl(angle ? turn?.blob : source?.blob);
  const dimensions = crop && size && {
    width: Math.min(size.width, Math.round(size.width * (crop.x + crop.width) / 100)) - Math.round(size.width * crop.x / 100),
    height: Math.min(size.height, Math.round(size.height * (crop.y + crop.height) / 100)) - Math.round(size.height * crop.y / 100),
  };
  useEffect(() => {
    if (!source || !angle) return;
    let current = true;
    void rotatedPreview(source, angle).then(({ blob }) => {
      if (current) setRotated({ source, angle, blob });
    }, (error) => {
      if (current) setRotated({ source, angle, error: errorKey(error, "invalidImage") });
    });
    return () => { current = false; };
  }, [source, angle]);
  function rotate(step: number) {
    setAngle((angle + step + 360) % 360);
    setSelection(undefined);
    setRotated(undefined);
    queue.clearResults();
  }
  const cropLabel = t("crop");
  const editor = <figure className="xm-image-preview xm-image-crop">
    <figcaption><strong>{t("original")}</strong></figcaption>
    {preview && <ReactCrop crop={crop} aspect={aspects[aspect]} ruleOfThirds keepSelection disabled={queue.busy}
      ariaLabels={{ cropArea: cropLabel, nwDragHandle: `${cropLabel} ↖`, nDragHandle: `${cropLabel} ↑`,
        neDragHandle: `${cropLabel} ↗`, eDragHandle: `${cropLabel} →`, seDragHandle: `${cropLabel} ↘`,
        sDragHandle: `${cropLabel} ↓`, swDragHandle: `${cropLabel} ↙`, wDragHandle: `${cropLabel} ←` }}
      onChange={(_, crop) => { if (source) { setSelection({ source, crop }); queue.clearResults(); } }}>
      <img src={preview} alt={t("original")} />
    </ReactCrop>}
    {turn?.error && <p className="xm-image-error" role="alert">{t(turn.error)}</p>}
    <div className="xm-image-row xm-image-toolbar">
      {([["rotateLeft", -90, RotateCcw], ["rotateRight", 90, RotateCw]] as const).map(([label, step, Icon]) =>
        <button type="button" key={label} className="xm-image-icon-button" title={t(label)} aria-label={t(label)}
          disabled={queue.busy} onClick={() => rotate(step)}><Icon size={18} /></button>)}
      <button type="button" disabled={queue.busy} onClick={() => { setSelection(undefined); queue.clearResults(); }}>{t("resetCrop")}</button>
    </div>
  </figure>;
  return <Layout t={t} main={<WorkArea queue={queue} t={t} lang={lang} editor={editor} />}>
    <fieldset disabled={queue.busy}>
      <Field label={t("aspect")}><select value={aspect} onChange={(event) => {
        setAspect(event.currentTarget.value as Aspect); setSelection(undefined); queue.clearResults();
      }}>{(Object.keys(aspects) as Aspect[]).map((value) => <option key={value} value={value}>{value === "free" ? t("free") : value}</option>)}</select></Field>
      <FormatField t={t} format={format} onChange={(value) => { setFormat(value); queue.clearResults(); }} same />
      {dimensions && <output className="xm-image-note">{dimensions.width} × {dimensions.height}</output>}
    </fieldset>
    <Actions queue={queue} t={t} name="image-crop" label="crop" icon={<CropIcon size={17} />}
      blocked={!dimensions?.width || !dimensions.height || !preview} onRun={() => {
        if (!crop || !dimensions) return;
        void queue.run((source) => withSource(source, (image) => {
          const size = rotatedSize(source, angle);
          return renderImage(source, format === "original" ? source.format : format, dimensions, 92, "-cropped", (context) => {
            context.translate(-Math.round(size.width * crop.x / 100), -Math.round(size.height * crop.y / 100));
            drawRotated(context, image, angle, size);
          });
        }));
      }} />
  </Layout>;
}

export function WatermarkTool({ t, lang }: Props) {
  const queue = useQueue(true);
  const [mode, setMode] = useState("text");
  const [text, setText] = useState("");
  const [fontSize, setFontSize] = useState("32");
  const [scale, setScale] = useState("24");
  const [color, setColor] = useState("#ffffff");
  const [logo, setLogo] = useState<File>();
  const [opacity, setOpacity] = useState(60);
  const [position, setPosition] = useState<Position>("bottomRight");
  const [tile, setTile] = useState(false);
  const edit = (fn: () => void) => { fn(); queue.clearResults(); };
  const blocked = mode === "text" ? !text.trim() || +fontSize < 1 || +fontSize > 2048 : !logo || +scale < 1 || +scale > 100;
  return <Layout t={t} main={<WorkArea queue={queue} t={t} lang={lang} />}>
    <fieldset disabled={queue.busy}>
      <Options label={t("watermarkType")} value={mode} options={[["text", t("text")], ["image", t("watermarkImage")]]}
        onChange={(value) => edit(() => setMode(value))} />
      {mode === "text" ? <>
        <Field label={t("watermark")}><input type="text" value={text}
          onChange={(event) => edit(() => setText(event.currentTarget.value))} /></Field>
        <div className="xm-image-pair">
          <NumberInput label={t("fontSize")} value={fontSize} max={2048} onChange={(value) => edit(() => setFontSize(value))} />
          <Field label={t("color")}><input type="color" value={color} onChange={(event) => edit(() => setColor(event.currentTarget.value))} /></Field>
        </div>
      </> : <>
        <Field label={t("watermarkImage")}><input type="file" accept={imageTypes} onChange={(event) => edit(() => setLogo(event.currentTarget.files?.[0]))} /></Field>
        <NumberInput label={t("watermarkSize")} value={scale} max={100} onChange={(value) => edit(() => setScale(value))} />
      </>}
      <Range label={t("opacity")} value={opacity} onChange={(value) => edit(() => setOpacity(value))} />
      <label className="xm-image-checkbox"><input type="checkbox" checked={tile} onChange={(event) => edit(() => setTile(event.currentTarget.checked))} />{t("tile")}</label>
      <Field label={t("position")}><select disabled={tile} value={position}
        onChange={(event) => edit(() => setPosition(event.currentTarget.value as Position))}>
        {positions.map((value) => <option key={value} value={value}>{t(value)}</option>)}
      </select></Field>
    </fieldset>
    <Actions queue={queue} t={t} name="image-watermark" label="apply" blocked={blocked} icon={<WandSparkles size={17} />}
      onRun={() => {
        const base = { opacity, position, tile };
        let watermark: Promise<Watermark> | undefined;
        void queue.run(async (source) => {
          watermark ??= mode === "text" ? Promise.resolve({ ...base, text, fontSize: +fontSize, color })
            : logo ? inspect(logo).then((source) => ({ ...base, source, scale: +scale })) : Promise.reject(new ImageError("invalidImage"));
          const mark = await watermark;
          return withSource(source, (image) => {
            const render = (overlay?: HTMLImageElement) => renderImage(source, source.format, source, 92, "-watermarked", (context) => {
              context.drawImage(image, 0, 0, source.width, source.height);
              drawWatermark(context, mark, overlay);
            });
            return "source" in mark ? withSource(mark.source, render) : render();
          });
        });
      }} />
  </Layout>;
}
