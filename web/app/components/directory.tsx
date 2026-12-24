import { Button } from "./ui/button";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useNavigationType } from "react-router";
import {
  ArrowUpRight,
  ChevronRight,
  Search,
  SearchX,
  Star,
  X,
  Zap,
} from "lucide-react";
import { Icon } from "../icons";
import { categories, groups, ids, popular, locale } from "../registry";
import { results, sceneKeys, type Page } from "../site";
import { short } from "../locales/short";
import { Ad } from "./privacy";
import type { VariantLink } from "../content/load";
export type Visit = { id: string; time: number };
export type DirectoryProps = {
  p: Page;
  favorites: string[];
  toggle: (id: string) => void;
  recent: Visit[];
  changeRecent: (a: Visit[]) => void;
  /** Variant pages of this category, from the loader. */
  links?: VariantLink[];
};
export function Crumbs({ p }: { p: Page }) {
  return (
    <nav className="crumb">
      <a href={p.base}>{p.t.home}</a>
      <ChevronRight size={14} />
      {p.id && (
        <>
          <a href={p.base + "/category/" + p.cat}>{p.label(p.cat)}</a>
          <ChevronRight size={14} />
        </>
      )}
      {p.variant && (
        <>
          <a href={p.base + "/tools/" + p.id}>{p.name(p.id)}</a>
          <ChevronRight size={14} />
        </>
      )}
      <span>{p.crumb}</span>
    </nav>
  );
}
export function Quick({ p }: { p: Page }) {
  return (
    <>
      <div className="heading">
        <h2 className="title">
          <Zap size={19} />
          {p.t.popular}
        </h2>
      </div>
      <div className="tray">
        {popular.map((id, i) => (
          <a
            className="quick"
            href={`${p.base}/tools/${id}`}
            key={id}
            aria-label={p.name(id)}
          >
            <span className="ic">
              <Icon id={id} size={24} />
            </span>
            <span className="desktop">{p.name(id)}</span>
            <span className="only-mobile">
              {p.lang === "zh"
                ? [
                    "密码生成",
                    "IP 查询",
                    "JSON",
                    "图片压缩",
                    "二维码",
                    "时间戳",
                    "Base64",
                    "PDF 合并",
                  ][i]
                : p.name(id)}
            </span>
          </a>
        ))}
      </div>
    </>
  );
}
export function Save({
  p,
  id,
  favorites,
  toggle,
  large = false,
}: Pick<DirectoryProps, "p" | "favorites" | "toggle"> & {
  id: string;
  large?: boolean;
}) {
  const active = favorites.includes(id),
    label = active ? p.t.added : p.t.favorites;
  return (
    <button
      className={(large ? "btn save" : "star") + (active ? " on" : "")}
      aria-label={`${active ? p.t.remove : label} ${p.name(id)}`}
      aria-pressed={active}
      title={label}
      onClick={() => toggle(id)}
    >
      <Star size={large ? 17 : 16} fill={active ? "currentColor" : "none"} />
      {large && <span className="desktop">{label}</span>}
    </button>
  );
}
function Cards({
  list,
  props,
  active,
}: {
  list: string[];
  props: DirectoryProps;
  active?: string;
}) {
  const { p } = props;
  return (
    <div className="cards">
      {list.map((id) => (
        <article
          id={"card-" + id}
          className={"card" + (active === id ? " highlighted" : "")}
          key={id}
        >
          <span className="ic">
            <Icon id={id} />
          </span>
          <div className="grow">
            <b>
              <a href={`${p.base}/tools/${id}`}>{p.name(id)}</a>
            </b>
            <small>
              {p.lang === "zh" ? short[ids.indexOf(id)] : p.desc(id)}
            </small>
          </div>
          <Save {...props} id={id} />
        </article>
      ))}
    </div>
  );
}
function Personal(props: DirectoryProps) {
  const { p, recent, favorites, changeRecent } = props,
    { t, section } = p,
    saved = section === "favorites",
    length = saved ? favorites.length : recent.length;
  const day = (d: Date) =>
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  return (
    <>
      <Crumbs p={p} />
      <div className="heading pagehead">
        <h1 className="title">
          <Icon id={section} size={25} />
          {p.title}
          <span className="count">{length}</span>
        </h1>
        {!saved && length > 0 && (
          <Button
            variant="outline"
            onClick={() => {
              if (confirm(t.confirm)) changeRecent([]);
            }}
          >
            {t.clear}
          </Button>
        )}
      </div>
      {!length ? (
        <section className="empty panel">
          <span className="ic">
            <Icon id={section} size={30} />
          </span>
          <p>{saved ? t.favEmpty : t.recentEmpty}</p>
          <a className="btn primary" href={p.base}>
            {t.home}
          </a>
        </section>
      ) : saved ? (
        <Cards list={favorites} props={props} />
      ) : (
        [t.today, t.yesterday, t.older].map((text, i) => {
          const group = recent.filter(
            (r) => Math.min(2, day(new Date()) - day(new Date(r.time))) === i,
          );
          return group.length ? (
            <section className="block" key={text}>
              <h2 className="heading">{text}</h2>
              <div className="panel history">
                {group.map((r) => (
                  <div className="item row" key={r.id}>
                    <span className="ic">
                      <Icon id={r.id} />
                    </span>
                    <a className="grow" href={`${p.base}/tools/${r.id}`}>
                      {p.name(r.id)}
                    </a>
                    <small>
                      {new Date(r.time).toLocaleString(locale(p.lang), {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </small>
                    <button
                      className="quiet"
                      aria-label={t.remove}
                      onClick={() =>
                        changeRecent(
                          recent.filter((other) => other.id !== r.id),
                        )
                      }
                    >
                      <X size={17} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          ) : null;
        })
      )}
    </>
  );
}
export default function Directory(props: DirectoryProps) {
  const { p } = props,
    { base, t, cat, section } = p,
    location = useLocation(),
    navigate = useNavigate();
  const [query, setQuery] = useState(""),
    [scene, chooseScene] = useState("");
  const navigation = useNavigationType();
  useEffect(() => {
    // URL updates initiated by this input may finish after the next keystroke.
    if (navigation !== "POP") return;
    const params = new URLSearchParams(location.search);
    setQuery((params.get("q") || location.state?.query || "").slice(0, 128));
    chooseScene(params.get("scene") || "");
  }, [location.search, location.state, navigation]);
  const ref = useRef<HTMLInputElement>(null),
    tab = useRef<HTMLAnchorElement>(null),
    [cursor, setCursor] = useState(-1);
  const filtered = results(p, query, scene),
    searching = !!query.trim(),
    scoped = sceneKeys.includes(scene);
  function update(q: string, s = scene) {
    setQuery(q);
    chooseScene(s);
    setCursor(-1);
    const next = new URLSearchParams();
    const keepPrivate = !!(
      document.getElementById("site-ads") || document.getElementById("site-ga")
    );
    if (q && !keepPrivate) next.set("q", q);
    if (s) next.set("scene", s);
    navigate(base + (next.size ? "?" + next : ""), {
      replace: true,
      preventScrollReset: true,
      state: keepPrivate ? { query: q } : null,
    });
  }
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === "k" &&
        ref.current
      ) {
        e.preventDefault();
        ref.current.focus();
        ref.current.select();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (tab.current)
      tab.current.parentElement!.scrollLeft = Math.max(
        0,
        tab.current.offsetLeft - 40,
      );
  }, [cat]);
  if (section === "favorites" || section === "recent")
    return <Personal {...props} />;
  const search = (
    <div className="query">
      <Search size={22} />
      <input
        ref={ref}
        type="text"
        maxLength={128}
        value={query}
        aria-label={t.search}
        placeholder={t.search}
        autoComplete="off"
        onChange={(e) => update(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") {
            if (query) update("");
            else ref.current?.blur();
          }
          if (!searching || !filtered.length) return;
          if (e.key === "Enter") {
            window.location.assign(
              `${base}/tools/${filtered[Math.max(0, cursor)]}`,
            );
          }
          if (["ArrowUp", "ArrowDown"].includes(e.key)) {
            e.preventDefault();
            const n =
              e.key === "ArrowDown"
                ? (cursor + 1) % filtered.length
                : cursor <= 0
                  ? filtered.length - 1
                  : cursor - 1;
            setCursor(n);
            document
              .getElementById("card-" + filtered[n])
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
      />
      {query ? (
        <button
          className="quiet"
          onClick={() => {
            update("");
            ref.current?.focus();
          }}
          aria-label={t.clear}
        >
          <X size={20} />
        </button>
      ) : (
        <kbd>⌘ K</kbd>
      )}
    </div>
  );
  return (
    <>
      {cat ? (
        <>
          <Crumbs p={p} />
          <div className="heading pagehead">
            <div className="title">
              <span className="ic">
                <Icon id={cat} size={24} />
              </span>
              <h1>{p.heading}</h1>
              <span className="count">{groups[cat].length}</span>
            </div>
          </div>
          {p.intro && <p className="lede">{p.intro}</p>}
        </>
      ) : (
        <h1 className="sr-only">{p.heading}</h1>
      )}
      <div key="search" className={cat ? "" : "hero"}>
        {search}
        {!cat && (
          <div className="group">
            {["", ...sceneKeys].map((s) => (
              <button
                key={s}
                className={"chip " + (scene === s ? "on" : "")}
                aria-pressed={s === scene}
                onClick={() => update(query, s)}
              >
                <Icon id={s || "home"} size={14} />
                {s ? p.label(s) : t.allScenes}
              </button>
            ))}
          </div>
        )}
      </div>
      {!cat && !searching && !scoped && (
        <>
          <Quick p={p} />
          <Ad slot="top" />
        </>
      )}
      {!searching && !scoped && (
        <nav className="tabs">
          {["", ...categories].map((k) => (
            <a
              key={k}
              ref={k === cat ? tab : undefined}
              className={k === cat ? "on" : ""}
              href={base + (k ? "/category/" + k : "")}
            >
              <Icon id={k || "home"} size={16} />
              {k ? p.label(k) : t.all}
            </a>
          ))}
        </nav>
      )}
      {searching || scoped ? (
        <section className="block">
          <div className="heading">
            <h2 className="title" aria-live="polite">
              {searching ? t.searchTitle : p.label(scene)}{" "}
              <span className="count">{filtered.length}</span>
            </h2>
          </div>
          {filtered.length ? (
            <Cards list={filtered} props={props} active={filtered[cursor]} />
          ) : (
            <div className="panel empty">
              <span className="ic">
                <SearchX size={28} />
              </span>
              <h2>{t.empty}</h2>
              <Button
                variant="outline"
                onClick={() => {
                  update("", "");
                  ref.current?.focus();
                }}
              >
                {t.retry}
              </Button>
            </div>
          )}
        </section>
      ) : (
        (cat ? [cat] : categories).map((k) => (
          <section className="block" key={k}>
            {!cat && (
              <div className="heading">
                <h2 className="title">
                  {p.label(k)}
                  <span className="count">{groups[k].length}</span>
                </h2>
                <a className="link" href={`${base}/category/${k}`}>
                  {t.more} <ArrowUpRight size={14} />
                </a>
              </div>
            )}
            <Cards list={groups[k]} props={props} />
            {!cat && k === "network" && <Ad slot="feed" />}
          </section>
        ))
      )}
      {!searching && !scoped && !!props.links?.length && (
        <section className="block">
          <h2 className="heading">{t.tasks}</h2>
          <div className="row flow map">
            {props.links.map((v) => (
              <a key={v.href} href={v.href}>
                {v.name}
              </a>
            ))}
          </div>
        </section>
      )}
      {!cat && !searching && !scoped && p.intro && (
        <section className="block">
          <p className="lede">{p.intro}</p>
        </section>
      )}
      {cat && <Ad slot="bottom" />}
    </>
  );
}
