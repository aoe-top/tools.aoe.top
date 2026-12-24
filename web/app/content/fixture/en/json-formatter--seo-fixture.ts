import type { Article } from "../../types.ts";

// Test fixture: body of /en/tools/json-formatter/seo-fixture, built only with VITE_SEO_FIXTURE=1.
export default {
  title: "Fixture Variant Title",
  metaDescription: 'Fixture variant description with <angle> & "quotes".',
  h1: "Fixture Variant Heading",
  name: "Fixture variant",
  intro: "Fixture variant intro paragraph.",
  steps: ["Fixture variant step one.", "Fixture variant step two."],
  examples: ['Fixture example: {"a":1} → { "a": 1 }'],
  limits: ["Fixture variant limit."],
  faq: [
    { q: "Fixture variant question one?", a: "Fixture variant answer one." },
    {
      q: "Fixture variant question <two>?",
      a: 'Fixture variant answer "two" & more.',
    },
  ],
  sections: [
    {
      heading: "Fixture section",
      id: "fixture-section",
      body: ["Fixture section paragraph."],
      table: {
        head: [
          "Fixture input",
          "Fixture output",
          "Fixture note with a long header",
        ],
        rows: [
          [
            '{"a":1}',
            '{ "a": 1 }',
            "Fixture cell that is wide enough to scroll at 320px",
          ],
          ["[1,2]", "[ 1, 2 ]", "Fixture second row"],
        ],
      },
      links: [
        {
          href: "/en/tools/json-formatter#fixture-parent-section",
          text: "Fixture anchor link",
        },
        { href: "/en/tools/word-count", text: "Fixture cross-group link" },
      ],
    },
  ],
} satisfies Article;
