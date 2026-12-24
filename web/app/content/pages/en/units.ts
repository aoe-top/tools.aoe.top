import type { Article } from "../../types.ts";

export default {
  title: "Unit Converter: Metric, US and Imperial",
  metaDescription:
    "Convert length, area, mass, temperature, volume, speed, time, pressure, energy and angle units. Factors are exact definitions, such as 1 in = 2.54 cm.",
  h1: "Unit Converter",
  intro:
    "Choose a category, pick the units to convert from and to, and type a value. The result updates as you type, and every other unit in the category is listed under it. The conversion factors are built into the page, so your values are never sent anywhere to be converted.",
  steps: [
    "Choose a category, for example Length or Mass.",
    "Pick the From and To units.",
    "Type a value. The result updates as you type.",
    "Press the swap button to reverse the direction. It also moves the current result into the value field.",
    "Check Other units for the same value in every unit of the category, each with its own copy button.",
  ],
  useCases: [
    "Height: 170 cm is 66.9291338582677 in, or 5.57742782152231 ft.",
    "Luggage and body weight: 23 kg is 50.7063203025218 lb.",
    "Cooking: 1 US gallon is 4 US quarts, 16 US cups or 128 US fl oz.",
    "Ovens and weather: 180 °C is 356 °F.",
  ],
  examples: [
    "2.5 km → 2500 m",
    "1 in → 2.54 cm",
    "1 kg → 2.20462262184878 lb",
    "70 kg → 11.0231131092439 st",
    "100 °F → 37.7777777777778 °C",
  ],
  sections: [
    {
      heading: "Conversion factors and sources",
      id: "factors",
      body: [
        "Each unit is stored as an exact factor to one base unit per category, and a conversion divides one factor by the other. Temperature is the exception: it uses an offset formula.",
        "Inches, feet, miles, pounds and US gallons use the US definitions in NIST Handbook 44, Appendix C, which rest on the 1959 international yard and pound. The US gallon is 231 cubic inches. The UK gallon is defined in Schedule 1 of the UK Weights and Measures Act 1985. The nautical mile, the standard atmosphere and the thermochemical calorie are fixed by definition too.",
        "The values below were checked against those sources on 2026-12-24.",
      ],
      table: {
        head: ["Unit", "Exact value"],
        rows: [
          ["1 in", "2.54 cm"],
          ["1 ft", "0.3048 m"],
          ["1 mi", "1609.344 m"],
          ["1 nmi", "1852 m"],
          ["1 lb", "0.45359237 kg"],
          ["1 st", "14 lb = 6.35029318 kg"],
          ["1 gal (US)", "3.785411784 L"],
          ["1 gal (UK)", "4.54609 L"],
          ["1 atm", "101325 Pa"],
          ["1 cal", "4.184 J"],
        ],
      },
      links: [
        { href: "/en/tools/units/fahrenheit-to-celsius", text: "Fahrenheit to Celsius formula and chart" },
        { href: "/en/tools/units/gallons-to-liters", text: "US and UK gallons to liters" },
      ],
    },
    {
      heading: "cm to inches",
      id: "cm-to-inches",
      body: [
        "1 inch is exactly 2.54 cm, so 1 cm is 0.393700787401575 in. Divide centimeters by 2.54 to get inches.",
        "170 cm is 66.9291338582677 in. The converter shows one unit at a time, so it gives 66.9291338582677 in or 5.57742782152231 ft, not feet and inches together.",
      ],
    },
    {
      heading: "kg to lbs",
      id: "kg-to-lbs",
      body: [
        "1 pound is exactly 0.45359237 kg, so 1 kg is 2.20462262184878 lb. Multiply kilograms by about 2.2046 for a quick estimate.",
        "70 kg is 154.323583529414 lb. Pounds and ounces are not combined: 1 kg shows as 2.20462262184878 lb or 35.2739619495804 oz.",
      ],
    },
    {
      heading: "kg to stone",
      id: "kg-to-stone",
      body: [
        "A stone is 14 pounds, which is exactly 6.35029318 kg. It is still common for body weight in the UK and Ireland.",
        "70 kg is 11.0231131092439 st. The converter does not split this into stones and pounds. Multiply the part after the decimal point by 14 to get the pounds: 0.0231131092439 × 14 is about 0.32 lb.",
      ],
    },
    {
      heading: "Why use this converter",
      body: [
        "Every factor is listed above, so you can check any result. Values you type stay in your browser and are not added to the page address. There is no sign-up, and it is free.",
      ],
    },
  ],
  limits: [
    "One unit per result. Mixed units such as 5 ft 7 in or 11 st 3 lb are not shown.",
    "Plain numbers only. Fractions such as 1/2 and commas are rejected.",
    "Results are rounded to 15 significant digits.",
    "Fluid ounces, cups and quarts are US sizes. Gallons come in both US and UK sizes.",
    "The US cup here is 236.5882365 mL, not the 240 mL cup on US nutrition labels or the 250 mL metric cup.",
    "Calories are 4.184 J each. A food Calorie is the kilocalorie (kcal).",
    "For medicine, engineering or trade, use the units and rounding your standard requires.",
  ],
  faq: [
    {
      q: "Why are there two gallons?",
      a: "The US gallon is 3.785411784 L and the UK, or imperial, gallon is 4.54609 L. Pick gal (US) or gal (UK) in the Volume category. A UK gallon is about 1.2 US gallons.",
    },
    {
      q: "Is a fluid ounce the same as an ounce?",
      a: "No. fl oz (US) in Volume measures space and is 29.5735295625 mL. oz in Mass measures weight and is 28.349523125 g. Use fl oz for liquids by volume and oz for weight.",
    },
    {
      q: "What does the swap button do?",
      a: "It reverses From and To and puts the current result into the value field, so you can check the conversion in the other direction.",
    },
  ],
} satisfies Article;
