// Sponsor, affiliate and app-download slots as build-time data. Everything is off by default:
// an item renders only when its own `enabled` is true, it has copy in the page's language and
// it is placed on the page. Off items render no DOM at all. Never list a partner, offer or app
// that does not really exist. See docs/seo/monetization.md.
// Written with createElement (no JSX) so plain Node tests can render it.
import { createElement as h, type ReactNode } from "react";
import { promoLabels } from "./locales/monetization.ts";

export type PromoCopy = {
  readonly title: string;
  readonly text?: string;
};
export type Promo = {
  /** Lowercase slug, unique. */
  readonly id: string;
  /** sponsor: paid placement. affiliate: we may earn a commission. */
  readonly kind: "sponsor" | "affiliate";
  /** Each item has its own switch. Keep false until the deal is real and approved. */
  readonly enabled: boolean;
  /** https URL of the partner page. */
  readonly href: string;
  /** "home", a category key or a tool id. A tool page also matches its category key. */
  readonly pages: readonly string[];
  /** Copy per language; a language without copy does not show the item. */
  readonly copy: Readonly<Partial<Record<string, PromoCopy>>>;
};
export type AppCta = {
  readonly id: string;
  readonly enabled: boolean;
  /** Store or download page of the real app. */
  readonly href: string;
  readonly pages: readonly string[];
  readonly copy: Readonly<
    Partial<Record<string, PromoCopy & { readonly action: string }>>
  >;
};

/** Sponsor and affiliate items. Empty until there is a real partner. */
export const promos: readonly Promo[] = [];
/** App call-to-action slots. Empty until there is a real app. */
export const appCtas: readonly AppCta[] = [];

type Where = { lang: string; section: string; id: string; cat: string };
/** Placement keys of a page. Private, legal and 404 pages have none. */
function keys({ section, id, cat }: Where) {
  return section === "home"
    ? ["home"]
    : section === "category"
      ? [cat]
      : section === "tools"
        ? [id, cat]
        : [];
}
export function visible<
  T extends { enabled: boolean; pages: readonly string[]; copy: object },
>(items: readonly T[], p: Where): T[] {
  const here = keys(p);
  return items.filter(
    (item) =>
      item.enabled === true &&
      Object.hasOwn(item.copy, p.lang) &&
      item.pages.some((k) => here.includes(k)),
  );
}

/** Sponsor, affiliate and app slots for one page; null when nothing is switched on here. */
export function Promos({
  p,
  items = promos,
  ctas = appCtas,
}: {
  p: Where;
  items?: readonly Promo[];
  ctas?: readonly AppCta[];
}): ReactNode {
  const shown = visible(items, p),
    apps = visible(ctas, p),
    t = promoLabels[p.lang] ?? promoLabels.en;
  if (!shown.length && !apps.length) return null;
  return h(
    "section",
    { className: "promos" },
    ...shown.map((item) => {
      const copy = item.copy[p.lang]!,
        sponsor = item.kind === "sponsor";
      return h(
        "aside",
        {
          key: item.id,
          className: "panel promo",
          "aria-label": sponsor ? t.sponsor : t.affiliate,
        },
        h(
          "p",
          { className: "promo-label" },
          h("b", null, sponsor ? t.sponsor : t.affiliate),
          " · ",
          sponsor ? t.sponsorNote : t.affiliateNote,
        ),
        h(
          "a",
          { className: "link", href: item.href, rel: "sponsored nofollow" },
          copy.title,
        ),
        copy.text ? h("p", null, copy.text) : null,
      );
    }),
    ...apps.map((app) => {
      const copy = app.copy[p.lang]!;
      return h(
        "aside",
        { key: app.id, className: "panel promo", "aria-label": t.app },
        h("p", { className: "promo-label" }, h("b", null, t.app)),
        h("strong", null, copy.title),
        copy.text ? h("p", null, copy.text) : null,
        h("a", { className: "btn", href: app.href }, copy.action),
      );
    }),
  );
}
