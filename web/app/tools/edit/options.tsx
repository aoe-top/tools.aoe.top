import type { Message, Translate } from "./messages";
import type { SqlLanguage } from "sql-formatter";
import type { Options, ToolId } from "./model";

type StringOption = { [K in keyof Options]: Options[K] extends string ? K : never }[keyof Options];
type ToggleOption = Exclude<keyof Options, StringOption>;

const dialects = [
  ["sql", "Standard SQL"], ["mysql", "MySQL"], ["postgresql", "PostgreSQL"], ["sqlite", "SQLite"],
  ["transactsql", "Transact-SQL"], ["plsql", "PL/SQL"], ["bigquery", "BigQuery"], ["snowflake", "Snowflake"],
  ["redshift", "Redshift"], ["spark", "Spark SQL"], ["hive", "Hive"], ["db2", "Db2"],
  ["mariadb", "MariaDB"], ["trino", "Trino"], ["duckdb", "DuckDB"], ["n1ql", "N1QL"],
  ["clickhouse", "ClickHouse"], ["db2i", "Db2 for i"],
  ["tidb", "TiDB"], ["tsql", "T-SQL"], ["singlestoredb", "SingleStoreDB"],
] as const satisfies readonly (readonly [SqlLanguage, string])[];

const formatters: ToolId[] = [
  "json-formatter", "xml-formatter", "html-formatter", "css-formatter", "js-formatter", "sql-formatter",
];

export function ToolOptions({ id, options, update, t }: {
  id: ToolId;
  options: Options;
  update: <K extends keyof Options>(key: K, value: Options[K]) => void;
  t: Translate;
}) {
  function select(key: StringOption, label: Message, values: readonly (readonly [string, string])[]) {
    return <label className="xm-edit-field">
      <span>{t(label)}</span>
      <select value={options[key]} onChange={(event) => update(key, event.target.value)}>
        {values.map(([value, caption]) => <option key={value} value={value}>{caption}</option>)}
      </select>
    </label>;
  }
  function toggle(key: ToggleOption, label: Message) {
    return <label className="xm-edit-toggle">
      <input type="checkbox" checked={options[key]} onChange={(event) => update(key, event.target.checked)} />
      <span>{t(label)}</span>
    </label>;
  }
  function field(key: StringOption, label: Message, compact = false) {
    return <label className={compact ? "xm-edit-field xm-edit-field-small" : "xm-edit-field xm-edit-field-wide"}>
      <span>{t(label)}</span>
      <input type="text" value={options[key]} spellCheck={false} autoCapitalize="off" autoComplete="off"
        maxLength={compact ? 12 : 100_000} onChange={(event) => update(key, event.target.value)} />
    </label>;
  }
  function modes(...keys: Message[]) {
    return keys.map((key) => [key, t(key)] as const);
  }

  return <>
    {(formatters.includes(id) || id === "json-yaml") && select("indent", "indent", [
      ["2", t("spaces2")], ["4", t("spaces4")], ...(id === "json-yaml" ? [] : [["tab", t("tabs")]] as const),
    ])}
    {id === "js-formatter" && toggle("module", "module")}
    {id === "sql-formatter" && <>
      {select("dialect", "dialect", dialects)}
      {select("keywords", "keywords", modes("preserve", "upper", "lower"))}
    </>}
    {id === "json-yaml" && select("direction", "direction", [["jsonToYaml", "JSON → YAML"], ["yamlToJson", "YAML → JSON"]])}
    {id === "regex" && <>
      {select("regexMode", "mode", [["matches", t("matchMode")], ["replace", t("replace")]])}
      {field("pattern", "pattern")}{field("flags", "flags", true)}
      {options.regexMode === "replace" && field("replacement", "replacement")}
    </>}
    {id === "diff" && <>
      {select("diffMode", "mode", [["lines", t("byLine")], ["characters", t("byCharacter")]])}
      {toggle("ignoreWhitespace", "ignoreWhitespace")}
    </>}
    {id === "sort" && <>
      {select("order", "order", modes("asc", "desc", "random"))}
      {options.order !== "random" && select("sortMode", "mode", modes("natural", "alpha", "numeric"))}
    </>}
    {(id === "deduplicate" || (id === "sort" && options.order !== "random") || id === "replace") && toggle("ignoreCase", "ignoreCase")}
    {(id === "deduplicate" || id === "sort") && <>
      {toggle("trim", "trim")}{toggle("skipEmpty", "skipEmpty")}
    </>}
    {id === "case" && select("caseMode", "mode", [
      ...modes("upper", "lower", "title", "sentence"),
      ["camel", "camelCase"], ["pascal", "PascalCase"], ["snake", "snake_case"],
      ["kebab", "kebab-case"], ["constant", "CONSTANT_CASE"],
    ])}
    {id === "replace" && <>
      {field("pattern", "find")}{field("replacement", "replacement")}
      {toggle("regex", "regex")}{toggle("replaceAll", "replaceAll")}
    </>}
    {id === "unicode" && select("unicodeMode", "mode", [
      ["escape", t("unicodeEscape")], ["decode", t("unicodeDecode")], ["points", t("unicodePoints")],
      ["htmlDecimal", t("htmlDecimal")], ["htmlHex", t("htmlHex")], ["htmlDecode", t("htmlDecode")],
    ])}
  </>;
}
