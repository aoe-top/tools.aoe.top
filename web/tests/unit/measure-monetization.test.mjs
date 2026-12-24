import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { appCtas, Promos, promos } from "../../app/monetization.ts";
import { promoLabels } from "../../app/locales/monetization.ts";
import { categories, ids, languages } from "../../app/registry.ts";

const render = (p, items, ctas = []) =>
  renderToStaticMarkup(createElement(Promos, { p, items, ctas }));
const tool = { lang: "en", section: "tools", id: "percent", cat: "calculate" };
const item = (over = {}) => ({
  id: "test-partner",
  kind: "sponsor",
  enabled: true,
  href: "https://partner.example/offer",
  pages: ["calculate"],
  copy: { en: { title: "Partner offer", text: "One line about it." } },
  ...over,
});
const app = (over = {}) => ({
  id: "test-app",
  enabled: true,
  href: "https://apps.example/xiaomo",
  pages: ["home"],
  copy: { en: { title: "Get the app", action: "Download" } },
  ...over,
});

test("shipped data is off by default and well formed", () => {
  for (const list of [promos, appCtas]) {
    assert.equal(new Set(list.map((i) => i.id)).size, list.length);
    for (const i of list) {
      assert.equal(i.enabled, false, `${i.id} must ship disabled`);
      assert.match(i.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.match(i.href, /^https:\/\//);
      for (const k of i.pages)
        assert.ok(k === "home" || categories.includes(k) || ids.includes(k), k);
      for (const l of Object.keys(i.copy))
        assert.ok(Object.hasOwn(languages, l));
    }
  }
  assert.equal(render({ ...tool }, promos, appCtas), "");
  for (const l of Object.keys(languages))
    for (const v of Object.values(promoLabels[l])) assert.ok(v, l);
});

test("switched-off, unplaced or untranslated items render no DOM", () => {
  assert.equal(
    render(tool, [item({ enabled: false })], [app({ enabled: false })]),
    "",
  );
  assert.equal(render(tool, [item({ pages: ["image"] })]), "");
  assert.equal(render({ ...tool, lang: "de" }, [item()]), "");
  assert.equal(
    render({ lang: "en", section: "privacy", id: "", cat: "" }, [
      item({ pages: ["home"] }),
    ]),
    "",
  );
  assert.equal(
    render(
      { lang: "en", section: "home", id: "", cat: "" },
      [],
      [app({ enabled: false })],
    ),
    "",
  );
});

test("switched-on links carry rel=sponsored nofollow and a visible disclosure", () => {
  const sponsor = render(tool, [item()]);
  assert.match(
    sponsor,
    /<a class="link" href="https:\/\/partner.example\/offer" rel="sponsored nofollow">Partner offer<\/a>/,
  );
  assert.ok(
    sponsor.includes(
      `<b>${promoLabels.en.sponsor}</b> · ${promoLabels.en.sponsorNote}`,
    ),
  );
  const affiliate = render({ ...tool, id: "units" }, [
    item({ kind: "affiliate", pages: ["units"] }),
  ]);
  assert.match(affiliate, /rel="sponsored nofollow"/);
  assert.ok(
    affiliate.includes(
      `<b>${promoLabels.en.affiliate}</b> · ${promoLabels.en.affiliateNote}`,
    ),
  );
  const cta = render(
    { lang: "en", section: "home", id: "", cat: "" },
    [],
    [app()],
  );
  assert.ok(cta.includes(`<b>${promoLabels.en.app}</b>`));
  assert.match(
    cta,
    /<a class="btn" href="https:\/\/apps.example\/xiaomo">Download<\/a>/,
  );
});
