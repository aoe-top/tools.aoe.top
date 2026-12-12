import { MediaError, binaryBlob, check } from "../media/shared";
import { parsePages, safeStem, splitGroups } from "./model";
import type { OfficeOutput, PageSelection } from "./model";
import type { RenderFormat } from "./pdf-render";

type PdfDocument = import("pdf-lib").PDFDocument;
type PdfOperation = { signal: AbortSignal; progress: (done: number, total: number) => void };

export async function pdfInfo(file: File) {
  const document = await loadPdf(file);
  return document.getPageCount();
}

async function loadPdf(file: File) {
  try {
    const { PDFDocument } = await import("pdf-lib");
    const pdf = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    check(pdf.getPageCount(), "invalidPdf");
    return pdf;
  } catch {
    throw new MediaError("invalidPdf");
  }
}

async function savePdf(pdf: PdfDocument, name: string): Promise<OfficeOutput> {
  return { name, blob: binaryBlob(await pdf.save({ objectsPerTick: 50 }), "application/pdf") };
}

export async function mergePdfs(files: File[], name: string, operation: PdfOperation) {
  const { PDFDocument } = await import("pdf-lib");
  const result = await PDFDocument.create();
  for (const [index, file] of files.entries()) {
    operation.signal.throwIfAborted();
    const source = await loadPdf(file);
    operation.signal.throwIfAborted();
    for (const page of await result.copyPages(source, source.getPageIndices())) result.addPage(page);
    operation.progress(index + 1, files.length);
    if (index + 1 < files.length) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  operation.signal.throwIfAborted();
  return [await savePdf(result, name)];
}

export async function splitPdf(file: File, groups: string, operation: PdfOperation) {
  const { PDFDocument } = await import("pdf-lib");
  const source = await loadPdf(file);
  const selections = splitGroups(groups, source.getPageCount());
  const output: OfficeOutput[] = [];
  for (const [index, pages] of selections.entries()) {
    operation.signal.throwIfAborted();
    const result = await PDFDocument.create();
    for (const page of await result.copyPages(source, pages)) result.addPage(page);
    const tag = groups.trim() ? `part-${index + 1}` : `page-${pages[0] + 1}`;
    output.push(await savePdf(result, `${safeStem(file.name)}-${tag}.pdf`));
    operation.progress(index + 1, selections.length);
    if (index + 1 < selections.length) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return output;
}

export async function organizePdf(file: File, chosen: PageSelection[], name: string, signal: AbortSignal) {
  const { PDFDocument, degrees } = await import("pdf-lib");
  const source = await loadPdf(file);
  signal.throwIfAborted();
  check(chosen.length && chosen.every(({ index }) => index >= 0 && index < source.getPageCount()), "invalidPages");
  const result = await PDFDocument.create();
  const copies = await result.copyPages(source, chosen.map(({ index }) => index));
  for (const [index, page] of copies.entries()) {
    const angle = page.getRotation().angle + chosen[index].rotation;
    page.setRotation(degrees(((angle % 360) + 360) % 360));
    result.addPage(page);
  }
  return [await savePdf(result, name)];
}

export async function pdfToImages(file: File, pages: string, format: RenderFormat, scale: number, operation: PdfOperation) {
  const { withRenderPdf, renderPage } = await import("./pdf-render");
  return withRenderPdf(file, operation.signal, async (pdf) => {
    const selections = parsePages(pages, pdf.numPages);
    const output: OfficeOutput[] = [];
    for (const [index, page] of selections.entries()) {
      operation.signal.throwIfAborted();
      const number = page.index + 1;
      const blob = await renderPage(pdf, number, scale, format, operation.signal);
      output.push({ blob, name: `${safeStem(file.name)}-page-${number}.${format === "image/png" ? "png" : "jpg"}` });
      operation.progress(index + 1, selections.length);
    }
    return output;
  });
}

async function imageToPng(file: File, signal: AbortSignal) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  const canvas = document.createElement("canvas");
  try {
    image.src = url;
    try { await image.decode(); } catch { throw new MediaError("invalidImage"); }
    signal.throwIfAborted();
    const width = image.naturalWidth;
    const height = image.naturalHeight;
    check(width > 0 && height > 0, "invalidImage");
    check(width <= 8192 && height <= 8192 && width * height <= 24_000_000, "tooLarge");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    check(context, "invalidImage");
    context.drawImage(image, 0, 0, width, height);
    return await new Promise<ArrayBuffer>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob?.type === "image/png") void blob.arrayBuffer().then(resolve, reject);
        else reject(new MediaError("invalidImage"));
      }, "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
    canvas.width = 0;
    canvas.height = 0;
  }
}

export type Paper = "fit" | "a4" | "letter";
export async function imagesToPdf(files: File[], name: string, paper: Paper, margin: number, operation: PdfOperation) {
  const { PDFDocument, PageSizes, rgb } = await import("pdf-lib");
  const result = await PDFDocument.create();
  for (const [index, file] of files.entries()) {
    operation.signal.throwIfAborted();
    const signature = new Uint8Array(await file.slice(0, 3).arrayBuffer());
    const isJpeg = signature[0] === 0xff && signature[1] === 0xd8 && signature[2] === 0xff;
    const orientation = isJpeg ? await jpegOrientation(file) : 1;
    const image = isJpeg && orientation === 1 ? await result.embedJpg(await file.arrayBuffer())
      : await result.embedPng(await imageToPng(file, operation.signal));
    operation.signal.throwIfAborted();
    const [width, height] = paper === "fit"
      ? [image.width * 0.75 + margin * 2, image.height * 0.75 + margin * 2]
      : paper === "a4" ? PageSizes.A4 : PageSizes.Letter;
    const scale = Math.min((width - margin * 2) / image.width, (height - margin * 2) / image.height);
    check(scale > 0, "invalidData");
    const page = result.addPage([width, height]);
    page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 1, 1) });
    page.drawImage(image, {
      x: (width - image.width * scale) / 2, y: (height - image.height * scale) / 2,
      width: image.width * scale, height: image.height * scale,
    });
    operation.progress(index + 1, files.length);
    if (index + 1 < files.length) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  operation.signal.throwIfAborted();
  return [await savePdf(result, name)];
}

// Let the browser apply EXIF orientation before embedding original JPEG bytes.
async function jpegOrientation(file: File) {
  const data = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
  let offset = 2;
  while (offset + 4 <= data.byteLength && data.getUint8(offset) === 0xff) {
    const marker = data.getUint8(offset + 1);
    if (marker === 0xda || marker === 0xd9) break;
    const length = data.getUint16(offset + 2);
    const end = offset + 2 + length;
    if (length < 2 || end > data.byteLength) break;
    const start = offset + 4;
    if (marker === 0xe1 && length >= 16 && data.getUint32(start) === 0x45786966 && data.getUint16(start + 4) === 0) {
      const tiff = start + 6;
      const little = data.getUint16(tiff) === 0x4949;
      const table = tiff + data.getUint32(tiff + 4, little);
      if (table + 2 > end) break;
      const entries = data.getUint16(table, little);
      for (let n = 0; n < entries; n += 1) {
        const entry = table + 2 + n * 12;
        if (entry + 12 > end) break;
        if (data.getUint16(entry, little) === 0x0112) return data.getUint16(entry + 8, little);
      }
    }
    offset = end;
  }
  return 1;
}
