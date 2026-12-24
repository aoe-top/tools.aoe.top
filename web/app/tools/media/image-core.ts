import { canvasBlob, clearCanvas, extensions, makeCanvas, whiteBackground, withImage, type ImageFormat } from "./canvas";
import { archiveName, baseName, binaryBlob } from "./shared";
import type { ImageMessage } from "./image-messages";
import { fitToTarget } from "./target-size";

export class ImageError extends Error {
  constructor(readonly key: ImageMessage) {
    super(key);
  }
}

export type Size = { width: number; height: number };
export type Source = Size & { file: File; blob: Blob; format: ImageFormat };
/** What a target-size run measured. `bytes` is the size of the delivered blob, or of the smallest attempt on a miss. */
export type TargetReport = { target: number; sourceBytes: number; bytes: number; quality: number; size: Size;
  resized: boolean; alreadyUnder: boolean };
export type Result = { blob: Blob; name: string; size?: Size; text?: string; target?: TargetReport };

export class TargetMissed extends ImageError {
  constructor(readonly report: TargetReport) {
    super("targetMissed");
  }
}

export const imageTypes = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
export const positions = ["topLeft", "topRight", "center", "bottomLeft", "bottomRight"] as const;
export type Position = typeof positions[number];
export type Watermark = { opacity: number; position: Position; tile: boolean } & (
  { text: string; color: string; fontSize: number } | { source: Source; scale: number }
);

const chunkName = (data: Uint8Array, offset: number) => String.fromCharCode(...data.subarray(offset, offset + 4));

export async function inspect(file: File, signal?: AbortSignal): Promise<Source> {
  const header = new Uint8Array(await file.slice(0, 32).arrayBuffer());
  let format: ImageFormat;
  if (header[0] === 255 && header[1] === 216 && header[2] === 255) {
    format = "image/jpeg";
  } else if (chunkName(header, 0) === "RIFF" && chunkName(header, 8) === "WEBP") {
    if (chunkName(header, 12) === "VP8X" && (header[20] & 2)) throw new ImageError("animated");
    format = "image/webp";
  } else if ([137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => header[index] === byte)) {
    format = "image/png";
    // APNG must declare its animation before the first image data chunk.
    let offset = 8;
    let bytes = new Uint8Array();
    let start = -1;
    while (offset + 8 <= file.size) {
      signal?.throwIfAborted();
      if (start < 0 || offset + 8 > start + bytes.length) {
        start = offset;
        bytes = new Uint8Array(await file.slice(start, start + 65536).arrayBuffer());
      }
      const name = chunkName(bytes, offset - start + 4);
      if (name === "acTL") throw new ImageError("animated");
      if (name === "IDAT" || name === "IEND") break;
      const view = new DataView(bytes.buffer, offset - start, 4);
      offset += 12 + view.getUint32(0);
    }
  } else {
    throw new ImageError("unsupported");
  }
  signal?.throwIfAborted();
  const blob = file.type === format ? file : file.slice(0, file.size, format);
  return withImage(blob, (image) => ({
    file, blob, format, width: image.naturalWidth, height: image.naturalHeight,
  }));
}

export function withSource<T>(source: Source, use: (image: HTMLImageElement) => T | Promise<T>) {
  return withImage(source.blob, use);
}

export async function renderImage(
  source: Source, format: ImageFormat, size: Size, quality: number, suffix: string,
  draw: (context: CanvasRenderingContext2D) => void,
): Promise<Result> {
  const { canvas, context } = makeCanvas(size.width, size.height);
  try {
    if (format === "image/jpeg") whiteBackground(context);
    context.imageSmoothingQuality = "high";
    draw(context);
    const blob = await canvasBlob(canvas, format, quality / 100).catch(() => {
      throw new ImageError("encode");
    });
    return { blob, name: `${baseName(source.file.name)}${suffix}.${extensions[format]}`, size };
  } finally {
    clearCanvas(canvas);
  }
}

/** Encodes `source` as JPEG or WebP no larger than `target` bytes; throws TargetMissed when that is impossible. */
export function compressToTarget(source: Source, format: "image/jpeg" | "image/webp", target: number, suffix: string,
  signal?: AbortSignal): Promise<Result> {
  return withSource(source, async (image) => {
    let drawn: { canvas: HTMLCanvasElement; size: Size } | undefined;
    try {
      const fit = await fitToTarget({
        target, size: source, sourceBytes: source.file.size, signal,
        encode: async (quality, size) => {
          // Yield between encodes so progress paints and Cancel stays responsive on large images.
          await new Promise((resolve) => setTimeout(resolve, 0));
          if (drawn?.size.width !== size.width || drawn.size.height !== size.height) {
            if (drawn) clearCanvas(drawn.canvas);
            drawn = undefined;
            const { canvas, context } = makeCanvas(size.width, size.height);
            drawn = { canvas, size };
            if (format === "image/jpeg") whiteBackground(context);
            context.imageSmoothingQuality = "high";
            context.drawImage(image, 0, 0, size.width, size.height);
          }
          return canvasBlob(drawn.canvas, format, quality / 100).catch(() => {
            throw new ImageError("encode");
          });
        },
      });
      const report = { target, sourceBytes: source.file.size, bytes: fit.bytes, quality: fit.quality, size: fit.size,
        resized: fit.resized, alreadyUnder: fit.alreadyUnder };
      if (!fit.reached) throw new TargetMissed(report);
      return { blob: fit.output, name: `${baseName(source.file.name)}${suffix}.${extensions[format]}`, size: fit.size,
        target: report };
    } finally {
      if (drawn) clearCanvas(drawn.canvas);
    }
  });
}

export function rotatedSize(size: Size, angle: number): Size {
  return angle % 180 ? { width: size.height, height: size.width } : size;
}

export function drawRotated(context: CanvasRenderingContext2D, image: HTMLImageElement, angle: number, size: Size) {
  context.translate(size.width / 2, size.height / 2);
  context.rotate(angle * Math.PI / 180);
  const { width, height } = rotatedSize(size, angle);
  context.drawImage(image, -width / 2, -height / 2, width, height);
}

export async function rotatedPreview(source: Source, angle: number) {
  const scale = Math.min(1, 1200 / Math.max(source.width, source.height));
  const size = rotatedSize({
    width: Math.max(1, Math.round(source.width * scale)), height: Math.max(1, Math.round(source.height * scale)),
  }, angle);
  return withSource(source, (image) => renderImage(source, "image/png", size, 100, "", (context) => {
    drawRotated(context, image, angle, size);
  }));
}

export function drawWatermark(context: CanvasRenderingContext2D, watermark: Watermark, image?: HTMLImageElement) {
  const { width, height } = context.canvas;
  const gap = Math.min(width, height) * 0.025;
  const maxWidth = Math.max(1, width - 2 * gap);
  const maxHeight = Math.max(1, height - 2 * gap);
  let markWidth: number;
  let markHeight: number;
  let draw: (x: number, y: number) => void;
  if ("text" in watermark) {
    const fontSize = Math.min(watermark.fontSize, maxHeight);
    context.font = `600 ${fontSize}px system-ui, sans-serif`;
    context.textBaseline = "top";
    context.fillStyle = watermark.color;
    markWidth = Math.max(1, Math.min(context.measureText(watermark.text).width, maxWidth));
    markHeight = fontSize;
    draw = (x, y) => context.fillText(watermark.text, x, y, markWidth);
  } else if (image) {
    const scale = Math.min(width * watermark.scale / 100 / image.naturalWidth, maxHeight / image.naturalHeight,
      maxWidth / image.naturalWidth);
    markWidth = image.naturalWidth * scale;
    markHeight = image.naturalHeight * scale;
    draw = (x, y) => context.drawImage(image, x, y, markWidth, markHeight);
  } else {
    return;
  }

  context.globalAlpha = watermark.opacity / 100;
  if (watermark.tile) {
    // Floor the spacing to keep very small marks efficient on large images.
    const stepX = Math.max(markWidth + 2 * gap, width / 32);
    const stepY = Math.max(markHeight + 2 * gap, height / 32);
    for (let y = gap; y < height; y += stepY) {
      for (let x = gap; x < width; x += stepX) draw(x, y);
    }
  } else {
    const x = watermark.position === "center" ? (width - markWidth) / 2
      : watermark.position.endsWith("Right") ? width - gap - markWidth : gap;
    const y = watermark.position === "center" ? (height - markHeight) / 2
      : watermark.position.startsWith("bottom") ? height - gap - markHeight : gap;
    draw(x, y);
  }
}

export async function scanImage(source: Source) {
  const { default: jsQR } = await import("jsqr");
  const limit = Math.min(1, 4096 / Math.max(source.width, source.height));
  const scales = [...new Set([Math.min(limit, 1280 / Math.max(source.width, source.height)), limit])];
  return withSource(source, (image) => {
    for (const scale of scales) {
      const width = Math.max(1, Math.round(source.width * scale));
      const height = Math.max(1, Math.round(source.height * scale));
      const { canvas, context } = makeCanvas(width, height, true);
      try {
        whiteBackground(context);
        context.drawImage(image, 0, 0, width, height);
        const result = jsQR(context.getImageData(0, 0, width, height).data, width, height);
        if (result) {
          return { blob: new Blob([result.data], { type: "text/plain;charset=utf-8" }),
            name: `${baseName(source.file.name)}.txt`, text: result.data };
        }
      } finally {
        clearCanvas(canvas);
      }
    }
    throw new ImageError("noQr");
  });
}

export async function packageResults(results: Result[], signal: AbortSignal) {
  const { zip } = await import("fflate");
  const used = new Set<string>();
  const entries: [string, Uint8Array][] = [];
  for (const { blob, name } of results) {
    signal.throwIfAborted();
    const safe = archiveName(name);
    const split = safe.lastIndexOf(".");
    const stem = split > 0 ? safe.slice(0, split) : safe;
    const extension = split > 0 ? safe.slice(split) : "";
    let unique = safe;
    for (let index = 2; used.has(unique.toLowerCase()); index++) unique = `${stem}-${index}${extension}`;
    used.add(unique.toLowerCase());
    entries.push([unique, new Uint8Array(await blob.arrayBuffer())]);
  }
  signal.throwIfAborted();
  return new Promise<Blob>((resolve, reject) => {
    const abort = () => {
      terminate();
      reject(signal.reason);
    };
    const terminate = zip(Object.fromEntries(entries), { level: 0 }, (error, bytes) => {
      signal.removeEventListener("abort", abort);
      if (error) reject(error);
      else resolve(binaryBlob(bytes, "application/zip"));
    });
    signal.addEventListener("abort", abort, { once: true });
  });
}
