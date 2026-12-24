import type { Article } from "../../types.ts";

export default {
  title: "Rearrange, Rotate or Delete PDF Pages",
  metaDescription:
    "Reorder, rotate or delete pages in one PDF with buttons, or type an order such as 3, 1-2, 5:90. Rotation is saved in the file. Runs in your browser.",
  h1: "Rearrange PDF Pages",
  intro:
    "Open one PDF and fix its pages. Move them, turn them or drop the ones you don't need, then save a new copy. You can work page by page in the list, or type the whole order at once. The PDF never leaves your device.",
  steps: [
    "Click Open file and choose one PDF. Its pages appear under Page order and rotation.",
    "Use the arrows to move a page, the rotate button to turn it 90° clockwise, and the X to remove it.",
    "Or type the order in Set order by page number, for example 3, 1-2, 5:90, and click the Apply button next to it. Pages you leave out are removed.",
    "Change the file name if you like. The default is the original name with -edited added.",
    "Click the Apply button at the bottom of the settings to build the new PDF, then download it.",
  ],
  useCases: [
    "Fix a scan where some pages came out sideways or upside down.",
    "Move a summary to the front or an appendix to the back.",
    "Remove blank pages, or pages with details you don't want to share.",
    "Put pages in the order a print shop or an online form asks for.",
  ],
  examples: [
    "Order 3, 1-2, 5:90 on a 5-page PDF → page 3, then pages 1 and 2, then page 5 turned 90° clockwise. Page 4 is removed.",
    "Order 1-10:180 on a 10-page scan that went through the feeder upside down → all ten pages turned the right way, in the same order.",
  ],
  sections: [
    {
      heading: "Rotate PDF pages and save the result",
      id: "rotate",
      body: [
        "A PDF viewer can turn a page on screen, but that turn is usually gone when you close the file. This tool writes the rotation into the new PDF, so the pages open the right way in any reader, on any device.",
        "Each click of the rotate button adds 90° clockwise, and the row shows how far you have turned it. The turn adds to any rotation the page already had, so a page saved at 90° that you turn once more ends up at 180°.",
        "To turn many pages at once, add the angle after a page or a range. 1-5:90, 6-10 turns pages 1 to 5 and keeps 6 to 10 as they are. Only 90, 180 and 270 are accepted. List every page you want to keep, because pages you leave out are removed.",
      ],
    },
    {
      heading: "Delete pages from a PDF",
      id: "delete-pages",
      body: [
        "Click the X on each page you don't want. Or type only the pages to keep: on a 9-page file, 1-3, 6-9 drops pages 4 and 5.",
        "Removed pages are left out of the new file, not hidden in it. A PDF needs at least one page, so the last page can't be removed.",
      ],
      links: [
        {
          href: "/en/tools/pdf-split#extract-pages",
          text: "Extract pages into a separate PDF instead",
        },
      ],
    },
  ],
  limits: [
    "One PDF at a time. To work across several files, combine them with the PDF merger first.",
    "Thumbnails show for the first 6 pages in the list. Later pages show an icon, but you can still move, turn and remove them.",
    "Each page can be listed once, so a page can't be duplicated here.",
    "Rotation works in 90° steps. It can't straighten a slightly crooked scan.",
    "Password-protected PDFs can't be opened.",
  ],
  faq: [
    {
      q: "Does the original PDF change?",
      a: "No. The tool builds a new file for you to download. The original stays where it was, under its old name.",
    },
    {
      q: "How do I undo my changes?",
      a: "Click Reset above the page list. It brings back the original order with no added rotation. Nothing is final until you download the new file.",
    },
    {
      q: "Why is the remove button grayed out?",
      a: "Only one page is left. A PDF must have at least one page, so the last one can't be removed.",
    },
  ],
} satisfies Article;
