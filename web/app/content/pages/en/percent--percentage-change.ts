import type { Article } from "../../types.ts";

export default {
  title: "Percentage Change Calculator",
  metaDescription:
    "Percent increase or decrease from an old value to a new one: (new − old) ÷ |old| × 100. From 80 to 100 is 25%, but from 100 to 80 is -20%.",
  h1: "Percentage Change Calculator",
  name: "Percentage change",
  intro:
    "Percentage change divides the gap between two values by the starting value, so the order you enter them in matters. Percentage change mode is already on: enter where a number started and where it ended. A positive result is an increase and a negative result is a decrease.",
  steps: [
    "Enter the old, starting value in Initial value.",
    "Enter the new value in Final value.",
    "Press Calculate. The result ends in a % sign, and a minus sign means a decrease.",
    "To go the other way, from a value and a percent to a new value, pick Increase by a percentage or Decrease by a percentage in the Mode menu.",
  ],
  useCases: [
    "Pay raises: a salary that goes from 50000 to 53500 rises 7%.",
    "Bills and prices: a bill that drops from 1200 to 900 falls 25%.",
    "Year over year: put last year's figure first and this year's second.",
    "Scores and counts: going from 3 to 4 is an increase of about 33.3%.",
  ],
  examples: [
    "80 to 100 → 25%",
    "100 to 80 → -20%",
    "50000 to 53500 → 7%",
    "3 to 4 → 33.3333333333333%",
    "-50 to -25 → 50%",
    "0 to 5 → Cannot divide by zero.",
  ],
  sections: [
    {
      heading: "Formula",
      body: [
        "Percentage change = (Final − Initial) ÷ |Initial| × 100.",
        "The bars mean the absolute value of the initial number. When a loss of -50 shrinks to -25, the value moved up, and the result is 50%. A plain (new − old) ÷ old formula, common in spreadsheets, shows -50% for the same numbers.",
      ],
    },
    {
      heading: "Why a rise and a fall are not symmetric",
      body: [
        "From 80 to 100 is 25%, but from 100 back to 80 is -20%. Both moves are 20, but the first is measured against 80 and the second against 100.",
        "That is also why a 10% rise followed by a 10% fall leaves you lower than you started: 100 becomes 110, then 99.",
      ],
      links: [{ href: "/en/tools/percent#what-percent", text: "What percent one number is of another" }],
    },
  ],
  limits: [
    "If the initial value is 0, the tool shows \"Cannot divide by zero.\" A change from zero has no percent, so report the plain difference instead.",
    "Order matters. Swapping the two values gives a different answer.",
    "The result is not rounded beyond 15 significant digits.",
    "Type plain numbers without commas, currency signs or % signs.",
    "Results are for reference. Check pay, tax or financial figures against the official statement.",
  ],
  faq: [
    {
      q: "What does a negative result mean?",
      a: "The value went down. A result of -20% means the final value is 20% lower than the initial value.",
    },
    {
      q: "Is this the same as percentage difference?",
      a: "No. Percentage difference compares two values with no before and after, usually against their average. This page measures change from a starting value, so the order matters. The calculator has no percentage difference mode.",
    },
    {
      q: "Can the change be more than 100%?",
      a: "Yes for increases: 50 to 150 is 200%. A drop to 0 is -100%. Results below -100% only happen when the final value is negative.",
    },
  ],
} satisfies Article;
