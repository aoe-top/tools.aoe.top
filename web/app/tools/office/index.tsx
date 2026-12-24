import { ArrowRight, FileText, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Preset } from "../../content/types";
import { sizeBucket, track } from "../../track";
import { MediaError, check } from "../media/shared";
import {
  Downloads,
  Failures,
  FileList,
  FilePicker,
  PageList,
  SettingsHeading,
} from "./components";
import type { Entry } from "./components";
import {
  convertDocx,
  csvToExcel,
  csvToJson,
  excelToCsv,
  jsonToCsv,
} from "./documents";
import { officeTranslate } from "./i18n";
import {
  batchFiles,
  extensions,
  imageMimes,
  outputName,
  parsePages,
  safeStem,
  toolIds,
} from "./model";
import type {
  OfficeFailure,
  OfficeResult,
  PageSelection,
  ToolId,
} from "./model";
import type { Paper } from "./pdf";
import type { RenderFormat } from "./pdf-render";
import { officePreset } from "./preset";
import "./office.css";

type Props = { id: string; lang: string; preset?: Preset };
const action = {
  "pdf-merge": "merge",
  "pdf-split": "split",
  "pdf-pages": "apply",
  "image-pdf": "run",
} as const;

export default function OfficeTools({ id, lang, preset }: Props) {
  const tool = toolIds.find((value) => value === id);
  return tool ? (
    <Workspace key={tool} id={tool} lang={lang} preset={preset} />
  ) : null;
}

function Workspace({
  id,
  lang,
  preset,
}: {
  id: ToolId;
  lang: string;
  preset?: Preset;
}) {
  const t = officeTranslate(lang);
  const initial = officePreset(id, preset);
  const locale = lang === "jp" ? "ja" : lang;
  const num = new Intl.NumberFormat(locale);
  const pdf = id.startsWith("pdf-");
  const single = id === "pdf-pages";
  const [reverse, setReverse] = useState(initial.reverse);
  const reversible = id === "excel-csv" || id === "csv-json";
  const directions =
    id === "excel-csv"
      ? ["Excel → CSV", "CSV → Excel"]
      : ["CSV → JSON", "JSON → CSV"];
  const inputExtensions = !reverse
    ? extensions[id]
    : id === "excel-csv"
      ? ["csv"]
      : ["json"];
  const [entries, setEntries] = useState<Entry[]>([]);
  const [pages, setPages] = useState<PageSelection[]>([]);
  const [mode, setMode] = useState<"file" | "text">("file");
  const [source, setSource] = useState("");
  const [sheet, setSheet] = useState("0");
  const [encoding, setEncoding] = useState("auto");
  const [bom, setBom] = useState(true);
  const [safeCsv, setSafeCsv] = useState(true);
  const [header, setHeader] = useState(true);
  const [docFormat, setDocFormat] = useState<"txt" | "html">("txt");
  const [range, setRange] = useState("");
  const [order, setOrder] = useState("");
  const [customName, setCustomName] = useState("");
  const [imageFormat, setImageFormat] = useState<RenderFormat>(
    initial.imageFormat,
  );
  const [scale, setScale] = useState("2");
  const [paper, setPaper] = useState<Paper>("fit");
  const [margin, setMargin] = useState("0");
  const [inputFailures, setInputFailures] = useState<OfficeFailure[]>([]);
  const [result, setResult] = useState<OfficeResult>();
  const [busy, setBusy] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [working, setWorking] = useState<{ done: number; total: number }>();
  const [detailing, setDetailing] = useState(false);
  const [orderError, setOrderError] = useState(false);
  const [resultId, setResultId] = useState(0);
  const nextKey = useRef(0);
  const active = useRef<AbortController>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      active.current?.abort();
    };
  }, []);

  function invalidate() {
    setResult(undefined);
    setCancelled(false);
  }

  function addFiles(files: File[]) {
    if (!files.length) return;
    invalidate();
    const allowed = (file: File) => {
      const ext = file.name.toLowerCase().split(".").at(-1) ?? "";
      return (
        inputExtensions.includes(ext) ||
        (id === "image-pdf" && imageMimes.includes(file.type))
      );
    };
    const valid: Entry[] = [];
    const failures: OfficeFailure[] = [];
    for (const file of files) {
      if (allowed(file)) valid.push({ key: nextKey.current++, file });
      else failures.push({ message: "badFileType", name: file.name });
    }
    setInputFailures(failures);
    if (valid.length) {
      if (single) {
        setEntries(valid.slice(0, 1));
        setPages([]);
        setOrder("");
        setOrderError(false);
      } else setEntries((previous) => [...previous, ...valid]);
    }
  }

  const unchecked = pdf
    ? entries.filter((entry) => entry.pages === undefined && !entry.bad)
    : [];
  const uncheckedKey = unchecked.map(({ key }) => key).join(",");
  useEffect(() => {
    if (!uncheckedKey) {
      setDetailing(false);
      return;
    }
    let stopped = false;
    setDetailing(true);
    void (async () => {
      const { pdfInfo } = await import("./pdf");
      const metadata = new Map<number, Pick<Entry, "pages" | "bad">>();
      for (const entry of unchecked) {
        if (stopped) return;
        try {
          metadata.set(entry.key, { pages: await pdfInfo(entry.file) });
        } catch {
          metadata.set(entry.key, { bad: true });
        }
      }
      if (stopped) return;
      setEntries((current) =>
        current.map((entry) =>
          metadata.has(entry.key)
            ? { ...entry, ...metadata.get(entry.key) }
            : entry,
        ),
      );
      if (single) {
        const count = metadata.get(unchecked[0].key)?.pages;
        setPages(count ? parsePages("", count) : []);
      }
    })().catch(() => {
      if (stopped) return;
      const keys = new Set(unchecked.map(({ key }) => key));
      setEntries((current) =>
        current.map((entry) =>
          keys.has(entry.key) ? { ...entry, bad: true } : entry,
        ),
      );
    });
    return () => {
      stopped = true;
    };
  }, [uncheckedKey, single]);

  const pasted = id === "csv-json" && mode === "text";
  const validEntries = entries.filter((entry) => !entry.bad);
  const defaultName =
    id === "pdf-merge"
      ? "merged-document.pdf"
      : id === "image-pdf"
        ? "images.pdf"
        : `${entries.length ? safeStem(entries[0].file.name) : "document"}-edited.pdf`;
  const canName =
    id === "pdf-merge" || id === "image-pdf" || id === "pdf-pages";
  const output = outputName(customName, "pdf", defaultName);
  const hasInput = pasted ? source.trim().length > 0 : validEntries.length > 0;
  const blocked =
    !hasInput ||
    detailing ||
    !!unchecked.length ||
    (id === "pdf-merge" && validEntries.length < 2) ||
    (single && !pages.length);
  // Event fields are coarse on purpose: tool id, formats, counts and a size bucket.
  // Never pass file names, file contents or pasted text to track().
  const format =
    id === "excel-csv"
      ? reverse
        ? "xlsx"
        : "csv"
      : id === "csv-json"
        ? reverse
          ? "csv"
          : "json"
        : id === "docx"
          ? docFormat
          : id === "pdf-image"
            ? imageFormat === "image/png"
              ? "png"
              : "jpg"
            : "pdf";
  const from =
    id === "excel-csv"
      ? reverse
        ? "csv"
        : "xlsx"
      : id === "csv-json"
        ? reverse
          ? "json"
          : "csv"
        : id === "docx"
          ? "docx"
          : id === "image-pdf"
            ? "image"
            : "pdf";
  const input = useRef({ count: 0, bytes: 0 });

  async function run() {
    if (active.current || blocked) return;
    const controller = new AbortController();
    active.current = controller;
    const signal = controller.signal;
    const files = validEntries.map(({ file }) => file);
    input.current = pasted
      ? { count: 1, bytes: new Blob([source]).size }
      : {
          count: files.length,
          bytes: files.reduce((total, file) => total + file.size, 0),
        };
    track("tool_use", {
      tool: id,
      format,
      from,
      count: input.current.count,
      size: sizeBucket(input.current.bytes),
    });
    invalidate();
    setBusy(true);
    setWorking(undefined);
    const progress = (done: number, total: number) => {
      if (!signal.aborted && mounted.current) setWorking({ done, total });
    };
    const operation = { signal, progress };
    try {
      await new Promise((resolve) => setTimeout(resolve, 0));
      signal.throwIfAborted();
      let next: OfficeResult;
      if (id === "excel-csv") {
        if (reverse)
          next = await batchFiles(files, signal, progress, (file) =>
            csvToExcel(file, signal, encoding),
          );
        else {
          const sheetNumber = Number(sheet);
          check(
            Number.isSafeInteger(sheetNumber) && sheetNumber >= 0,
            "invalidSheet",
          );
          next = await batchFiles(files, signal, progress, (file) =>
            excelToCsv(file, sheetNumber, safeCsv, signal, bom),
          );
        }
      } else if (id === "csv-json") {
        const convert = (input: File | string) =>
          reverse
            ? jsonToCsv(input, safeCsv, signal, bom)
            : csvToJson(input, header, signal, encoding);
        next = pasted
          ? { files: await convert(source), failures: [] }
          : await batchFiles(files, signal, progress, convert);
      } else if (id === "docx") {
        next = await batchFiles(files, signal, progress, (file) =>
          convertDocx(file, docFormat, signal),
        );
      } else {
        const tools = await import("./pdf");
        if (id === "pdf-merge") {
          next = {
            files: await tools.mergePdfs(files, output, operation),
            failures: [],
          };
        } else if (id === "pdf-split") {
          next = await batchFiles(
            files,
            signal,
            () => {},
            (file) => tools.splitPdf(file, range, operation),
          );
        } else if (id === "pdf-pages") {
          next = {
            files: await tools.organizePdf(files[0], pages, output, signal),
            failures: [],
          };
        } else if (id === "pdf-image") {
          next = await batchFiles(
            files,
            signal,
            () => {},
            (file) =>
              tools.pdfToImages(
                file,
                range,
                imageFormat,
                Number(scale),
                operation,
              ),
          );
        } else {
          const points = Number(margin);
          check(Number.isFinite(points) && points >= 0 && points <= 100);
          next = {
            files: await tools.imagesToPdf(
              files,
              output,
              paper,
              points,
              operation,
            ),
            failures: [],
          };
        }
      }
      signal.throwIfAborted();
      if (mounted.current) {
        setResultId((previous) => previous + 1);
        setResult(next);
      }
      if (next.files.length)
        track("tool_success", {
          tool: id,
          format,
          from,
          count: next.files.length,
          size: sizeBucket(input.current.bytes),
        });
    } catch (error) {
      if (!mounted.current) return;
      if (signal.aborted) setCancelled(true);
      else
        setResult({
          files: [],
          failures: [
            {
              message:
                error instanceof MediaError ? error.messageKey : "invalidData",
            },
          ],
        });
    } finally {
      if (active.current === controller) active.current = null;
      if (mounted.current) {
        setBusy(false);
        setWorking(undefined);
      }
    }
  }

  function applyOrder() {
    try {
      const count = entries[0]?.pages ?? 0;
      check(count, "invalidPages");
      const next = parsePages(order, count, true);
      invalidate();
      setOrderError(false);
      setPages(next);
    } catch {
      setOrderError(true);
    }
  }

  return (
    <form
      className="office-workspace"
      onSubmit={(event) => {
        event.preventDefault();
        void run();
      }}
    >
      <fieldset className="office-grid" disabled={busy}>
        <div className="office-source">
          {reversible && (
            <div
              className="office-segmented"
              role="group"
              aria-label={t("direction")}
            >
              {directions.map((label, index) => (
                <button
                  key={label}
                  type="button"
                  aria-pressed={reverse === !!index}
                  onClick={() => {
                    if (reverse === !!index) return;
                    invalidate();
                    setReverse(!!index);
                    setEntries([]);
                    setInputFailures([]);
                    setSource("");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {id === "csv-json" && (
            <div
              className="office-segmented"
              role="group"
              aria-label={t("source")}
            >
              {(["file", "text"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={mode === value}
                  onClick={() => {
                    invalidate();
                    setInputFailures([]);
                    setMode(value);
                  }}
                >
                  {t(value === "file" ? "fromFile" : "fromText")}
                </button>
              ))}
            </div>
          )}
          {pasted ? (
            <label className="office-field">
              {t("input")}
              <textarea
                rows={10}
                spellCheck={false}
                value={source}
                onChange={(event) => {
                  invalidate();
                  setSource(event.target.value);
                }}
              />
            </label>
          ) : (
            <>
              <FilePicker
                id={id}
                t={t}
                multiple={!single}
                exts={inputExtensions}
                onFiles={addFiles}
              />
              <Failures failures={inputFailures} t={t} />
              {detailing && (
                <div className="office-note" role="status">
                  {t("inspect")}
                </div>
              )}
              <FileList
                id={id}
                entries={entries}
                t={t}
                locale={locale}
                busy={busy}
                onChange={(next) => {
                  invalidate();
                  setInputFailures([]);
                  setEntries(next);
                  if (single && !next.length) {
                    setPages([]);
                    setOrder("");
                    setOrderError(false);
                  }
                }}
              />
              {single && entries[0]?.pages && (
                <>
                  <div className="office-heading">
                    <strong>{t("pageOrder")}</strong>
                    <button
                      type="button"
                      className="office-button"
                      onClick={() => {
                        invalidate();
                        setPages(parsePages("", entries[0].pages!));
                        setOrder("");
                        setOrderError(false);
                      }}
                    >
                      {t("reset")}
                    </button>
                  </div>
                  <PageList
                    file={entries[0].file}
                    pages={pages}
                    t={t}
                    locale={locale}
                    busy={busy}
                    onChange={(next) => {
                      invalidate();
                      setPages(next);
                      setOrder("");
                      setOrderError(false);
                    }}
                  />
                </>
              )}
            </>
          )}
        </div>
        <section className="office-settings" aria-label={t("settings")}>
          <SettingsHeading>{t("settings")}</SettingsHeading>
          {reversible && inputExtensions.includes("csv") && !pasted && (
            <label className="office-field">
              {t("encoding")}
              <select
                value={encoding}
                onChange={(e) => {
                  setEncoding(e.target.value);
                  invalidate();
                }}
              >
                <option value="auto">UTF-8 / UTF-16 (BOM)</option>
                {[
                  "UTF-8",
                  "UTF-16LE",
                  "UTF-16BE",
                  "GB18030",
                  "Big5",
                  "Shift_JIS",
                  "EUC-KR",
                  "Windows-1252",
                  "Windows-1251",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          )}
          {reversible && !inputExtensions.includes("csv") && (
            <label className="office-field">
              {t("encoding")}
              <select
                value={bom ? "bom" : "plain"}
                onChange={(e) => {
                  setBom(e.target.value === "bom");
                  invalidate();
                }}
              >
                <option value="bom">UTF-8 BOM</option>
                <option value="plain">UTF-8</option>
              </select>
            </label>
          )}
          {id === "excel-csv" && !reverse && (
            <label className="office-field">
              {t("sheet")}
              <input
                type="number"
                min={0}
                step={1}
                value={sheet}
                onChange={(event) => {
                  invalidate();
                  setSheet(event.target.value);
                }}
              />
            </label>
          )}
          {((id === "excel-csv" && !reverse) ||
            (id === "csv-json" && reverse)) && (
            <label className="office-check">
              <input
                type="checkbox"
                checked={safeCsv}
                onChange={(event) => {
                  invalidate();
                  setSafeCsv(event.target.checked);
                }}
              />
              {t("safeCsv")}
            </label>
          )}
          {id === "csv-json" && !reverse && (
            <label className="office-check">
              <input
                type="checkbox"
                checked={header}
                onChange={(event) => {
                  invalidate();
                  setHeader(event.target.checked);
                }}
              />
              {t("csvHeader")}
            </label>
          )}
          {id === "docx" && (
            <label className="office-field">
              {t("format")}
              <select
                value={docFormat}
                onChange={(event) => {
                  invalidate();
                  setDocFormat(event.target.value as typeof docFormat);
                }}
              >
                <option value="txt">{t("text")} (TXT)</option>
                <option value="html">HTML</option>
              </select>
            </label>
          )}
          {id === "pdf-split" && (
            <label className="office-field">
              {t("groups")}
              <textarea
                rows={3}
                value={range}
                placeholder="1-3; 4, 6"
                onChange={(event) => {
                  invalidate();
                  setRange(event.target.value);
                }}
              />
            </label>
          )}
          {id === "pdf-pages" && (
            <div className="office-order-controls">
              <label className="office-field">
                {t("defineOrder")}
                <input
                  value={order}
                  placeholder="3, 1-2, 5:90"
                  aria-invalid={orderError || undefined}
                  onChange={(event) => {
                    setOrder(event.target.value);
                    setOrderError(false);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      applyOrder();
                    }
                  }}
                />
              </label>
              <button
                type="button"
                className="office-button"
                disabled={!entries[0]?.pages}
                onClick={applyOrder}
              >
                {t("apply")}
              </button>
              {orderError && (
                <p className="office-error-text" role="alert">
                  {t("invalidPages")}
                </p>
              )}
            </div>
          )}
          {id === "pdf-image" && (
            <>
              <label className="office-field">
                {t("threshold")}
                <input
                  value={range}
                  placeholder="1-3, 6"
                  onChange={(event) => {
                    invalidate();
                    setRange(event.target.value);
                  }}
                />
              </label>
              <label className="office-field">
                {t("format")}
                <select
                  value={imageFormat}
                  onChange={(event) => {
                    invalidate();
                    setImageFormat(event.target.value as RenderFormat);
                  }}
                >
                  <option value="image/png">PNG</option>
                  <option value="image/jpeg">{t("jpeg")}</option>
                </select>
              </label>
              <label className="office-field">
                {t("scale")}
                <select
                  value={scale}
                  onChange={(event) => {
                    invalidate();
                    setScale(event.target.value);
                  }}
                >
                  {["1", "1.5", "2", "3", "4"].map((factor) => (
                    <option key={factor} value={factor}>
                      {num.format(Number(factor))}×
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
          {id === "image-pdf" && (
            <>
              <label className="office-field">
                {t("paper")}
                <select
                  value={paper}
                  onChange={(event) => {
                    invalidate();
                    setPaper(event.target.value as Paper);
                  }}
                >
                  <option value="fit">{t("fitImage")}</option>
                  <option value="a4">A4</option>
                  <option value="letter">{t("letter")}</option>
                </select>
              </label>
              <label className="office-field">
                {t("margin")}
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="any"
                  value={margin}
                  onChange={(event) => {
                    invalidate();
                    setMargin(event.target.value);
                  }}
                />
              </label>
            </>
          )}
          {canName && (
            <>
              <label className="office-field">
                {t("fileName")}
                <input
                  type="text"
                  value={customName}
                  placeholder={defaultName}
                  spellCheck={false}
                  onChange={(event) => {
                    invalidate();
                    setCustomName(event.target.value);
                  }}
                />
              </label>
              <div className="office-summary">
                <FileText size={18} aria-hidden="true" />
                <div>
                  <strong>{output}</strong>
                  <span className="office-note">
                    {t(
                      "qtyPages",
                      num.format(
                        id === "image-pdf"
                          ? validEntries.length
                          : id === "pdf-pages"
                            ? pages.length
                            : validEntries.reduce(
                                (total, entry) => total + (entry.pages ?? 0),
                                0,
                              ),
                      ),
                    )}
                  </span>
                </div>
              </div>
            </>
          )}
          {id === "pdf-merge" && validEntries.length === 1 && !detailing && (
            <span className="office-note">{t("needsTwoPdfs")}</span>
          )}
          <button
            type="submit"
            className="office-button office-primary"
            disabled={blocked}
          >
            <ArrowRight size={17} aria-hidden="true" />
            {t(id in action ? action[id as keyof typeof action] : "run")}
          </button>
        </section>
      </fieldset>
      {busy && (
        <div className="office-progress">
          <div role="status" className="office-progress-status">
            <span>
              {t("working")}
              {working
                ? ` ${num.format(working.done)} / ${num.format(working.total)}`
                : ""}
            </span>
            <progress
              aria-label={t("working")}
              value={working?.done}
              max={working?.total}
            />
          </div>
          <button
            type="button"
            className="office-button"
            onClick={() => active.current?.abort()}
          >
            <X size={17} aria-hidden="true" />
            {t("cancel")}
          </button>
        </div>
      )}
      {cancelled && (
        <div role="status" className="office-status">
          {t("cancelled")}
        </div>
      )}
      {result && (
        <>
          <Failures failures={result.failures} t={t} />
          {!!result.files.length && (
            <Downloads
              key={resultId}
              files={result.files}
              t={t}
              locale={locale}
              onDownload={(zip, count) =>
                track("download", {
                  tool: id,
                  format: zip ? "zip" : format,
                  from,
                  count,
                  size: sizeBucket(input.current.bytes),
                })
              }
              onCopy={() => track("copy", { tool: id, format, from })}
            />
          )}
        </>
      )}
    </form>
  );
}
