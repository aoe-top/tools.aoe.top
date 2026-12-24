import type { CellValue } from "exceljs";
import type { Message } from "../media/i18n";

export type DocumentRequest =
  | { kind: "excel-csv"; file: File; sheet: number; safeCsv: boolean }
  | { kind: "csv-excel"; encoding: string; file: File }
  | {
      kind: "csv-json";
      encoding: string;
      source: File | string;
      header: boolean;
    }
  | { kind: "json-csv"; source: File | string; safeCsv: boolean }
  | { kind: "docx"; file: File; format: "txt" | "html" };

export type DocumentResponse =
  | { outputs: { label?: string; text: string }[] }
  | { workbook: ArrayBuffer }
  | { error: Message };

function cellValue(cell: CellValue): string | number | boolean | null {
  if (cell == null) return null;
  if (typeof cell !== "object") return cell;
  if (cell instanceof Date) return cell.toISOString();
  if ("formula" in cell || "sharedFormula" in cell)
    return cellValue(cell.result);
  if ("richText" in cell) return cell.richText.map(({ text }) => text).join("");
  if ("text" in cell) return cell.text;
  if ("error" in cell) return cell.error;
  return null;
}

async function readText(source: File | string, override = "auto") {
  if (typeof source === "string") return source;
  const buffer = await source.arrayBuffer();
  const [first, second] = new Uint8Array(
    buffer,
    0,
    Math.min(2, buffer.byteLength),
  );
  const encoding =
    first === 0xff && second === 0xfe
      ? "utf-16le"
      : first === 0xfe && second === 0xff
        ? "utf-16be"
        : "utf-8";
  return new TextDecoder(override === "auto" ? encoding : override, {
    fatal: true,
  }).decode(buffer);
}

async function parseCsv(source: File | string, encoding: string) {
  const { default: Papa } = await import("papaparse");
  const input = (await readText(source, encoding))
    .replace(/^\uFEFF/, "")
    .replace(/(?:\r\n|\n|\r)$/, "");
  if (!input.length) return null;
  const parsed = Papa.parse<string[]>(input);
  return parsed.errors.some(({ code }) => code !== "UndetectableDelimiter")
    ? null
    : parsed.data;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function jsonCell(value: unknown): string | number | boolean | null {
  if (value == null) return null;
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
    return value;
  return JSON.stringify(value);
}

// Exported so tests/unit/office-*.test.mjs can run conversions in Node without a Worker.
export async function convert(
  request: DocumentRequest,
): Promise<DocumentResponse> {
  switch (request.kind) {
    case "excel-csv": {
      const [{ default: ExcelJS }, { default: Papa }] = await Promise.all([
        import("exceljs"),
        import("papaparse"),
      ]);
      const workbook = new ExcelJS.Workbook();
      const data = await request.file.arrayBuffer();
      await workbook.xlsx.load(
        data as Parameters<typeof workbook.xlsx.load>[0],
      );
      if (
        !workbook.worksheets.length ||
        request.sheet > workbook.worksheets.length
      ) {
        return { error: "invalidSheet" };
      }
      const sheets = request.sheet
        ? [workbook.worksheets[request.sheet - 1]]
        : workbook.worksheets;
      return {
        outputs: sheets.map((sheet) => {
          const rows: ReturnType<typeof cellValue>[][] = [];
          const columns = sheet.columnCount;
          sheet.eachRow({ includeEmpty: true }, (row) => {
            rows.push(
              Array.from({ length: columns }, (_, index) =>
                cellValue(row.getCell(index + 1).value),
              ),
            );
          });
          return {
            label: sheet.name,
            text: Papa.unparse(rows, { escapeFormulae: request.safeCsv }),
          };
        }),
      };
    }
    case "csv-excel": {
      const [{ default: ExcelJS }, rows] = await Promise.all([
        import("exceljs"),
        parseCsv(request.file, request.encoding),
      ]);
      if (
        !rows ||
        rows.length > 1048576 ||
        rows.some(
          (row) =>
            row.length > 16384 || row.some((value) => value.length > 32767),
        )
      )
        return { error: "invalidData" };
      const workbook = new ExcelJS.Workbook();
      workbook.addWorksheet("CSV").addRows(rows);
      const bytes = await workbook.xlsx.writeBuffer();
      return { workbook: Uint8Array.from(new Uint8Array(bytes)).buffer };
    }
    case "csv-json": {
      const parsed = await parseCsv(request.source, request.encoding);
      if (!parsed) return { error: "invalidData" };
      let rows: unknown[] = parsed;
      if (request.header) {
        const [columns, ...values] = parsed;
        if (
          !columns ||
          columns.some((column) => !column.trim()) ||
          new Set(columns).size !== columns.length ||
          values.some((row) => row.length !== columns.length)
        ) {
          return { error: "invalidHeader" };
        }
        rows = values.map((row) =>
          Object.fromEntries(
            columns.map((column, index) => [column, row[index]]),
          ),
        );
      }
      return { outputs: [{ text: JSON.stringify(rows, null, 2) }] };
    }
    case "json-csv": {
      const { default: Papa } = await import("papaparse");
      let input: unknown;
      try {
        input = JSON.parse(
          (await readText(request.source)).replace(/^\uFEFF/, ""),
        );
      } catch {
        return { error: "invalidJson" };
      }
      if (!Array.isArray(input)) return { error: "invalidJson" };
      let rows: ReturnType<typeof jsonCell>[][];
      if (!input.length) rows = [];
      else if (input.every(isRecord)) {
        const columns = [...new Set(input.flatMap(Object.keys))];
        rows = [
          columns,
          ...input.map((record) =>
            columns.map((column) =>
              jsonCell(
                Object.hasOwn(record, column) ? record[column] : undefined,
              ),
            ),
          ),
        ];
      } else if (input.every(Array.isArray)) {
        const width = input.reduce(
          (longest, row) => Math.max(longest, row.length),
          0,
        );
        rows = input.map((row) =>
          Array.from({ length: width }, (_, index) => jsonCell(row[index])),
        );
      } else return { error: "invalidJson" };
      return {
        outputs: [
          { text: Papa.unparse(rows, { escapeFormulae: request.safeCsv }) },
        ],
      };
    }
    case "docx": {
      const { default: mammoth } = await import("mammoth");
      const input = { arrayBuffer: await request.file.arrayBuffer() };
      const response =
        request.format === "txt"
          ? await mammoth.extractRawText(input)
          : await mammoth.convertToHtml(input, {
              externalFileAccess: false,
              includeEmbeddedStyleMap: false,
              convertImage: mammoth.images.imgElement(async (image) => {
                if (
                  !/^image\/(png|jpeg|gif|webp|bmp|avif)$/i.test(
                    image.contentType,
                  )
                )
                  return { src: "" };
                return {
                  src: `data:${image.contentType};base64,${await image.readAsBase64String()}`,
                };
              }),
            });
      return { outputs: [{ text: response.value }] };
    }
  }
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<DocumentRequest>) => void) | null;
  postMessage: (result: DocumentResponse, transfer?: Transferable[]) => void;
};
scope.onmessage = async ({ data }) => {
  try {
    const result = await convert(data);
    if ("workbook" in result) scope.postMessage(result, [result.workbook]);
    else scope.postMessage(result);
  } catch {
    scope.postMessage({ error: "invalidData" });
  }
};
