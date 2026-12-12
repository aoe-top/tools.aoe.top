import { MediaError, archiveName, baseName, check } from "../media/shared";
import type { Message } from "../media/i18n";

export const toolIds = [
  "excel-csv", "csv-json", "docx", "pdf-merge", "pdf-split", "pdf-pages", "pdf-image", "image-pdf",
] as const;
export type ToolId = typeof toolIds[number];

export const imageExtensions = ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"] as const;
export const imageMimes = ["image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/avif"];
export const pdfExtensions = ["pdf"] as const;
export const extensions: Record<ToolId, readonly string[]> = {
  "excel-csv": ["xlsx"], "csv-json": ["csv"], docx: ["docx"],
  "pdf-merge": pdfExtensions, "pdf-split": pdfExtensions, "pdf-pages": pdfExtensions,
  "pdf-image": pdfExtensions, "image-pdf": imageExtensions,
};

export type OfficeOutput = { name: string; blob: Blob; text?: string };
export type OfficeFailure = { name?: string; message: Message | "badFileType" | "needsTwoPdfs" };
export type OfficeResult = { files: OfficeOutput[]; failures: OfficeFailure[] };

export function safeStem(filename: string) {
  return archiveName(baseName(filename)).replace(/^\s+/, "") || "output";
}

export function outputName(filename: string, extension: string, fallback: string) {
  const trimmed = filename.trim();
  if (!trimmed) return fallback;
  const suffix = `.${extension}`;
  const stem = trimmed.toLowerCase().endsWith(suffix) ? trimmed.slice(0, -suffix.length) : trimmed;
  return `${archiveName(stem)}${suffix}`;
}

export function uniqueNames(files: OfficeOutput[]) {
  const used = new Set<string>();
  const next = new Map<string, number>();
  return files.map((file) => {
    let name = file.name;
    const key = name.normalize("NFC").toLowerCase();
    if (used.has(key)) {
      const dot = name.lastIndexOf(".");
      const [stem, ext] = dot < 0 ? [name, ""] : [name.slice(0, dot), name.slice(dot)];
      let index = next.get(key) ?? 2;
      do {
        name = `${stem}-${index++}${ext}`;
      } while (used.has(name.normalize("NFC").toLowerCase()));
      next.set(key, index);
    }
    used.add(name.normalize("NFC").toLowerCase());
    return { ...file, name };
  });
}

export function textOutput(name: string, text: string, type: string, bom = ""): OfficeOutput {
  return { name, text, blob: new Blob([bom, text], { type: `${type};charset=utf-8` }) };
}

export async function batchFiles(
  files: File[], signal: AbortSignal, progress: (done: number, total: number) => void,
  convert: (file: File, index: number) => Promise<OfficeOutput[]>, fallback: Message = "invalidData",
): Promise<OfficeResult> {
  const outputs: OfficeOutput[] = [];
  const failures: OfficeFailure[] = [];
  for (const [index, file] of files.entries()) {
    signal.throwIfAborted();
    try {
      outputs.push(...await convert(file, index));
    } catch (error) {
      signal.throwIfAborted();
      failures.push({ name: file.name, message: error instanceof MediaError ? error.messageKey : fallback });
    }
    progress(index + 1, files.length);
    if (index + 1 < files.length) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return { files: uniqueNames(outputs), failures };
}

export type PageSelection = { index: number; rotation: number };

function normalizePageInput(text: string) {
  return text.trim().normalize("NFKC").replace(/、/g, ",").replace(/[–—−]/g, "-");
}

export function parsePages(text: string, count: number, withRotation = false): PageSelection[] {
  const input = normalizePageInput(text);
  if (!input) return Array.from({ length: count }, (_, index) => ({ index, rotation: 0 }));
  const seen = new Set<number>();
  const result: PageSelection[] = [];
  for (const part of input.split(",")) {
    const match = /^(\d+)\s*(?:-\s*(\d+)\s*)?(?::\s*(90|180|270))?$/.exec(part.trim());
    check(match && (withRotation || !match[3]), "invalidPages");
    const first = Number(match[1]);
    const last = Number(match[2] ?? match[1]);
    check(first >= 1 && first <= last && last <= count, "invalidPages");
    for (let page = first; page <= last; page += 1) {
      check(!seen.has(page), "invalidPages");
      seen.add(page);
      result.push({ index: page - 1, rotation: Number(match[3] ?? 0) });
    }
  }
  return result;
}

export function splitGroups(text: string, count: number) {
  const input = normalizePageInput(text);
  if (!input) return parsePages("", count).map(({ index }) => [index]);
  return input.split(/[;\r\n]+/).map((group) => {
    check(group.trim(), "invalidPages");
    return parsePages(group, count).map(({ index }) => index);
  });
}
