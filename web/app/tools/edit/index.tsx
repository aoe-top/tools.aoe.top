import { Braces, Check, Clipboard, Download, FileUp, LockKeyhole, Play, Square, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type Ref } from "react";
import { sizeBucket, track, type TrackEvent } from "../../track";
import { getTranslator, type Message } from "./messages";
import { defaults, displayLimit, examples, getLang, inputLimit, isToolId, locales,
  type Action, type Job, type Options, type Reply, type Result, type ToolId } from "./model";
import { ToolOptions } from "./options";
import { DiffComparison, EditButton, HtmlPreview, JsonTree, MarkdownPreview, Metrics, Pane, RegexMatches, displayText } from "./panes";
import "./edit.css";

type Failure = Extract<Reply, { issue: string }> | { issue: "fileFailed" };
type OpenFile = (file: File, side: "source" | "other") => Promise<void>;

const runLabels: Partial<Record<ToolId, Message>> = {
  "json-yaml": "convert", regex: "test", "word-count": "count", diff: "compare",
  deduplicate: "deduplicate", sort: "sort", case: "convert", replace: "replace", markdown: "preview", unicode: "convert",
};

const fileTypes: Partial<Record<ToolId, string>> = {
  "json-formatter": "json", "xml-formatter": "xml", "html-formatter": "html",
  "css-formatter": "css", "js-formatter": "js", "sql-formatter": "sql", markdown: "html", diff: "patch",
};

const emptyCount = { words: 0, characters: 0, noSpaces: 0, lines: 0, paragraphs: 0, bytes: 0, readingTime: 0 };

function readPosition(text: string, offset: number) {
  let line = 1;
  let start = 0;
  for (let i = 0; i < offset; i++) {
    if (text[i] === "\r" && text[i + 1] === "\n") i++;
    else if (text[i] !== "\n" && text[i] !== "\r") continue;
    start = i + 1;
    line++;
  }
  return { line, column: offset - start + 1 };
}

function saveFile(value: string, name: string) {
  const url = URL.createObjectURL(new Blob([value], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function InputPane({ side, value, label, inputRef, invalid, onChange, clear, openFile, t }: {
  side: "source" | "other";
  value: string;
  label: string;
  inputRef: Ref<HTMLTextAreaElement>;
  invalid?: boolean;
  onChange: (value: string) => void;
  clear: () => void;
  openFile: OpenFile;
  t: ReturnType<typeof getTranslator>;
}) {
  const picker = useRef<HTMLInputElement>(null);
  return <Pane title={label} actions={<>
    <input type="file" ref={picker} hidden onChange={(event) => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = "";
      if (file) void openFile(file, side);
    }} />
    <EditButton icon={<FileUp aria-hidden />} onClick={() => picker.current?.click()}>{t("openFile")}</EditButton>
    <EditButton icon={<Trash2 aria-hidden />} disabled={!value} onClick={clear}>{t("clear")}</EditButton>
  </>}>
    <textarea ref={inputRef} className="xm-edit-editor" aria-label={label} aria-invalid={invalid}
      value={value} onChange={(event) => onChange(event.target.value)} maxLength={inputLimit} wrap="off"
      spellCheck={false} autoCapitalize="off" autoComplete="off" />
  </Pane>;
}

function Workspace({ id, lang }: { id: ToolId; lang: string }) {
  const language = getLang(lang);
  const locale = locales[language];
  const t = getTranslator(language);
  const [source, setSource] = useState("");
  const [other, setOther] = useState("");
  const [options, setOptions] = useState<Options>(defaults);
  const [result, setResult] = useState<Result>();
  const [failure, setFailure] = useState<Failure>();
  const [running, setRunning] = useState(false);
  const [clipboard, setClipboard] = useState<"copied" | "copyFailed">();
  const [visual, setVisual] = useState(id === "markdown");
  const sourceRef = useRef<HTMLTextAreaElement>(null);
  const otherRef = useRef<HTMLTextAreaElement>(null);
  const outputRef = useRef<HTMLTextAreaElement>(null);
  const active = useRef<{ worker: Worker; timeout: ReturnType<typeof setTimeout> } | null>(null);
  const autoRun = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileVersion = useRef({ source: 0, other: 0 });
  const revision = useRef(0);
  const compare = id === "diff";
  const markdown = id === "markdown";
  const json = id === "json-formatter";
  const html = id === "html-formatter";
  const hasView = markdown || html || json;
  const regexReplace = id === "regex" && options.regexMode === "replace";
  const wordCount = id === "word-count";
  const live = id === "regex" || markdown || wordCount;
  // Events go out for the JSON formatter only, with the input size bucket and never the text.
  const send = useCallback((event: TrackEvent, size?: number) => {
    if (json) track(event, { tool: id, format: "json", size: size === undefined ? undefined : sizeBucket(size) });
  }, [id, json]);

  const cancel = useCallback(() => {
    if (autoRun.current !== null) {
      clearTimeout(autoRun.current);
      autoRun.current = null;
    }
    const current = active.current;
    if (!current) return;
    clearTimeout(current.timeout);
    current.worker.terminate();
    active.current = null;
  }, []);

  useEffect(() => () => {
    cancel();
    if (copyTimer.current !== null) clearTimeout(copyTimer.current);
    fileVersion.current.source++;
    fileVersion.current.other++;
    revision.current++;
  }, [cancel]);

  const run = useCallback((action: Action) => {
    cancel();
    setRunning(false);
    setFailure(undefined);
    setResult(undefined);
    setClipboard(undefined);
    if (source.length + other.length > inputLimit) {
      setFailure({ issue: "tooLarge" });
      return;
    }
    const job: Job = { id, source, other, locale, options, action };
    try {
      const worker = new Worker(new URL("./edit.worker.ts", import.meta.url), { type: "module" });
      function finish(reply: Reply) {
        if (active.current?.worker !== worker) return;
        cancel();
        setRunning(false);
        if ("result" in reply) {
          setResult(reply.result);
          send("tool_success", new Blob([source]).size);
        } else setFailure(reply);
      }
      const timeout = setTimeout(() => finish({ issue: "timeout" }), 4000);
      active.current = { worker, timeout };
      setRunning(true);
      worker.onmessage = (event: MessageEvent<Reply>) => finish(event.data);
      worker.onerror = () => finish({ issue: "workerError" });
      worker.onmessageerror = () => finish({ issue: "workerError" });
      worker.postMessage(job);
    } catch {
      cancel();
      setRunning(false);
      setFailure({ issue: "workerError" });
    }
  }, [cancel, id, locale, options, other, send, source]);

  useEffect(() => {
    if (!live || (id === "regex" ? !options.pattern : !source)) return;
    autoRun.current = setTimeout(() => {
      autoRun.current = null;
      run("run");
    }, 280);
    return cancel;
  }, [cancel, id, live, options.pattern, run, source]);

  function invalidate() {
    cancel();
    revision.current++;
    setRunning(false);
    setResult(undefined);
    setFailure(undefined);
    setClipboard(undefined);
  }

  function edit(side: "source" | "other", value: string) {
    fileVersion.current[side]++;
    invalidate();
    if (side === "source") setSource(value);
    else setOther(value);
  }

  async function openFile(file: File, side: "source" | "other") {
    const version = ++fileVersion.current[side];
    if (file.size > inputLimit * 3) {
      setFailure({ issue: "tooLarge" });
      return;
    }
    try {
      const value = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
      if (fileVersion.current[side] !== version) return;
      if (value.length > inputLimit) setFailure({ issue: "tooLarge" });
      else edit(side, value);
    } catch {
      if (fileVersion.current[side] === version) setFailure({ issue: "fileFailed" });
    }
  }

  function useExample() {
    const yamlMode = id === "json-yaml" && options.direction === "yamlToJson";
    const decode = id === "unicode" && options.unicodeMode === "decode";
    edit("source", id === "unicode" && options.unicodeMode === "htmlDecode" ? "&#19990;&#30028; &amp; &#x1F680;"
      : yamlMode ? "name: Demo\ntags:\n  - web\n  - tools\nenabled: true\n"
      : decode ? "\\u4e16\\u754c \\u{1f680}" : examples[id]);
    if (compare) edit("other", "alpha\ngamma\ndelta\n");
    if (id === "regex") setOptions({ ...options, pattern: "(?<name>\\w+): (\\d+)", flags: "g", replacement: "$<name> ($2)" });
    if (id === "replace") setOptions({ ...options, pattern: "Tea", replacement: "Coffee", regex: false });
  }

  async function copy(value: string, fallback: "out" | "other" | "none" = "out") {
    const currentRevision = revision.current;
    if (copyTimer.current !== null) clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(value);
      send("copy");
      if (revision.current !== currentRevision) return;
      setClipboard("copied");
      copyTimer.current = setTimeout(() => setClipboard(undefined), 2200);
    } catch {
      if (revision.current !== currentRevision) return;
      setClipboard("copyFailed");
      if (fallback !== "none") {
        if (hasView) setVisual(false);
        requestAnimationFrame(() => {
          const editor = fallback === "other" ? otherRef.current : outputRef.current;
          editor?.focus();
          editor?.select();
        });
      }
    }
  }

  function goToError(offset: number) {
    const editor = sourceRef.current;
    if (!editor) return;
    // Textarea DOM values use LF even when a loaded file used CRLF.
    const domOffset = source.slice(0, offset).replace(/\r\n/gu, "\n").length;
    const { line } = readPosition(source, offset);
    editor.focus();
    editor.setSelectionRange(domOffset, domOffset + 1);
    editor.scrollTop = Math.max(0, line - 2) * parseFloat(getComputedStyle(editor).lineHeight);
  }

  const output = result?.output;
  const ext = id === "json-yaml" ? options.direction === "yamlToJson" ? "json" : "yaml" : fileTypes[id] ?? "txt";
  const canMinify = json || html || id === "css-formatter" || id === "xml-formatter" || id === "js-formatter";
  const canValidate = id === "json-formatter" || id === "xml-formatter";
  const offset = failure && "offset" in failure ? failure.offset : undefined;
  const errorPosition = offset === undefined ? undefined : readPosition(source, offset);
  const errDetail = failure && "detail" in failure ? failure.detail : undefined;
  const focusInvalid = failure?.issue === "invalidJson" || failure?.issue === "invalidXml";
  const metrics = result?.metrics ?? (wordCount ? emptyCount : undefined);

  return <div className="xm-edit" data-edit-tool={id}>
    <div className="xm-edit-toolbar">
      <div className="xm-edit-actions">
        <EditButton primary icon={<Play aria-hidden />} onClick={() => { setVisual(markdown); run("run"); }} disabled={running}>{t(regexReplace ? "replace" : runLabels[id] ?? "format")}</EditButton>
        {canMinify && <EditButton onClick={() => { setVisual(false); run("minify"); }} disabled={running}>{t("minify")}</EditButton>}
        {canValidate && <EditButton onClick={() => run("validate")} disabled={running}>{t("validate")}</EditButton>}
        <EditButton icon={<Braces aria-hidden />} onClick={useExample}>{t("example")}</EditButton>
        {running && <EditButton icon={<Square aria-hidden />} onClick={() => { cancel(); setRunning(false); }}>{t("stop")}</EditButton>}
      </div>
      <span className="xm-edit-local"><LockKeyhole aria-hidden />{t("local")}</span>
    </div>
    <div className="xm-edit-options">
      <ToolOptions id={id} options={options} t={t} update={(key, value) => {
        invalidate();
        setOptions((prior) => ({ ...prior, [key]: value }));
      }} />
    </div>
    <div className={wordCount ? "xm-edit-panes xm-edit-single" : "xm-edit-panes"}>
      <InputPane side="source" label={t(compare ? "before" : "input")} value={source} inputRef={sourceRef}
        invalid={focusInvalid} onChange={(value) => edit("source", value)} clear={() => edit("source", "")} openFile={openFile} t={t} />
      {compare ? <InputPane side="other" label={t("after")} value={other} inputRef={otherRef}
        onChange={(value) => edit("other", value)} clear={() => edit("other", "")} openFile={openFile} t={t} />
        : !wordCount && <Pane title={t("output")} actions={<>
          <EditButton icon={<Clipboard aria-hidden />} disabled={output === undefined} onClick={() => void copy(output ?? "")}>{t("copy")}</EditButton>
          <EditButton icon={<Download aria-hidden />} disabled={output === undefined} onClick={() => {
            saveFile(output ?? "", id + "." + ext);
            send("download");
          }}>{t("download")}</EditButton>
          {markdown && <EditButton icon={<Download aria-hidden />} disabled={result?.plainText === undefined}
            onClick={() => saveFile(result?.plainText ?? "", "markdown.txt")}>{t("downloadText")}</EditButton>}
        </>} footer={hasView ? <div className="xm-edit-actions">
          <EditButton pressed={visual} onClick={() => {
            setVisual(true);
            if (source && output === undefined && !running) run("run");
          }}>{t(json ? "tree" : "preview")}</EditButton>
          <EditButton pressed={!visual} onClick={() => setVisual(false)}>{t(json ? "jsonSource" : "htmlSource")}</EditButton>
        </div> : undefined}>
          {json && visual ? <JsonTree result={result ?? {}} t={t} /> : (markdown || html) && visual ? (
            result?.preview !== undefined ? (html ? <HtmlPreview html={result.preview} t={t} /> : <MarkdownPreview html={result.preview} />)
              : <p className="xm-edit-markdown">{output !== undefined ? t("previewTooLarge") : ""}</p>
          ) : <>
            <textarea ref={outputRef} className="xm-edit-editor" aria-label={t(markdown ? "htmlSource" : "output")} wrap="off"
              value={displayText(output ?? "")} readOnly spellCheck={false} />
            {(output?.length ?? 0) > displayLimit && <p className="xm-edit-feedback">{t("shortened")}</p>}
          </>}
        </Pane>}
    </div>
    <div className="xm-edit-status" aria-live="polite">
      {running && <p>{t("running")}</p>}
      {result?.valid && <p className="xm-edit-success"><Check aria-hidden />{t("valid")}</p>}
      {clipboard && <p className={clipboard === "copied" ? "xm-edit-success" : "xm-edit-error"}>{t(clipboard)}</p>}
    </div>
    {failure && <div className="xm-edit-error xm-edit-error-panel" role="alert">
      <p>{t(failure.issue)}{errorPosition && <> {t("line")} {errorPosition.line}, {t("column")} {errorPosition.column}.</>}</p>
      {errDetail && <code>{errDetail}</code>}
      {offset !== undefined && <EditButton onClick={() => goToError(offset)}>{t("goTo")}</EditButton>}
    </div>}
    {metrics && <Metrics metrics={metrics} locale={locale} t={t} moreMatches={result?.truncated} />}
    {result?.matches && <RegexMatches matches={result.matches} truncated={result.truncated} t={t} />}
    {compare && <>
      {result && <DiffComparison result={result} t={t} />}
      <div className="xm-edit-actions xm-edit-diff-actions">
        <EditButton icon={<Clipboard aria-hidden />} disabled={!other} onClick={() => void copy(other, "other")}>{t("copyAfter")}</EditButton>
        <EditButton disabled={!output} onClick={() => void copy(output ?? "", "none")}>{t("copyPatch")}</EditButton>
        <EditButton icon={<Download aria-hidden />} disabled={!output} onClick={() => saveFile(output ?? "", "text-diff.patch")}>{t("downloadPatch")}</EditButton>
      </div>
    </>}
  </div>;
}

export default function EditTools({ id, lang }: { id: string; lang: string }) {
  return isToolId(id) ? <Workspace key={id} id={id} lang={lang} /> : null;
}
