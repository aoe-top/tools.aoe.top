import type { Article } from "../../types.ts";

export default {
  title: "Date Calculator: Days Between Two Dates",
  metaDescription:
    "Count the days, weeks and weekdays between two dates. Weekdays skip the start date and holidays still count; you can also shift a date.",
  h1: "Date Calculator",
  intro:
    "Pick Date difference to measure the gap between two dates, or Shift a date to move a date forward or back. Every date is a whole calendar day in UTC, so time zones and daylight saving changes never add or drop an hour. Dates you enter stay in your browser and are not put in the page address, and the calculator is free with no sign-up.",
  steps: [
    "Choose Date difference or Shift a date.",
    "For a difference, pick the start date and the end date. For a shift, pick the start date, type the offset and choose days, weeks, months or years.",
    "Press Calculate. A difference shows days, weeks and weekdays. A shift shows the new date as YYYY-MM-DD.",
    "Copy any line with the button beside it.",
  ],
  useCases: [
    "Deadlines: how many days are left until a due date.",
    "Notice periods and contracts: the number of weekdays between two dates.",
    "Invoices and projects: how old something is in days and weeks.",
    "Trips: the day count between check-in and check-out equals the number of nights.",
  ],
  examples: [
    "2027-01-01 to 2028-01-01 → 365 days, 52.1428571428571 weeks, 260 weekdays",
    "Monday 2027-01-04 to Monday 2027-01-11 → 7 days, 1 week, 5 weekdays",
    "2027-01-11 to 2027-01-04 → -7 days, -1 week, -5 weekdays",
  ],
  sections: [
    {
      heading: "How the count works",
      body: [
        "Days = end date − start date. The start day is not counted, so Monday to Tuesday is 1 day. Add 1 if you need to count both the first and the last day.",
        "Weeks = days ÷ 7, shown as a decimal.",
        "If the end date is before the start date, all three numbers are negative.",
        "Dates use the Gregorian calendar for the years 1 to 9999, read as midnight UTC.",
      ],
    },
    {
      heading: "Business days between two dates",
      id: "business-days",
      body: [
        "The Weekdays line counts Monday to Friday. It skips the start date and includes the end date. From Friday 2027-01-01 to Monday 2027-01-04 is 3 days but 1 weekday, because only the Monday counts.",
        "Holidays are not removed. Christmas Day 2026 falls on a Friday, so 2026-12-24 to 2026-12-28 gives 2 weekdays: the 25th and the 28th both count. Subtract the public holidays in your country yourself.",
        "Some business-day rules count the start date as well. If yours does and the start date is a weekday, add 1.",
      ],
      links: [{ href: "/en/tools/date/add-days", text: "Add or subtract days from a date" }],
    },
  ],
  limits: [
    "Holidays are not excluded from the weekday count.",
    "Weekends are always Saturday and Sunday.",
    "Whole days only. Times of day are ignored.",
    "Years 1 to 9999. Dates before 1582 follow today's Gregorian rules, so they can differ from historical records.",
    "The offset in Shift a date must be a whole number from -4000000 to 4000000.",
    "Results are for planning. For legal, tax or immigration deadlines, check the rule that sets the deadline.",
  ],
  faq: [
    {
      q: "Does the day count include the start date?",
      a: "No. It is the end date minus the start date, so 2027-01-01 to 2027-01-04 is 3 days. Add 1 to count both ends, for example for the length of an event.",
    },
    {
      q: "Does daylight saving time change the result?",
      a: "No. Each date is read as midnight UTC, so every day is exactly 24 hours here. 2027-03-13 to 2027-03-15 is 2 days, even though US clocks change on 2027-03-14.",
    },
  ],
} satisfies Article;
