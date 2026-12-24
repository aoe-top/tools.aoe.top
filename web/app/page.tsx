import {
  lazy,
  Suspense,
  useEffect,
  useState,
  type ComponentType,
  type CSSProperties,
} from "react";
import {
  useLoaderData,
  useLocation,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import { ChevronDown, Globe, Moon, Sun } from "lucide-react";
import { languages, ids, groups, categories } from "./registry";
import { metadata, resolvePage, switchPath, type Page } from "./site";
import { Dropdown } from "./components/ui/dropdown-menu";
import Directory, {
  Crumbs,
  Save,
  Quick,
  type Visit,
  type DirectoryProps,
} from "./components/directory";
import { Icon } from "./icons";
import { Ad, ServicesProvider } from "./components/privacy";
import { Promos } from "./monetization";
import { Guide, Info } from "./components/content";
import { pageData, type PageData } from "./content/load";
import type { Preset } from "./content/types";
// Only ship the current page's guide, long-form body and variant links to each prerendered page.
export function loader({ request }: LoaderFunctionArgs) {
  return pageData(resolvePage(new URL(request.url).pathname));
}
export function shouldRevalidate() {
  return false;
}

export const meta: MetaFunction<typeof loader> = ({ location, loaderData }) =>
  metadata(location.pathname, location.search, loaderData);
// Tool modules receive `preset` on variant pages; each module decides which keys it reads.
const modules = import.meta.glob<{
  default: ComponentType<{ lang: string; id: string; preset?: Preset }>;
}>("./tools/*/index.tsx");
const tools = Object.fromEntries(
  Object.entries(modules).map(([path, load]) => [
    path.split("/")[2],
    lazy(load),
  ]),
);
// Mounted workspace height in px (en, wider than 950px / 950px and narrower), so the loading
// placeholder holds the space and the text below does not move when the tool appears. A variant
// whose preset changes the tool's height has its own "tool/variant" row; others use the tool's.
const reserve: Record<string, [number, number]> = {
  password: [657, 835],
  aes: [494, 705],
  hash: [494, 793],
  hmac: [581, 881],
  base64: [494, 705],
  url: [434, 645],
  ip: [220, 292],
  whois: [182, 258],
  subnet: [130, 208],
  punycode: [130, 208],
  "json-formatter": [582, 849],
  "xml-formatter": [521, 788],
  "html-formatter": [582, 797],
  "css-formatter": [521, 736],
  "js-formatter": [521, 736],
  "sql-formatter": [521, 736],
  "json-yaml": [521, 736],
  regex: [521, 812],
  "word-count": [542, 686],
  diff: [577, 896],
  deduplicate: [497, 764],
  sort: [521, 840],
  case: [521, 736],
  replace: [521, 864],
  markdown: [441, 615],
  unicode: [521, 736],
  "excel-csv": [355, 528],
  "csv-json": [269, 508],
  docx: [209, 328],
  "pdf-merge": [288, 403],
  "pdf-split": [246, 374],
  "pdf-pages": [424, 535],
  "pdf-image": [381, 492],
  "image-pdf": [460, 583],
  "image-converter": [394, 470],
  "image-compressor": [479, 555],
  "image-resize": [621, 697],
  "image-crop": [336, 412],
  "image-watermark": [652, 728],
  "color-picker": [514, 590],
  "qr-generator": [475, 790],
  "qr-reader": [193, 301],
  calculator: [464, 542],
  units: [829, 1243],
  "base-converter": [209, 279],
  timestamp: [242, 311],
  date: [279, 371],
  percent: [269, 339],
  random: [511, 581],
  uuid: [424, 493],
  "color-converter": [459, 559],
  storage: [1062, 1568],
  "excel-csv/csv-to-excel": [209, 390],
  "image-converter/png-to-jpg": [428, 504],
  "image-converter/webp-to-png": [319, 395],
  "image-compressor/target-size": [763, 839],
  "date/add-days": [329, 399],
  "units/fahrenheit-to-celsius": [475, 762],
};
function Tool(props: DirectoryProps & { data: PageData | null }) {
  const { p, data } = props,
    { t, lang, id, cat, variant, preset } = p,
    [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const Work =
    tools[
      (
        {
          developer: "edit",
          text: "edit",
          crypto: "local",
          calculate: "local",
          image: "media",
        } as Record<string, string>
      )[cat] || cat
    ];
  const [wide, narrow] = reserve[id + "/" + variant] ||
    reserve[id] || [240, 240];
  const loading = (
    <div
      className="panel loading"
      role="status"
      style={
        { "--wide": wide + "px", "--narrow": narrow + "px" } as CSSProperties
      }
    >
      {t.loading}
    </div>
  );
  return (
    <>
      <Crumbs p={p} />
      <div className="heading pagehead">
        <div className="title">
          <span className="ic">
            <Icon id={id} size={24} />
          </span>
          <div>
            <h1>{p.heading}</h1>
            <p className="sub">{p.description}</p>
          </div>
        </div>
        <Save {...props} id={id} large />
      </div>
      <div className="workspace" data-tool={id}>
        <Suspense fallback={loading}>
          {mounted && Work ? (
            <Work key={id} {...{ lang, id, preset }} />
          ) : (
            loading
          )}
        </Suspense>
      </div>
      <Ad slot="bottom" />
      <Guide p={p} data={data} />
      <Promos p={p} />
      <Ad slot="side" />
    </>
  );
}
function detectLanguage() {
  return (
    navigator.languages
      .map((code) => code.toLowerCase().split("-")[0])
      .map((l) => (l === "ja" ? "jp" : l))
      .find((l) => Object.hasOwn(languages, l)) || "en"
  );
}
function Header({ p }: { p: Page }) {
  const [theme, changeTheme] = useState("auto"),
    { lang, t, base, section } = p;
  useEffect(() => {
    function sync() {
      try {
        changeTheme(localStorage.getItem("theme") || "auto");
      } catch {}
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme:dark)");
    function apply() {
      document.documentElement.classList.toggle(
        "dark",
        theme === "dark" || (theme === "auto" && mq.matches),
      );
    }
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
  const nav = ["home", "favorites", "recent"].map((k) => {
    const selected =
      section === k ||
      (k === "home" && ["category", "tools"].includes(section));
    return (
      <a
        key={k}
        className={selected ? "on" : ""}
        aria-current={selected ? "page" : undefined}
        href={base + (k === "home" ? "" : "/" + k)}
      >
        <Icon id={k} size={16} />
        {p.label(k)}
      </a>
    );
  });
  return (
    <>
      <header className="top">
        <div className="wrap topnav">
          <a className="brand" href={base}>
            <img
              src="/logo-mt.png"
              width={35}
              height={35}
              className="dark:invert"
              alt=""
            />
            {t.brand}
          </a>
          <nav className="nav">{nav}</nav>
          <div className="action">
            <Dropdown
              label={t.lang}
              value={lang}
              items={{ auto: t.browser, ...languages }}
              onChange={(l) => {
                document.cookie = `lang=${l === "auto" ? "" : l}; Max-Age=${l === "auto" ? 0 : 31536000}; Path=/; SameSite=Lax`;
                window.location.assign(
                  switchPath(p, l === "auto" ? detectLanguage() : l) +
                    location.search,
                );
              }}
            >
              <Globe size={17} />
              <span className="langlabel">
                {languages[lang]} <ChevronDown size={13} />
              </span>
            </Dropdown>
            <span className="sep" />
            <Dropdown
              label={t.theme}
              value={theme}
              items={{ light: t.light, dark: t.dark, auto: t.auto }}
              onChange={(v) => {
                changeTheme(v);
                try {
                  localStorage.setItem("theme", v);
                } catch {}
              }}
            >
              <Sun className="sun" size={20} />
              <Moon className="moon" size={20} />
            </Dropdown>
          </div>
        </div>
      </header>
      <nav className="mobile bottom">{nav}</nav>
    </>
  );
}
function read<T>(key: string, fallback: T[] = []): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return fallback;
  }
}
const latestFavorites = (fallback: string[] = []) => [
  ...new Set(
    read<string>("favorites", fallback).filter((v) => ids.includes(v)),
  ),
];
const latestVisits = () =>
  read<Visit>("recent").filter(
    (v) =>
      ids.includes(v?.id) &&
      Number.isFinite(v.time) &&
      Math.abs(v.time) < 8640000000000000,
  );
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {}
}
export default function AppPage() {
  const location = useLocation(),
    data = useLoaderData<typeof loader>() as PageData | null,
    p = resolvePage(location.pathname, data),
    { t, section, id } = p;
  const [favorites, setFavorites] = useState<string[]>([]),
    [recent, setRecent] = useState<Visit[]>([]),
    [toast, notify] = useState<{ msg: string; undo?: () => void }>();
  function changeRecent(a: Visit[]) {
    setRecent(a);
    write("recent", a);
  }
  function save(list: string[]) {
    setFavorites(list);
    write("favorites", list);
  }
  function toggle(key: string) {
    const latest = latestFavorites(favorites),
      added = !latest.includes(key);
    save(added ? [key, ...latest] : latest.filter((x) => x !== key));
    notify({
      msg: added ? t.added : t.removed,
      undo: added
        ? undefined
        : () =>
            save([key, ...latestFavorites(latest).filter((x) => x !== key)]),
    });
  }
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => notify(undefined), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const sync = () => {
      setFavorites(latestFavorites());
      setRecent(latestVisits());
    };
    sync();
    if (id)
      changeRecent(
        [
          { id, time: Date.now() },
          ...latestVisits().filter((r) => r.id !== id),
        ].slice(0, 52),
      );
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [id]);
  useEffect(() => {
    document.documentElement.dataset.ready = "true";
    if (location.pathname === "/")
      window.location.replace("/" + detectLanguage() + location.search);
  }, []);
  const props = {
    p,
    favorites,
    recent,
    toggle,
    changeRecent: (next: Visit[]) => {
      const removed = recent.filter((old) => !next.includes(old));
      changeRecent(
        next.length
          ? latestVisits().filter(
              (v) =>
                !removed.some((old) => old.id === v.id && old.time === v.time),
            )
          : [],
      );
    },
  };
  return (
    <ServicesProvider p={p}>
      <Header p={p} />
      <main
        className={
          id
            ? "inner " +
              (["crypto", "network", "calculate"].includes(p.cat)
                ? "compact"
                : "")
            : ["terms", "privacy", "about"].includes(section)
              ? "copy"
              : ""
        }
      >
        {id ? (
          <Tool {...props} data={data} />
        ) : ["home", "category", "favorites", "recent"].includes(section) ? (
          <>
            <Directory {...props} links={data?.links} />
            <Promos p={p} />
          </>
        ) : section === "404" ? (
          <>
            <section className="empty">
              <span className="big accent">404</span>
              <h1>{t["404"]}</h1>
              <a href={p.base} className="btn primary">
                {t.home}
              </a>
            </section>
            <Quick p={p} />
          </>
        ) : (
          <>
            <Crumbs p={p} />
            <h1 className="heading">{p.title}</h1>
            {section === "sitemap" ? (
              categories.map((cat) => (
                <section key={cat} className="block">
                  <h2>
                    <a href={p.base + "/category/" + cat}>{p.label(cat)}</a>
                  </h2>
                  <div className="row flow map">
                    {groups[cat].map((k) => (
                      <a key={k} href={p.base + "/tools/" + k}>
                        {p.name(k)}
                      </a>
                    ))}
                    {data?.links
                      .filter((v) => groups[cat].includes(v.tool))
                      .map((v) => (
                        <a key={v.href} href={v.href}>
                          {v.name}
                        </a>
                      ))}
                  </div>
                </section>
              ))
            ) : (
              <Info p={p} />
            )}
          </>
        )}
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast.msg}{" "}
          {toast.undo && (
            <button
              onClick={() => {
                toast.undo?.();
                notify(undefined);
              }}
            >
              {t.undo}
            </button>
          )}
        </div>
      )}
    </ServicesProvider>
  );
}
export function ErrorBoundary() {
  const p = resolvePage(useLocation().pathname);
  return (
    <main className="empty">
      <h1>{p.t.error}</h1>
      <a href={p.base} className="btn">
        {p.t.home}
      </a>
    </main>
  );
}
