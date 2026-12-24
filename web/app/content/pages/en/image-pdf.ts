import type { Article } from "../../types.ts";

export default {
  title: "JPG to PDF: Combine Images into One PDF",
  metaDescription:
    "Turn JPG, PNG, WebP and other images into one PDF, one image per page. Normal JPGs go in as is, with no recompression. A4, Letter or fit to image.",
  h1: "Combine Images into One PDF",
  intro:
    "Add photos, scans or screenshots, put them in order, and get one PDF with an image on each page. A normal JPG goes into the PDF unchanged, so it loses no quality. Everything runs in your browser, and the images are not uploaded.",
  steps: [
    "Click Choose files and add PNG, JPG, WebP, GIF, BMP or AVIF images.",
    "Set the page order under File order. Drag an image by its handle or use the arrows.",
    "Pick a Page size: Fit to image, A4 or US Letter. Add a Margin in points for white space around each image; 72 points is one inch.",
    "Type a file name if you like (the default is images.pdf), click Convert and download the PDF.",
  ],
  useCases: [
    "Send phone photos of a signed form or of receipts as one PDF.",
    "Turn scanned pages saved as JPG into one document for an application.",
    "Combine screenshots into a single file for a bug report or a lesson.",
    "Make a simple photo handout or portfolio to print.",
  ],
  examples: [
    "receipt-1.jpg, receipt-2.jpg and receipt-3.png on A4 with a 36 pt margin → images.pdf with 3 portrait A4 pages, each image centered with at least half an inch of white around it.",
    "A 1200 × 1600 px photo with Fit to image and no margin → one 900 × 1200 pt page (12.5 × 16.7 in). Fit to image counts 96 pixels as one inch.",
  ],
  sections: [
    {
      heading: "Which images keep their exact quality",
      body: [
        "A normal JPG is copied into the PDF byte for byte. It isn't decoded or compressed again, so the photo looks exactly as before and the PDF is only a little bigger than the JPG files.",
        "Other images are first drawn by your browser and stored inside the PDF as PNG. That covers PNG, WebP, GIF, BMP and AVIF, and also JPGs with a rotation tag, which many phone cameras add. PNG is lossless, so nothing is lost, but a photo stored as PNG can make the PDF several times larger than the original file.",
      ],
    },
    {
      heading: "PNG to PDF",
      id: "png-to-pdf",
      body: [
        "PNG files work the same way: add them, order them and convert. Each one is stored as PNG again, so screenshots and scanned text stay sharp.",
        "Transparent parts of a PNG sit on the white page, so they show as white. Animated PNGs and GIFs keep a single frame, because a PDF page can't play animation.",
      ],
      links: [
        {
          href: "/en/tools/image-converter",
          text: "Convert photos to JPG first to keep the PDF small",
        },
      ],
    },
  ],
  limits: [
    "A4 and US Letter pages are always portrait. A wide photo is shrunk to the page width, with empty space above and below. Choose Fit to image for landscape pages.",
    "On A4 or Letter, every image is scaled to fill the space inside the margins, so a small image is enlarged and can look soft.",
    "PNG, WebP, GIF, BMP, AVIF and rotated JPGs can be at most 8192 pixels on a side and 24 million pixels in total. Normal JPGs skip that step and have no pixel limit in the tool.",
    "Margins go from 0 to 100 points.",
    "One image per page. Several images can't share a page.",
    "WebP and AVIF are decoded by your browser. An older browser that can't display them can't convert them either.",
  ],
  faq: [
    {
      q: "Does turning a JPG into a PDF reduce its quality?",
      a: "Not for a normal JPG, because its data is copied into the PDF as it is. A JPG with a camera rotation tag is turned upright and stored as PNG instead, which is lossless, so it doesn't lose quality either.",
    },
    {
      q: "Why is my PDF much bigger than my images?",
      a: "Some of them were stored as PNG. That happens to PNG, WebP, GIF, BMP and AVIF files and to rotated JPGs. A photo saved as PNG takes far more space than the same photo as JPG or WebP. Convert the photos to JPG first if size matters.",
    },
    {
      q: "In what order are the pages?",
      a: "Top to bottom, as listed under File order. New images join the end of the list, and you can move them before you convert.",
    },
  ],
} satisfies Article;
