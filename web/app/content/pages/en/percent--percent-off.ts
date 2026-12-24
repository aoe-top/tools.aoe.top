import type { Article } from "../../types.ts";

export default {
  title: "Percent Off Calculator for Sale Prices",
  metaDescription:
    "Sale price = original price × (1 − discount ÷ 100), so $80 at 25% off is $60. Sales tax is a second step on the sale price; no tax rates are built in.",
  h1: "Percent Off Calculator",
  name: "Percent off",
  intro:
    "This page opens the percentage calculator in Decrease by a percentage mode, which is the math behind a store discount. Enter the original price and the percent off to get the sale price. Treat the result as an estimate: the price at the register is the one that counts.",
  steps: [
    "Enter the original price in Initial value, as a plain number such as 80 or 59.99.",
    "Enter the discount in Percentage (%), such as 25 for 25% off.",
    "Press Calculate to see the sale price.",
    "To see how much you save, switch Mode to Percentage of a value and enter 25 and 80. The result, 20, is the amount off.",
  ],
  useCases: [
    "Store sales: an item at 59.99 with 30% off comes to 41.993, so about $41.99 before tax.",
    "A coupon on top of a sale: 20% off and then 10% off is not 30% off. 100 becomes 80, then 72, which is 28% off in total.",
    "Comparing deals: work out the sale price of each offer, then compare the prices directly.",
  ],
  examples: [
    "80 at 25% off → 60",
    "59.99 at 30% off → 41.993",
    "120 at 15% off → 102",
    "249.99 at 40% off → 149.994",
  ],
  sections: [
    {
      heading: "Formula",
      body: [
        "Sale price = Original price × (1 − Discount ÷ 100).",
        "Amount saved = Discount ÷ 100 × Original price. That is the Percentage of a value mode.",
      ],
    },
    {
      heading: "Adding sales tax in two steps",
      body: [
        "The calculator has no tax rates, and rates differ by state, county and city. Look up the rate that applies to you, then work in two steps.",
        "Step 1: in Decrease by a percentage, enter the original price and the discount. 80 at 25% off gives 60.",
        "Step 2: switch to Increase by a percentage and enter the sale price, 60, and your tax rate as a percent. The result is the price with tax.",
        "Some coupons and local rules tax the price before the discount. Check how your store applies tax; this tool cannot tell you.",
      ],
    },
    {
      heading: "Finding the original price",
      body: [
        "To work back from a sale price, divide it by (1 − discount ÷ 100). An item sold for 75 at 25% off was 100, because 75 ÷ 0.75 = 100.",
        "The percentage calculator has no mode for this, so type the division into the calculator.",
      ],
      links: [{ href: "/en/tools/calculator", text: "Calculator" }],
    },
  ],
  limits: [
    "No sales tax, VAT or shipping is included. Add them as a separate step.",
    "Results are not rounded to cents. Stores round, and each store decides how.",
    "One discount per run. Stacked discounts need one run per discount.",
    "Type numbers without $ or % signs and without commas.",
    "Results are for reference only. Your receipt is final.",
  ],
  faq: [
    {
      q: "Is 20% off plus 10% off the same as 30% off?",
      a: "No. Each discount applies to the price left after the one before. 100 at 20% off is 80, and 80 at 10% off is 72, so you pay 72, which is 28% off.",
    },
    {
      q: "Does it round to the nearest cent?",
      a: "No. It shows up to 15 significant digits, such as 41.993, so you can see the exact value before any rounding.",
    },
    {
      q: "How do I find what percent off a price is?",
      a: "Use the Percentage change mode on the percentage calculator. Enter the original price and the sale price: 80 to 60 shows -25%, which means 25% off.",
    },
  ],
} satisfies Article;
