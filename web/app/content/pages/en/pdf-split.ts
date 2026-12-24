import type { Article } from "../../types.ts";

export default {
  title: "Split a PDF by Page Range",
  metaDescription:
    "Split a PDF into separate files by page range, such as 1-3; 4-6, or into single pages. Each group becomes its own PDF. No upload, no sign-up.",
  h1: "Split a PDF into Separate Files",
  intro:
    "Type the page ranges you want, and each range becomes a new PDF. Leave the box empty to get one file per page. Pages are copied unchanged and your original file stays as it is. The split runs in your browser, so nothing is uploaded.",
  steps: [
    "Click Choose files and pick the PDF.",
    "In Page groups, write one group for each file you want. Separate groups with a semicolon or a new line, for example 1-3; 4-6; 7.",
    "Inside a group, combine pages with commas and hyphens. 1-2, 5 makes one file with pages 1, 2 and 5.",
    "Click Split. Download each part, or click Download all (ZIP) to save them together.",
  ],
  useCases: [
    "Send a colleague only the chapter they need instead of the whole manual.",
    "Turn a scanned stack of receipts into one PDF per receipt.",
    "Pull the signature page out of a contract so you can print and sign it.",
    "Split a year of bank statements saved as one PDF into one file per month.",
  ],
  examples: [
    "report.pdf (7 pages), groups 1-3; 4-6; 7 → report-part-1.pdf (pages 1–3), report-part-2.pdf (pages 4–6) and report-part-3.pdf (page 7).",
    "scan.pdf (3 pages), groups left empty → scan-page-1.pdf, scan-page-2.pdf and scan-page-3.pdf.",
    "Group 5, 2 → one PDF with page 5 first and page 2 second. Pages follow the order you type.",
  ],
  sections: [
    {
      heading: "Extract pages from a PDF",
      id: "extract-pages",
      body: [
        "To pull a few pages out of a PDF, write just one group, such as 3-7 or 2, 9, 14. You get one new file with only those pages. The other pages are left out, and your original PDF is not changed.",
        "You can extract several sets in one go. 1-2; 10-12 gives two files: one with pages 1 and 2, and one with pages 10 to 12.",
      ],
      links: [
        {
          href: "/en/tools/pdf-pages#delete-pages",
          text: "Delete pages and keep the rest in one file",
        },
      ],
    },
    {
      heading: "On a Mac, Preview can do this too",
      body: [
        "In Preview, show the thumbnails in the sidebar, select the pages you want and drag them to the desktop. That saves them as a new PDF. This tool is quicker when you want many parts at once, typed as page ranges, or when you're not on a Mac.",
      ],
    },
  ],
  limits: [
    "A page can appear only once in each group. 1-3, 2 is an error, but the same page may appear in two different groups.",
    "Page numbers start at 1 and must exist in the file. 8-10 on a 9-page PDF stops with an error.",
    "Password-protected PDFs can't be opened.",
    "If you split several PDFs at once, every file uses the same groups. A group that doesn't fit a shorter file makes that file fail, and the error names it; the other files still split.",
    "Each part is a new PDF that holds pages only, so bookmarks from the original are not kept.",
  ],
  faq: [
    {
      q: "What are the new files called?",
      a: "The original name plus -part-1, -part-2 and so on, in the order of your groups. When the groups box is empty, the number is the page instead, such as -page-4.",
    },
    {
      q: "Does splitting reduce the quality?",
      a: "No. Each page is copied into the new file as it is, with the same text, images and page size. Nothing is redrawn or compressed.",
    },
    {
      q: "Can I split several PDFs at once?",
      a: "Yes. Add them all before you click Split. Each part's name starts with its own file's name, so the results don't get mixed up.",
    },
  ],
} satisfies Article;
