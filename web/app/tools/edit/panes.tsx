import { ChevronDown, ChevronUp } from "lucide-react";
import DOMPurify from "dompurify";
import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { Translate } from "./messages";
import { displayLimit, type CharSegment, type DiffLine, type JsonNode, type Match, type Result } from "./model";

export function EditButton({ children, icon, onClick, primary, disabled, pressed }: {
  children: ReactNode;
  icon?: ReactNode;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
  pressed?: boolean;
}) {
  return <button type="button" className={primary ? "xm-edit-button xm-edit-primary" : "xm-edit-button"}
    onClick={onClick} disabled={disabled} aria-pressed={pressed}>
    {icon}{children}
  </button>;
}

export function Pane({ title, actions, children, footer }: {
  title: string; actions?: ReactNode; children: ReactNode; footer?: ReactNode;
}) {
  const heading = useId();
  return <section className="xm-edit-pane" aria-labelledby={heading}>
    <div className="xm-edit-pane-bar">
      <span id={heading}>{title}</span>
      <div className="xm-edit-actions">{actions}</div>
    </div>
    {children}
    {footer && <div className="xm-edit-pane-footer">{footer}</div>}
  </section>;
}

export function MarkdownPreview({ html }: { html: string }) {
  const sanitized = useMemo(() => DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["a", "blockquote", "br", "code", "del", "em", "h1", "h2", "h3", "h4", "h5", "h6", "hr",
      "li", "ol", "p", "pre", "s", "span", "strong", "table", "tbody", "td", "th", "thead", "tr", "ul"],
    ALLOWED_ATTR: ["class", "start"],
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
  }), [html]);
  return <div className="xm-edit-markdown" dangerouslySetInnerHTML={{ __html: sanitized }} />;
}

export function HtmlPreview({ html, t }: { html: string; t: Translate }) {
  const document = `<!doctype html><html><head><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
    <style>html{color-scheme:light dark}body{font:15px/1.6 system-ui;margin:1rem;overflow-wrap:anywhere}
    pre{white-space:pre-wrap}table{border-collapse:collapse}td,th{border:1px solid gray;padding:4px 8px}</style>
    </head><body>${html}</body></html>`;
  return <>
    <iframe className="xm-edit-preview-frame" sandbox="" referrerPolicy="no-referrer" title={t("preview")} srcDoc={document} />
    <p className="xm-edit-feedback">{t("isolated")}</p>
  </>;
}

function TreeBranch({ node, root = false }: { node: JsonNode; root?: boolean }) {
  const label = node.key !== undefined && <span className="xm-edit-tree-key">{node.key}: </span>;
  if (!node.children) return <div className="xm-edit-leaf">{label}{node.value}</div>;
  const close = node.value === "[" ? "]" : "}";
  return <details open={root}>
    <summary>{label}{node.value}{node.children.length}{close}</summary>
    <div>{node.children.map((child, i) => <TreeBranch key={i} node={child} />)}</div>
  </details>;
}

export function JsonTree({ result, t }: { result: Result; t: Translate }) {
  return <div className="xm-edit-tree" aria-label={t("tree")} role="region" tabIndex={0}>
    {result.treeTruncated && <p className="xm-edit-feedback">{t("shortened")}</p>}
    {result.tree && <TreeBranch node={result.tree} root />}
  </div>;
}

export function Metrics({ metrics, locale, t, moreMatches }: {
  metrics: NonNullable<Result["metrics"]>; locale: string; t: Translate; moreMatches?: boolean;
}) {
  const numbers = new Intl.NumberFormat(locale);
  const seconds = new Intl.NumberFormat(locale, { style: "unit", unit: "second", unitDisplay: "short" });
  const minutes = new Intl.NumberFormat(locale, { style: "unit", unit: "minute", unitDisplay: "short" });
  return <dl className="xm-edit-metrics">
    {(Object.keys(metrics) as (keyof typeof metrics)[]).map((key) => {
      const value = metrics[key] ?? 0;
      const formatted = key === "readingTime"
        ? value < 60 ? seconds.format(value) : minutes.format(Math.ceil(value / 60))
        : numbers.format(value) + (key === "matches" && moreMatches ? "+" : "");
      return <div key={key}><dt>{t(key)}</dt><dd>{formatted}</dd></div>;
    })}
  </dl>;
}

export function RegexMatches({ matches, truncated, t }: { matches: Match[]; truncated?: boolean; t: Translate }) {
  if (!matches.length) return <p className="xm-edit-feedback">{t(truncated ? "truncated" : "noMatches")}</p>;
  return <div className="xm-edit-regex">
    {truncated && <p className="xm-edit-feedback">{t("truncated")}</p>}
    <ol className="xm-edit-match-list">
      {matches.map((entry, index) => <li key={index}>
        <div className="xm-edit-match-head"><code>{entry.value || t("emptyMatch")}</code>
          <span>{t("offset")} {entry.index}</span></div>
        {entry.groups.length > 0 && <dl className="xm-edit-captures" aria-label={t("groups")}>
          {entry.groups.map((value, i) => <div key={i}><dt>${i + 1}</dt><dd>{value ?? "—"}</dd></div>)}
          {Object.entries(entry.named ?? {}).map(([name, value]) => <div key={name}>
            <dt>{name}</dt><dd>{value ?? "—"}</dd>
          </div>)}
        </dl>}
      </li>)}
    </ol>
  </div>;
}

function Line({ line, kind }: { line?: DiffLine; kind?: "add" | "remove" }) {
  return <div className={kind ? "xm-edit-diff-line xm-edit-diff-" + kind : "xm-edit-diff-line"}>
    <span className="xm-edit-line-number">{line?.number}</span>
    <span className="xm-edit-line-sign">{kind === "add" ? "+" : kind === "remove" ? "−" : ""}</span>
    <code>{line?.value}</code>
  </div>;
}

function CharacterDiff({ segments, unified }: { segments: CharSegment[]; unified: boolean }) {
  function render(exclude?: CharSegment["kind"]) {
    return <code>{segments.map(({ kind, value, group }, i) => {
      if (kind === exclude) return null;
      if (kind === "same") return value;
      const Tag = kind === "added" ? "ins" : "del";
      return <Tag key={i} data-group={group} className={kind === "added" ? "xm-edit-diff-add" : "xm-edit-diff-remove"}>
        {value.replaceAll("\n", "↵\n")}
      </Tag>;
    })}</code>;
  }
  return <div className={unified ? "xm-edit-characters" : "xm-edit-characters xm-edit-diff-row"}>
    {unified ? render() : <>{render("added")}{render("removed")}</>}
  </div>;
}

export function DiffComparison({ result, t }: { result: Result; t: Translate }) {
  const [unified, setUnified] = useState(false);
  const [active, setActive] = useState(-1);
  const listing = useRef<HTMLDivElement>(null);
  const groups = useMemo(() => Array.from(new Set((result.rows ?? result.segments ?? [])
    .flatMap((row) => row.group ? [row.group] : []))), [result.rows, result.segments]);

  function jump(index: number) {
    const box = listing.current;
    const row = box?.querySelector<HTMLElement>('[data-group="' + groups[index] + '"]');
    if (!box || !row) return;
    box.scrollTop += row.getBoundingClientRect().top - box.getBoundingClientRect().top;
    setActive(index);
  }

  if (result.identical && !result.rows?.length) return <p className="xm-edit-feedback">{t("identical")}</p>;
  if (!result.rows?.length && !result.segments?.length) return null;

  return <div className="xm-edit-diff">
    <div className="xm-edit-pane-bar">
      <div className="xm-edit-actions">
        <EditButton pressed={!unified} onClick={() => setUnified(false)}>{t("sideBySide")}</EditButton>
        <EditButton pressed={unified} onClick={() => setUnified(true)}>{t("unified")}</EditButton>
      </div>
      {groups.length > 0 && <div className="xm-edit-actions">
        <span aria-live="polite">{t("change")} {active + 1} / {groups.length}</span>
        <EditButton icon={<ChevronUp aria-hidden />} disabled={active <= 0} onClick={() => jump(active - 1)}>{t("previousChange")}</EditButton>
        <EditButton icon={<ChevronDown aria-hidden />} disabled={active >= groups.length - 1} onClick={() => jump(active + 1)}>{t("nextChange")}</EditButton>
      </div>}
    </div>
    {!unified && <div className="xm-edit-diff-head"><span>{t("before")}</span><span>{t("after")}</span></div>}
    <div ref={listing} className="xm-edit-diff-list" tabIndex={0} aria-label={t("output")}>
      {result.segments && <CharacterDiff segments={result.segments} unified={unified} />}
      {result.rows?.map(({ before, after, group }, index) => <div
        className={unified ? "xm-edit-diff-row xm-edit-diff-unified" : "xm-edit-diff-row"}
        data-group={group} key={index}>
        {(!unified || before) && <Line line={before} kind={group && before ? "remove" : undefined} />}
        {(!unified || (after && group)) && <Line line={after} kind={group && after ? "add" : undefined} />}
      </div>)}
    </div>
    {result.diffTruncated && <p className="xm-edit-feedback">{t("shortened")}</p>}
  </div>;
}

export const displayText = (value: string) => value.length > displayLimit ? value.slice(0, displayLimit) : value;
