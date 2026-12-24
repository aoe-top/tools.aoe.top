import type { Article } from "../../types.ts";

export default {
  title: "Fahrenheit to Celsius: Formula and Chart",
  metaDescription:
    "°C = (°F − 32) × 5/9. 32 °F is 0 °C, 68 °F is 20 °C, 98.6 °F is 37 °C, and -40 is the same on both scales. Kelvin is shown as well.",
  h1: "Fahrenheit to Celsius",
  name: "Fahrenheit to Celsius",
  intro:
    "Fahrenheit and Celsius start from different zero points, so converting between them takes a formula rather than a single factor. Temperature, °F and °C are preselected, so type a Fahrenheit value and read the Celsius result, with kelvins under Other units.",
  steps: [
    "Type the temperature in °F in the Value field. It starts at 68.",
    "Read the °C value in Result. It updates as you type.",
    "Check Other units for the same temperature in kelvins (K).",
    "Press the swap button to convert Celsius to Fahrenheit instead.",
  ],
  useCases: [
    "Weather: 50 °F is 10 °C and 77 °F is 25 °C.",
    "Body temperature: 98.6 °F is 37 °C, and 100 °F is about 37.8 °C.",
    "Ovens: 350 °F is about 176.7 °C, which recipes usually round.",
  ],
  examples: [
    "-40 °F → -40 °C",
    "0 °F → -17.7777777777778 °C",
    "100 °F → 37.7777777777778 °C",
    "350 °F → 176.666666666667 °C",
    "212 °F → 100 °C",
    "-459.67 °F → -273.15 °C, which is 0 K",
  ],
  sections: [
    {
      heading: "Formula",
      body: [
        "°C = (°F − 32) × 5/9.",
        "°F = °C × 9/5 + 32.",
        "K = °C + 273.15.",
        "Subtract first, then multiply. Doing it the other way round gives a wrong answer: 68 × 5/9 − 32 is about 5.8, not 20.",
      ],
    },
    {
      heading: "Fahrenheit to Celsius chart",
      id: "chart",
      body: ["Values from the converter, rounded to two decimal places."],
      table: {
        head: ["°F", "°C"],
        rows: [
          ["-40", "-40"],
          ["0", "-17.78"],
          ["32", "0"],
          ["50", "10"],
          ["68", "20"],
          ["77", "25"],
          ["98.6", "37"],
          ["100", "37.78"],
          ["212", "100"],
          ["350", "176.67"],
          ["400", "204.44"],
        ],
      },
    },
    {
      heading: "A quick estimate in your head",
      body: [
        "Subtract 30 and halve. 68 °F gives 19, close to the exact 20 °C.",
        "The error grows the further you are from 50 °F. At 212 °F the shortcut gives 91 instead of 100.",
      ],
    },
    {
      heading: "Absolute zero",
      body: [
        "-459.67 °F, -273.15 °C and 0 K are absolute zero, the lowest possible temperature. Anything lower shows \"One of the values or the result is out of range.\"",
      ],
      links: [{ href: "/en/tools/units#factors", text: "Conversion factors for the other unit categories" }],
    },
  ],
  limits: [
    "Values below -459.67 °F are rejected as out of range.",
    "Results show up to 15 significant digits, such as 37.7777777777778. Round as you need.",
    "Only °C, °F and K. Rankine and other scales are not included.",
    "It converts temperatures, not temperature differences. Entering 18 °F gives about -7.8 °C, even though a change of 18 °F equals a change of 10 °C.",
    "The converter only changes the scale. For medical questions, ask a doctor.",
  ],
  faq: [
    {
      q: "At what temperature are Fahrenheit and Celsius equal?",
      a: "At -40. (-40 − 32) × 5/9 = -40, so -40 °F and -40 °C are the same temperature.",
    },
    {
      q: "Why can't I multiply by a single factor?",
      a: "Because 0 °F and 0 °C are different temperatures. The scales differ in step size, 5/9, and in starting point, 32, so the converter subtracts 32 before it scales.",
    },
    {
      q: "How do I convert Celsius to Fahrenheit?",
      a: "Press the swap button, or multiply by 9/5 and add 32. 37 °C is 98.6 °F and 180 °C is 356 °F.",
    },
  ],
} satisfies Article;
