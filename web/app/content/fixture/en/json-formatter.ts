import type { Article } from "../../types.ts";

// Test fixture: long-form body merged into /en/tools/json-formatter in the fixture build only.
export default {
  title: "Fixture JSON Formatter Guide",
  metaDescription: "Fixture description for the JSON formatter long-form page.",
  h1: "Fixture JSON Formatter",
  intro: "Fixture intro paragraph for the parent tool page.",
  steps: ["Fixture step one: paste JSON.", "Fixture step two: choose Format."],
  useCases: ["Fixture use case: read an API response."],
  limits: ["Fixture limit: input stops at 1,000,000 characters."],
  sections: [
    {
      heading: "Fixture parent section",
      id: "fixture-parent-section",
      body: ["Fixture parent section paragraph."],
      links: [
        {
          href: "/en/tools/json-formatter#fixture-parent-section",
          text: "Fixture same-page link",
        },
      ],
    },
  ],
  faq: [
    { q: "Fixture parent question?", a: "Fixture parent answer & detail." },
  ],
} satisfies Article;
