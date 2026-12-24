import type { Article } from "../../types.ts";

export default {
  title: "Merge PDF Files Without Uploading",
  metaDescription:
    "Combine two or more PDFs into one file, in the order you set. The merge runs in your browser, so nothing is uploaded. No sign-up, no watermark.",
  h1: "Merge PDF Files",
  intro:
    "Add your PDFs, put them in order, and download one combined file. Every page is copied as it is, with the same text, images, page size and rotation. The work happens in this browser tab, so your files stay on your device. There is no account, no daily limit and no watermark.",
  steps: [
    "Click Choose files or drop your PDFs on the box. Files you add later go to the end of the list.",
    "Set the order under Merge order. Drag a file by its handle, or use the up and down arrows next to it.",
    "Check the page total under File name. Type a new name if you like; otherwise the file is called merged-document.pdf.",
    "Click Merge, then click the file under Result to download it.",
  ],
  useCases: [
    "Put a signed contract and its appendices into one file before you email it.",
    "Combine monthly statements or invoices for an expense report or a tax folder.",
    "Join pages that your scanner saved as separate PDFs.",
    "Put a cover page from one PDF in front of a report from another.",
  ],
  examples: [
    "cover.pdf (1 page) + report.pdf (12 pages) + appendix.pdf (3 pages) → merged-document.pdf with 16 pages: the cover, then the report, then the appendix.",
  ],
  sections: [
    {
      heading: "What stays on your device",
      body: [
        "Many online mergers upload your files and build the PDF on their server. Here, the page loads a PDF library into your browser and builds the new file on your computer or phone.",
        "You can check this yourself. Open your browser's developer tools, switch to the Network tab and merge two files. The page loads its own scripts, but no request carries your PDFs.",
      ],
    },
    {
      heading: "Change the page order after merging",
      body: [
        "A merge keeps each file's pages together, in that file's own order. To put a page from one file between the pages of another, merge first. Then open the result in the page organizer and move, rotate or remove pages there.",
      ],
      links: [
        { href: "/en/tools/pdf-pages", text: "Rearrange PDF pages" },
        {
          href: "/en/tools/pdf-split#extract-pages",
          text: "Extract a few pages into a new PDF",
        },
      ],
    },
  ],
  limits: [
    "You need at least two PDFs. With one file, the Merge button stays off.",
    "Password-protected PDFs can't be opened. Remove the password in your PDF reader, then add the unlocked copy.",
    "Only pages are copied. The merged file has no bookmarks and doesn't take the title or author of the source files.",
    "Fillable form fields can stop working in the merged file. Fill in the form before you merge.",
    "There is no file size cap, but each PDF is read into memory. Very large files can be slow or fail on a phone.",
  ],
  faq: [
    {
      q: "How many PDFs can I merge at once?",
      a: "The tool sets no limit. Add as many as you need; they are joined top to bottom as listed under Merge order. Big batches use more memory, so on a phone it can help to merge in a few rounds.",
    },
    {
      q: "Will the merged PDF look different from the originals?",
      a: "No. Pages are copied without being redrawn or compressed, so text stays selectable and images keep their quality. Each page keeps its own size and rotation, so a mix of A4 and Letter pages stays mixed.",
    },
    {
      q: "Why does it say a PDF could not be opened?",
      a: "The file is password-protected or damaged. Open it in a PDF reader. If it asks for a password, save a copy without one and add that copy instead.",
    },
  ],
} satisfies Article;
