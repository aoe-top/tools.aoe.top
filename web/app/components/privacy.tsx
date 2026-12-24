import { Button } from "./ui/button";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Page } from "../site";
import { useLocation } from "react-router";
import { X } from "lucide-react";
import { setSender } from "../track";
interface Settings {
  googleAnalyticsId: string;
  googleAdsenseId: string;
  adSlots: Record<string, string>;
  icp: string;
}
interface Services {
  settings?: Settings;
  /** /api/v1/config failed or returned no data: no ad will load, so slots stay empty. */
  failed: boolean;
  ads: boolean;
  p: Page;
}
const Context = createContext<Services | null>(null);
declare global {
  interface Window {
    dataLayer?: unknown[];
    adsbygoogle?: object[];
    googlefc?: {
      callbackQueue?: Record<string, () => void>[];
      showRevocationMessage?: () => void;
      getGoogleConsentModeValues?: () => {
        analyticsStoragePurposeConsentStatus: number;
      };
    };
  }
}
function script(id: string, src: string) {
  if (document.getElementById(id)) return;
  const s = document.createElement("script");
  s.id = id;
  s.async = true;
  s.src = src;
  s.crossOrigin = "anonymous";
  s.referrerPolicy = "origin";
  document.head.appendChild(s);
}
function analytics(id: string) {
  if (document.getElementById("site-ga")) return;
  function gtag(..._args: unknown[]) {
    (window.dataLayer ??= []).push(arguments);
  }
  gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  gtag("js", new Date());
  gtag("config", id, {
    send_page_view: false,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
    page_location: location.origin + location.pathname,
    page_referrer: "",
  });
  gtag("event", "page_view", {
    page_location: location.origin + location.pathname,
    page_title: document.title,
    page_referrer: "",
  });
  // Tool events go through the same consented tag; track() has already dropped every field
  // outside its allowlist.
  setSender((event, params) => gtag("event", event, params));
  script("site-ga", `https://www.googletagmanager.com/gtag/js?id=${id}`);
}
export function Ad({ slot }: { slot: string }) {
  const [wide, isWide] = useState(false);
  useEffect(() => {
    if (slot === "side") isWide(matchMedia("(min-width: 1520px)").matches);
  }, [slot]);
  const { settings, failed, ads, p } = useContext(Context)!,
    unit = settings?.adSlots?.[slot],
    ref = useRef<HTMLModElement>(null);
  const show = ads && (slot !== "side" || wide) && unit && /^\d+$/.test(unit);
  useEffect(() => {
    if (show && ref.current && !ref.current.dataset.adRequested) {
      ref.current.dataset.adRequested = "yes";
      (window.adsbygoogle ??= []).push({});
    }
  }, [show]);
  const ad = show ? (
    <aside className={"ad ad-" + slot} aria-label={p.t.ad}>
      <small>{p.t.ad}</small>
      <ins
        className="adsbygoogle"
        ref={ref}
        data-ad-client={settings!.googleAdsenseId}
        data-ad-slot={unit}
        style={{ display: "block", width: "100%", height: "100%" }}
      />
    </aside>
  ) : null;
  // In-flow slots sit in a box that holds the ad's height when the boot script in root.tsx
  // found stored "all" consent; without it the box takes no space. The side slot is absolute.
  if (slot === "side" || !p.allowAds) return ad;
  return (
    <div
      className="ad-slot"
      data-empty={(settings || failed) && !show ? "" : undefined}
    >
      {ad}
    </div>
  );
}
export function ServicesProvider({
  p,
  children,
}: {
  p: Page;
  children: ReactNode;
}) {
  const route = useLocation(),
    eligible =
      p.allowAds &&
      !new URLSearchParams(route.search).has("q") &&
      !route.state?.query;
  const [settings, set] = useState<Settings>(),
    [failed, fail] = useState(false),
    [open, setOpen] = useState(false),
    [consent, choose] = useState(""),
    { t } = p;
  useEffect(() => {
    const ctrl = new AbortController();
    fetch("/api/v1/config", { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return fail(true);
        set(data);
        let choice = "";
        try {
          choice = localStorage.getItem("consent") || "";
        } catch {}
        choose(choice);
        if (
          !choice &&
          (data.googleAnalyticsId || data.googleAdsenseId) &&
          eligible
        )
          setOpen(true);
      })
      .catch(() => ctrl.signal.aborted || fail(true));
    return () => ctrl.abort();
  }, []);
  const ads = !!(
    settings &&
    consent === "all" &&
    eligible &&
    /^ca-pub-\d{16}$/.test(settings.googleAdsenseId)
  );
  useEffect(() => {
    if (!settings || !eligible) return;
    const enableStats = () => {
      if (
        (consent === "stats" || consent === "all") &&
        /^G-[A-Z0-9]+$/.test(settings.googleAnalyticsId)
      )
        analytics(settings.googleAnalyticsId);
    };
    if (!ads) {
      enableStats();
      return;
    }
    // Google Privacy & Messaging provides this callback via the published AdSense tag.
    const fc = (window.googlefc ??= {});
    let active = true;
    (fc.callbackQueue ??= []).push({
      CONSENT_MODE_DATA_READY: () => {
        const status =
          window.googlefc?.getGoogleConsentModeValues?.()
            .analyticsStoragePurposeConsentStatus;
        if (active && (status === 1 || status === 3)) enableStats();
      },
    });
    script(
      "site-ads",
      `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${settings.googleAdsenseId}`,
    );
    return () => {
      active = false;
    };
  }, [settings, consent, ads, eligible]);
  useEffect(() => {
    function sync() {
      let value = "";
      try {
        value = localStorage.getItem("consent") || "";
      } catch {
        return;
      }
      if (
        (document.getElementById("site-ads") && value !== "all") ||
        (document.getElementById("site-ga") &&
          !["stats", "all"].includes(value))
      ) {
        location.reload();
        return;
      }
      choose(value);
      if (value) setOpen(false);
    }
    const listen = (e: StorageEvent) => {
      if (!e.key || e.key === "consent") sync();
    };
    window.addEventListener("storage", listen);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", listen);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  function save(choice: string) {
    try {
      localStorage.setItem("consent", choice);
    } catch {}
    // The first "all" on a page that can show ads holds the slot height now, as the boot script
    // in root.tsx does on later loads, so the ad does not push the page when it fills or not.
    if (choice === "all" && eligible)
      document.documentElement.dataset.ads = "1";
    choose(choice);
    setOpen(false);
    if (consent && consent !== "none" && choice !== consent) location.reload();
  }
  return (
    <Context.Provider value={{ settings, failed, ads, p }}>
      {children}
      <footer>
        <div className="wrap">
          <div className="row">
            {["about", "privacy", "terms", "sitemap"].map((k) => (
              <a key={k} href={`${p.base}/${k}`}>
                {p.label(k)}
              </a>
            ))}
            <button onClick={() => setOpen(true)}>{t.preferences}</button>
          </div>
          <div>
            COPYRIGHT 2023-{new Date().getFullYear()} TOOLS.AOE.TOP ALL RIGHT
            RESERVED
          </div>
          <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">
            {settings?.icp || "湘ICP备2021011453号-1"}
          </a>
        </div>
      </footer>
      {open && (
        <section className="panel consent" aria-label={t.preferences}>
          <div className="row spread">
            <strong>{t.preferences}</strong>
            <button
              className="quiet"
              aria-label={t.clear}
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </button>
          </div>
          <p>
            {t.consent}{" "}
            <a className="link" href={p.base + "/privacy"}>
              {t.privacy}
            </a>
          </p>
          <div className="row flow">
            <Button variant="outline" onClick={() => save("none")}>
              {t.reject}
            </Button>
            <Button variant="outline" onClick={() => save("stats")}>
              {t.analytics}
            </Button>
            <Button variant="outline" onClick={() => save("all")}>
              {t.accept}
            </Button>
            {ads && window.googlefc?.showRevocationMessage && (
              <button
                className="link"
                onClick={() =>
                  window.googlefc?.callbackQueue?.push({
                    CONSENT_API_READY: () =>
                      window.googlefc?.showRevocationMessage?.(),
                  })
                }
              >
                Google · {t.preferences}
              </button>
            )}
          </div>
        </section>
      )}
    </Context.Provider>
  );
}
