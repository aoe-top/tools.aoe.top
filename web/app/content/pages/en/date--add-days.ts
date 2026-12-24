import type { Article } from "../../types.ts";

export default {
  title: "Add or Subtract Days from a Date",
  metaDescription:
    "Add or subtract days, weeks, months or years from any date. Months stop at the last day of the month: 2027-01-31 plus 1 month is 2027-02-28.",
  h1: "Add Days to a Date",
  name: "Add days to a date",
  intro:
    "The start date is day 0, and weekends and holidays count like any other day. Shift a date with Days is already set: pick a start date, type how many days to add, and read the new date. Type a minus sign to go back in time.",
  steps: [
    "Pick the start date.",
    "Type the offset in Offset (±): 30 adds 30 days and -30 goes back 30 days.",
    "Keep Days, or switch the unit to Weeks, Months or Years.",
    "Press Calculate. The new date appears as YYYY-MM-DD.",
  ],
  useCases: [
    "Payment terms: an invoice dated 2027-01-15 with 90-day terms is due 2027-04-15.",
    "Return windows and trials: 30 days after 2026-12-24 is 2027-01-23.",
    "Looking back: 30 days before 2027-03-01 is 2027-01-30.",
    "Schedules: 6 weeks after Monday 2027-01-04 is Monday 2027-02-15.",
  ],
  examples: [
    "2027-01-15 + 90 days → 2027-04-15",
    "2027-03-01 with an offset of -30 days → 2027-01-30",
    "2027-01-31 + 1 month → 2027-02-28",
    "2028-01-31 + 1 month → 2028-02-29",
    "2028-02-29 + 1 year → 2029-02-28",
  ],
  sections: [
    {
      heading: "How months and years are added",
      body: [
        "Days and weeks are exact. A week is always 7 days.",
        "Months and years keep the day of the month when the target month has it. When it doesn't, the result moves back to the last day of that month. 2027-01-31 plus 1 month is 2027-02-28, and in the leap year 2028 it is 2028-02-29.",
        "So adding 1 month twice is not the same as adding 2 months. 2027-01-31 plus 1 month, then plus 1 month again, is 2027-03-28. 2027-01-31 plus 2 months is 2027-03-31.",
      ],
    },
    {
      heading: "Which day counts as day 1",
      body: [
        "The start date is day 0. Adding 1 day to 2027-01-04 gives 2027-01-05. If your rule counts the start date as day 1, add one day less.",
        "Every calendar day counts, including weekends and holidays.",
      ],
      links: [{ href: "/en/tools/date#business-days", text: "Count the weekdays between two dates" }],
    },
  ],
  limits: [
    "Calendar days only. Weekends and holidays are not skipped, so it cannot add business days.",
    "Whole numbers only, from -4000000 to 4000000. The result must fall between the years 1 and 9999.",
    "Times of day and time zones are ignored. Dates are whole days in UTC.",
    "Check legal, visa and court deadlines against the rule that sets them. Some count the first day or skip weekends.",
  ],
  faq: [
    {
      q: "What is 2027-01-31 plus one month?",
      a: "2027-02-28. February 2027 has no 31st, so the result stops at the last day of February.",
    },
    {
      q: "How do I subtract days from a date?",
      a: "Type a negative number in Offset (±). An offset of -30 from 2027-03-01 gives 2027-01-30.",
    },
    {
      q: "Can it add business days instead of calendar days?",
      a: "No. Saturdays, Sundays and holidays all count. To see how many weekdays fall between two dates, use Date difference on the main date calculator. It counts Monday to Friday but still includes holidays.",
    },
  ],
} satisfies Article;
