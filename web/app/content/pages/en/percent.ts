import type { Article } from "../../types.ts";

export default {
  title: "Percentage Calculator",
  metaDescription:
    "Find X% of Y, what percent one number is of another, the percentage change between two values, or a value raised or cut by a percent.",
  h1: "Percentage Calculator",
  intro:
    "Pick one of five modes, type two numbers and press Calculate. Each mode uses one fixed formula, listed below, so you can check any result by hand. The math runs in your browser and you don't need an account.",
  steps: [
    "Choose a mode: Percentage of a value, Part as a percentage, Percentage change, Increase by a percentage or Decrease by a percentage.",
    "Fill in the two fields. Their labels follow the mode, for example Part and Whole.",
    "Press Calculate. Copy the result with the button next to it.",
    "Switching to another mode clears both fields, so enter your numbers again.",
  ],
  useCases: [
    "Test scores and grades: 45 out of 60 is 75%.",
    "Tips and commissions: 15% of 80 is 12.",
    "Rent, prices and salaries: a rise from 1200 to 1260 is a 5% increase.",
    "Markups and discounts: 80 plus 25% is 100, and 80 minus 25% is 60.",
  ],
  examples: [
    "Percentage of a value: 15% of 80 → 12",
    "Part as a percentage: 45 of 60 → 75%",
    "Percentage change: 80 to 100 → 25%",
    "Increase by a percentage: 80 + 25% → 100",
    "Decrease by a percentage: 80 - 25% → 60",
  ],
  sections: [
    {
      heading: "Formulas used",
      body: [
        "Percentage of a value: P% of V = P ÷ 100 × V.",
        "Part as a percentage: Part ÷ Whole × 100. The whole cannot be 0.",
        "Percentage change: (Final − Initial) ÷ |Initial| × 100. The initial value cannot be 0. Dividing by its absolute value keeps the sign right when you start from a negative number.",
        "Increase by a percentage: Initial × (1 + P ÷ 100). Decrease by a percentage: Initial × (1 − P ÷ 100).",
        "Results are rounded to 15 significant digits. They are not rounded to cents or whole percents.",
      ],
      links: [
        { href: "/en/tools/percent/percentage-change", text: "Percentage change calculator, with worked examples" },
        { href: "/en/tools/percent/percent-off", text: "Percent off calculator for sale prices and tax" },
      ],
    },
    {
      heading: "What percent is X of Y?",
      id: "what-percent",
      body: [
        "Use Part as a percentage. Enter the part first and the whole second. For a score of 45 out of 60, enter 45 and 60 to get 75%.",
        "The same mode answers budget questions: rent of 1200 out of an income of 4800 is 25%.",
        "For marks from several tests, add up the marks you got and the marks available, then divide once. Averaging the separate percentages gives a different answer when the tests have different totals.",
      ],
    },
    {
      heading: "Why use this calculator",
      body: [
        "The five formulas run in your browser. The numbers you type are not sent to our server and are not added to the page address.",
        "There is no sign-up or account, and it is free. Analytics and ads load only if you allow them in the privacy settings.",
      ],
    },
  ],
  limits: [
    "Type plain numbers, such as 1200.50 or -15. Commas, currency signs and % signs are rejected.",
    "Part as a percentage and Percentage change show \"Cannot divide by zero.\" when the whole or the initial value is 0.",
    "Results are not rounded. Round money to cents yourself.",
    "Each run applies one percent once. For several changes in a row, run them one after another.",
    "Results are for reference. Check figures that matter, such as tax or grades, against the official source.",
  ],
  faq: [
    {
      q: "Does a 25% decrease undo a 25% increase?",
      a: "No. 80 plus 25% is 100, but 100 minus 25% is 75, because the second percent is taken of a bigger number. Going from 100 back to 80 is a 20% decrease.",
    },
    {
      q: "What is the difference between percent and percentage points?",
      a: "A rate that moves from 4% to 5% rises by 1 percentage point, but it grows by 25%. Percentage change gives the relative figure: enter 4 and 5 to get 25%.",
    },
    {
      q: "Can I use negative numbers?",
      a: "Yes. Every mode accepts a minus sign. Percentage change divides by the absolute value of the initial number, so going from -50 to -25 shows 50%.",
    },
  ],
} satisfies Article;
