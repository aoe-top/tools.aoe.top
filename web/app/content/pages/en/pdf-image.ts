import type { Article } from "../../types.ts";

export default {
  title: "PDF to Image Converter: PNG up to 288 DPI",
  metaDescription:
    "Save PDF pages as PNG images at 1× to 4× scale, about 72 to 288 DPI, or as JPEG. Convert a page range or the whole file, right in your browser.",
  h1: "Convert PDF Pages to Images",
  intro:
    "Each page you pick becomes one image file. PNG is the default, because it keeps small text and thin lines sharp. You choose the size with a render scale from 1× to 4×. The PDF is opened and drawn in your browser, so it is not uploaded.",
  steps: [
    "Click Choose files and add one or more PDFs.",
    "Type a Page range such as 1-3, 6, or leave it empty to convert every page.",
    "Choose PNG or JPEG under Format, and a Render scale. 2× is the default.",
    "Click Convert. Use Preview to check an image, then download it or click Download all (ZIP).",
  ],
  useCases: [
    "Put a chart or a slide from a PDF into an email, a chat or a document that only takes images.",
    "Post a page of a flyer, a menu or a poster on social media.",
    "Make page images for a website, a product listing or a course.",
    "Keep a picture of a signed page with your records.",
  ],
  examples: [
    "guide.pdf, range 2-4, 7 → guide-page-2.png, guide-page-3.png, guide-page-4.png and guide-page-7.png.",
    "One US Letter page at 2× → a 1224 × 1584 px PNG. At 4× → 2448 × 3168 px.",
  ],
  sections: [
    {
      heading: "PNG or JPG?",
      id: "png",
      body: [
        "PNG is lossless. Small type, thin lines and flat colors stay crisp, so it suits documents, forms, charts and diagrams. The files are larger, most of all for pages full of photos.",
        "JPEG makes smaller files for pages that are mostly photos or scans. This tool saves JPEG at quality 0.92, so text stays readable, though sharp edges can get slightly soft.",
        "Both formats get a white background. A PNG from this tool is not transparent, even where the PDF page has no background.",
      ],
      links: [
        {
          href: "/en/tools/pdf-image/pdf-to-jpg",
          text: "PDF to JPG, with JPEG already selected",
        },
      ],
    },
    {
      heading: "Resolution and DPI",
      id: "dpi",
      body: [
        "PDF pages are measured in points, 72 to the inch. The render scale multiplies that, so 1× gives 72 pixels per inch of paper and 4× gives 288. There is no 300 or 600 DPI setting.",
        "An image can be at most 8192 pixels on a side and 24 million pixels in total. Pages up to A3 or Tabloid fit at every scale. A poster or a large drawing may need a lower scale; if a page is too big, the tool says so.",
      ],
      table: {
        head: ["Scale", "DPI", "US Letter (px)", "A4 (px)"],
        rows: [
          ["1×", "72", "612 × 792", "596 × 842"],
          ["1.5×", "108", "918 × 1188", "893 × 1263"],
          ["2×", "144", "1224 × 1584", "1191 × 1684"],
          ["3×", "216", "1836 × 2376", "1786 × 2526"],
          ["4×", "288", "2448 × 3168", "2382 × 3368"],
        ],
      },
    },
  ],
  limits: [
    "The images are pictures of the pages. Text in them can't be selected or searched.",
    "Every image has a white background. There is no transparent option.",
    "Each image can be at most 8192 pixels on a side and 24 million pixels in total.",
    "Password-protected PDFs can't be opened.",
    "Pages are drawn one after another. A long PDF at 4× takes a while, and you can cancel at any time.",
  ],
  faq: [
    {
      q: "Which render scale should I pick?",
      a: "2× (144 DPI) is plenty for reading on a screen or pasting into slides. Pick 3× or 4× (216 or 288 DPI) for printing, or when you need to zoom into small text. Higher scales make larger files.",
    },
    {
      q: "Can I convert several PDFs at once?",
      a: "Yes. Add them all and they are converted one by one with the same settings. Each image name starts with its PDF's name and ends with the page number.",
    },
    {
      q: "Will the images look like the PDF in my reader?",
      a: "Very close. Pages are drawn with pdf.js, the PDF engine built into Firefox. If the PDF doesn't include one of its fonts, a standard font stands in, which can change how that text looks.",
    },
  ],
} satisfies Article;
