import { baseName, check, MediaError } from "./shared";

export const imageAccept = "image/*";
export const imageFormats = ["image/png", "image/jpeg", "image/webp"] as const;
export type ImageFormat = (typeof imageFormats)[number];
export const extensions: Record<ImageFormat, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

export function originalFormat(file: File): ImageFormat {
  return (
    imageFormats.find((format) => format === file.type) ??
    (/\.jpe?g$/i.test(file.name)
      ? "image/jpeg"
      : /\.webp$/i.test(file.name)
        ? "image/webp"
        : "image/png")
  );
}

export async function openImage(url: string) {
  const image = new Image();
  image.src = url;
  try {
    await image.decode();
    check(image.naturalWidth && image.naturalHeight, "invalidImage");
    return image;
  } catch {
    throw new MediaError("invalidImage");
  }
}

export async function withImage<T>(
  blob: Blob,
  use: (image: HTMLImageElement) => Promise<T> | T,
): Promise<T> {
  const url = URL.createObjectURL(blob);
  try {
    return await use(await openImage(url));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function makeCanvas(width: number, height: number, readOften = false) {
  check(
    Number.isInteger(width) &&
      Number.isInteger(height) &&
      width > 0 &&
      height > 0,
  );
  check(
    width <= 16384 && height <= 16384 && width * height <= 40_000_000,
    "tooLarge",
  );
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: readOften });
  check(context, "tooLarge");
  return { canvas, context };
}

export async function canvasBlob(
  canvas: HTMLCanvasElement,
  format: ImageFormat,
  quality?: number,
) {
  const native = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, format, quality),
  );
  if (native?.type === format) return native;
  if (format !== "image/webp") throw new MediaError("invalidImage");
  const image = canvas
    .getContext("2d")!
    .getImageData(0, 0, canvas.width, canvas.height);
  const worker = new Worker(new URL("./webp.worker.ts", import.meta.url), {
    type: "module",
  });
  try {
    return await new Promise<Blob>((resolve, reject) => {
      worker.onerror = () => reject(new MediaError("invalidImage"));
      worker.onmessage = ({ data }: MessageEvent<ArrayBuffer | null>) => {
        if (
          data &&
          data.byteLength > 12 &&
          new DataView(data).getUint32(8) === 0x57454250
        )
          resolve(new Blob([data], { type: format }));
        else reject(new MediaError("invalidImage"));
      };
      worker.postMessage(
        { image, quality: Math.round(100 * (quality ?? 0.9)) },
        [image.data.buffer],
      );
    });
  } finally {
    worker.terminate();
  }
}

export function clearCanvas(canvas: HTMLCanvasElement) {
  canvas.width = 0;
  canvas.height = 0;
}

export function whiteBackground(context: CanvasRenderingContext2D) {
  context.fillStyle = "#fff";
  context.fillRect(0, 0, context.canvas.width, context.canvas.height);
}

export async function exportImage(
  file: File,
  format: ImageFormat,
  width: number,
  height: number,
  quality: number | undefined,
  draw: (context: CanvasRenderingContext2D) => void,
  suffix = "",
) {
  const { canvas, context } = makeCanvas(width, height);
  try {
    if (format === "image/jpeg") whiteBackground(context);
    context.imageSmoothingQuality = "high";
    draw(context);
    const blob = await canvasBlob(canvas, format, quality);
    return {
      blob,
      name: `${baseName(file.name)}${suffix}.${extensions[format]}`,
      preview: true,
    };
  } finally {
    clearCanvas(canvas);
  }
}
