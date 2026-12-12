import { MediaError, archiveName } from "../media/shared";
import { safeStem, textOutput, uniqueNames } from "./model";
import type { DocumentRequest, DocumentResponse } from "./documents.worker";

async function runWorker(request: DocumentRequest, signal: AbortSignal) {
  signal.throwIfAborted();
  const worker = new Worker(new URL("./documents.worker.ts", import.meta.url), {
    type: "module",
  });
  let onAbort: () => void = () => {};
  try {
    const response = await new Promise<DocumentResponse>((resolve, reject) => {
      onAbort = () => reject(signal.reason);
      signal.addEventListener("abort", onAbort, { once: true });
      worker.onmessage = ({ data }: MessageEvent<DocumentResponse>) =>
        resolve(data);
      worker.onerror = reject;
      worker.postMessage(request);
    });
    if ("error" in response) throw new MediaError(response.error);
    return response;
  } finally {
    signal.removeEventListener("abort", onAbort);
    worker.terminate();
  }
}

async function runTextWorker(request: DocumentRequest, signal: AbortSignal) {
  const response = await runWorker(request, signal);
  if (!("outputs" in response)) throw new MediaError("invalidData");
  return response.outputs;
}

export async function excelToCsv(
  file: File,
  sheet: number,
  safeCsv: boolean,
  signal: AbortSignal,
  bom: boolean,
) {
  const sheets = await runTextWorker(
    { kind: "excel-csv", file, sheet, safeCsv },
    signal,
  );
  const stem = safeStem(file.name);
  return uniqueNames(
    sheets.map(({ label, text }) => {
      const name =
        !sheet && label ? `${stem}-${archiveName(label)}.csv` : `${stem}.csv`;
      return textOutput(name, text, "text/csv", bom ? "\uFEFF" : "");
    }),
  );
}

export async function csvToExcel(
  file: File,
  signal: AbortSignal,
  encoding: string,
) {
  const response = await runWorker(
    { kind: "csv-excel", encoding, file },
    signal,
  );
  if (!("workbook" in response)) throw new MediaError("invalidData");
  const blob = new Blob([response.workbook], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  return [{ name: `${safeStem(file.name)}.xlsx`, blob }];
}

export async function csvToJson(
  source: File | string,
  header: boolean,
  signal: AbortSignal,
  encoding: string,
) {
  const [{ text }] = await runTextWorker(
    { kind: "csv-json", encoding, source, header },
    signal,
  );
  const stem = typeof source === "string" ? "table" : safeStem(source.name);
  return [textOutput(`${stem}.json`, text, "application/json")];
}

export async function jsonToCsv(
  source: File | string,
  safeCsv: boolean,
  signal: AbortSignal,
  bom: boolean,
) {
  const [{ text }] = await runTextWorker(
    { kind: "json-csv", source, safeCsv },
    signal,
  );
  const stem = typeof source === "string" ? "table" : safeStem(source.name);
  return [textOutput(`${stem}.csv`, text, "text/csv", bom ? "\uFEFF" : "")];
}

export async function convertDocx(
  file: File,
  format: "txt" | "html",
  signal: AbortSignal,
) {
  const [{ text }] = await runTextWorker(
    { kind: "docx", file, format },
    signal,
  );
  const name = `${safeStem(file.name)}.${format}`;
  if (format === "txt") return [textOutput(name, text, "text/plain")];

  const { default: DOMPurify } = await import("dompurify");
  signal.throwIfAborted();
  const body = DOMPurify.sanitize(text, {
    ALLOWED_TAGS: [
      "p",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "ul",
      "ol",
      "li",
      "table",
      "thead",
      "tbody",
      "tr",
      "td",
      "th",
      "strong",
      "em",
      "u",
      "s",
      "strike",
      "sup",
      "sub",
      "br",
      "hr",
      "blockquote",
      "a",
      "img",
      "span",
    ],
    ALLOWED_ATTR: [
      "href",
      "src",
      "alt",
      "title",
      "colspan",
      "rowspan",
      "id",
      "start",
    ],
    ALLOWED_URI_REGEXP:
      /^(?:#|data:image\/(?:png|jpeg|gif|webp|bmp|avif);base64,)/i,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
  const html = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<style>html{color-scheme:light dark}body{font:16px/1.6 system-ui;margin:1.25rem;overflow-wrap:anywhere}img{max-width:100%;height:auto}td,th{border:1px solid gray;padding:.25rem .5rem}table{border-collapse:collapse}</style>
</head>
<body>${body}</body>
</html>`;
  return [textOutput(name, html, "text/html")];
}
