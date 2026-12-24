import type { Article } from "../../types.ts";

export default {
  title: "Gallons to Liters: US and UK Gallons",
  metaDescription:
    "1 US gallon is exactly 3.785411784 liters and 1 UK gallon is exactly 4.54609 liters. Pick the right gallon, type a value and read liters as you type.",
  h1: "Gallons to Liters (US and UK)",
  name: "Gallons to liters",
  intro:
    "US and UK gallons are different sizes: 3.785411784 L and 4.54609 L. Volume, gal (US) and L are already picked, so check which gallon your number uses before you convert. In the UK the same unit is spelled litres.",
  steps: [
    "Keep gal (US) for US figures, or choose gal (UK) in From for British figures.",
    "Type the number of gallons. The field starts at 1.",
    "Read liters in Result. Other units lists the same volume in mL, cm³, m³, US fluid ounces, cups and quarts, and the other gallon.",
    "Press the swap button to convert liters to gallons.",
  ],
  useCases: [
    "Fuel tanks: a 13 US gallon tank holds about 49.2 L.",
    "Aquariums and water tanks: 20 US gallons is about 75.7 L.",
    "Brewing: 5 US gallons is about 18.9 L, while 5 UK gallons is about 22.7 L.",
    "The other way round: 50 L is about 13.2 US gallons.",
  ],
  examples: [
    "1 gal (US) → 3.785411784 L",
    "1 gal (UK) → 4.54609 L",
    "13 gal (US) → 49.210353192 L",
    "1 L → 0.264172052358148 gal (US)",
    "1 L → 0.219969248299088 gal (UK)",
    "50 L → 13.2086026179074 gal (US)",
    "1 gal (UK) → 1.20094992550486 gal (US)",
  ],
  sections: [
    {
      heading: "US gallon vs UK gallon",
      id: "us-vs-uk",
      body: [
        "The US gallon is defined as 231 cubic inches, which is exactly 3.785411784 L (NIST Handbook 44, Appendix C). The UK, or imperial, gallon is defined as exactly 4.54609 L (UK Weights and Measures Act 1985, Schedule 1). One UK gallon is about 1.2 US gallons.",
        "A figure from the US almost always means US gallons. UK fuel economy in miles per gallon uses UK gallons.",
      ],
      table: {
        head: ["Gallons", "US gal in L", "UK gal in L"],
        rows: [
          ["1", "3.785411784", "4.54609"],
          ["5", "18.92705892", "22.73045"],
          ["10", "37.85411784", "45.4609"],
          ["15", "56.78117676", "68.19135"],
          ["20", "75.70823568", "90.9218"],
        ],
      },
    },
    {
      heading: "Formula",
      body: [
        "Liters = US gallons × 3.785411784.",
        "Liters = UK gallons × 4.54609.",
        "US gallons = liters ÷ 3.785411784.",
      ],
    },
    {
      heading: "Smaller US units",
      body: [
        "1 US gallon = 4 US quarts = 16 US cups = 128 US fluid ounces. The converter's quart, cup and fluid ounce are US sizes. UK pints and UK fluid ounces are not included.",
      ],
      links: [{ href: "/en/tools/units#factors", text: "All conversion factors and their sources" }],
    },
  ],
  limits: [
    "It converts volumes, not prices. To turn a price per US gallon into a price per liter, divide the price by 3.785411784. Currency exchange is not included.",
    "Only the US quart, cup and fluid ounce. No pints and no UK fluid ounces.",
    "The US dry gallon is not included.",
    "Results show up to 15 significant digits.",
    "For fuel, trade or lab work, use the figures and rounding your contract or standard requires.",
  ],
  faq: [
    {
      q: "How many liters are in a gallon?",
      a: "3.785411784 liters in a US gallon and 4.54609 liters in a UK gallon. Both are exact definitions, not rounded values.",
    },
    {
      q: "How many gallons are in a liter?",
      a: "About 0.264 US gallons or 0.220 UK gallons. Press the swap button to convert liters to gallons and see the full figure.",
    },
    {
      q: "Can it convert a gallon of water to pounds or kilograms?",
      a: "No. Volume and mass are separate categories here, and what a gallon weighs depends on what is in it and how warm it is.",
    },
  ],
} satisfies Article;
