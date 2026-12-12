import { GlobalWorkerOptions, getDocument } from "pdfjs-dist";
import type { PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { MediaError, check } from "../media/shared";

const binaryAssets = import.meta.glob<string>([
  "/node_modules/pdfjs-dist/cmaps/*.bcmap",
  "/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}",
  "/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm",
], { query: "?url&no-inline", import: "default", eager: true });
const urls = new Map(Object.entries(binaryAssets).map(([path, url]) => [path.split("/").at(-1), url]));

class BinaryDataFactory {
  async fetch({ filename }: { filename: string }) {
    const url = urls.get(filename);
    if (!url) throw new Error("Unknown PDF asset");
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not load PDF asset");
    return new Uint8Array(await response.arrayBuffer());
  }
}

export async function withRenderPdf<T>(file: File, signal: AbortSignal, use: (pdf: PDFDocumentProxy) => Promise<T>) {
  const data = new Uint8Array(await file.arrayBuffer());
  signal.throwIfAborted();
  GlobalWorkerOptions.workerSrc = workerUrl;
  const task = getDocument({
    data, useWorkerFetch: false, BinaryDataFactory,
    isOffscreenCanvasSupported: true, stopAtErrors: true, maxImageSize: 32_000_000,
  });
  const destroy = () => { void task.destroy().catch(() => {}); };
  signal.addEventListener("abort", destroy, { once: true });
  try {
    let pdf: PDFDocumentProxy;
    try {
      pdf = await task.promise;
    } catch {
      signal.throwIfAborted();
      throw new MediaError("invalidPdf");
    }
    signal.throwIfAborted();
    return await use(pdf);
  } finally {
    signal.removeEventListener("abort", destroy);
    await task.destroy().catch(() => {});
  }
}

export type RenderFormat = "image/png" | "image/jpeg";
export async function renderPage(
  pdf: PDFDocumentProxy, number: number, scale: number, format: RenderFormat, signal: AbortSignal, thumbnail = false,
) {
  signal.throwIfAborted();
  const page = await pdf.getPage(number);
  signal.throwIfAborted();
  const natural = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({
    scale: thumbnail ? Math.min(1, 120 / Math.max(natural.width, natural.height)) : scale,
  });
  const width = Math.ceil(viewport.width);
  const height = Math.ceil(viewport.height);
  check(width > 0 && height > 0 && width <= 8192 && height <= 8192 && width * height <= 24_000_000, "tooLarge");
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const task = page.render({ canvas, viewport, background: "#fff" });
  const cancel = () => task.cancel();
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await task.promise;
    signal.throwIfAborted();
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob?.type === format) resolve(blob);
        else reject(new MediaError("invalidImage"));
      }, format, 0.92);
    });
  } finally {
    signal.removeEventListener("abort", cancel);
    page.cleanup();
    canvas.width = 0;
    canvas.height = 0;
  }
}
