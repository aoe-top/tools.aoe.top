import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import {
  useLoaderData,
  useLocation,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";
import { ChevronDown, Globe, Moon, Sun } from "lucide-react";
import { languages, ids, groups, categories } from "./registry";
import { metadata, resolvePage, type Page } from "./site";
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
import { Guide, Info } from "./components/content";
import { guide } from "./locales/guides";
// Only ship the current tool's localized instructions to each prerendered page.
export function loader({ request }: LoaderFunctionArgs) {
  const p = resolvePage(new URL(request.url).pathname);
  return p.id ? guide(p.id, p.lang) : null;
}
export function shouldRevalidate() {
  return false;
}

export const meta: MetaFunction = ({ location }) =>
  metadata(location.pathname, location.search);
const modules = import.meta.glob<{
  default: ComponentType<{ lang: string; id: string }>;
}>("./tools/*/index.tsx");
const tools = Object.fromEntries(
  Object.entries(modules).map(([path, load]) => [
    path.split("/")[2],
    lazy(load),
  ]),
);
function Tool(props: DirectoryProps) {
  const guideText = useLoaderData<typeof loader>();
  const { p } = props,
    { t, lang, id, cat } = p,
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
  const loading = (
    <div className="panel loading" role="status">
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
            <h1>{p.title}</h1>
            <p className="sub">{p.description}</p>
          </div>
        </div>
        <Save {...props} id={id} large />
      </div>
      <div className="workspace" data-tool={id}>
        <Suspense fallback={loading}>
          {mounted && Work ? <Work key={id} {...{ lang, id }} /> : loading}
        </Suspense>
      </div>
      <Ad slot="bottom" />
      <Guide p={p} copy={guideText} />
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
                  "/" +
                    (l === "auto" ? detectLanguage() : l) +
                    p.suffix +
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
    p = resolvePage(location.pathname),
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
          <Tool {...props} />
        ) : ["home", "category", "favorites", "recent"].includes(section) ? (
          <Directory {...props} />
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
