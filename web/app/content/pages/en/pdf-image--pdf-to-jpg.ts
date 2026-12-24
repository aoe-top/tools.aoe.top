import type { Article } from "../../types.ts";

export default {
  title: "PDF to JPG: Save Each Page as an Image",
  metaDescription:
    "Save every PDF page as a JPG. JPEG is preselected, at quality 0.92 on a white background, from 1× to 4× scale (up to 288 DPI). No upload, no sign-up.",
  h1: "Convert PDF to JPG",
  name: "PDF to JPG",
  intro:
    "This page opens the PDF to image tool with JPEG already selected. Each page you pick is saved as its own .jpg file. JPGs stay small for pages full of photos, and nearly every app, website and phone accepts them. The pages are drawn in your browser, so your PDF is not uploaded.",
  steps: [
    "Click Choose files and add your PDF. You can add more than one.",
    "Leave Page range empty to convert every page, or type the pages you want, such as 1, 3-5.",
    "Check that Format shows JPEG, then pick a Render scale: 2× for screens, 3× or 4× for print.",
    "Click Convert, then download each JPG or click Download all (ZIP).",
  ],
  useCases: [
    "Upload a page to a portal that only accepts JPG, such as a job or school application.",
    "Share one page of a menu, a flyer or a brochure in a chat app.",
    "Drop PDF pages into slides, a photo book or a website builder that wants image files.",
  ],
  examples: [
    "menu.pdf with 2 US Letter pages, at 2× → menu-page-1.jpg and menu-page-2.jpg, each 1224 × 1584 px.",
    "Page range 4 at 4× → one 2448 × 3168 px JPG of page 4, if the page is US Letter.",
  ],
  sections: [
    {
      heading: "JPG quality and file size",
      body: [
        "Quality is fixed at 0.92 on the browser's scale of 0 to 1, and there is no slider. Photos look like the original, and text stays readable.",
        "The render scale sets the pixel size, and with it the file size: 4× has four times the pixels of 2×. For smaller files, pick a lower scale, or run the JPGs through an image compressor afterwards.",
      ],
      links: [{ href: "/en/tools/image-compressor", text: "Compress the JPGs" }],
    },
    {
      heading: "Is there a 300 or 600 DPI option?",
      body: [
        "No. The highest setting is 4×, which is 288 pixels per inch of paper. That is close to 300 DPI and fine for most office printing, but the tool can't go higher.",
      ],
      links: [
        { href: "/en/tools/pdf-image#dpi", text: "Pixel sizes for each scale" },
      ],
    },
  ],
  limits: [
    "JPEG has no transparency, so every page is drawn on white.",
    "Each image can be at most 8192 pixels on a side and 24 million pixels in total.",
    "Text in a JPG is part of the picture. You can't select or search it.",
    "One image per page. The tool can't stitch pages into one long image.",
    "Password-protected PDFs can't be opened.",
  ],
  faq: [
    {
      q: "Will the JPG look exactly like the PDF?",
      a: "Close to it. Fine lines and small text can look a little softer than in the PDF, which is normal for JPEG. If they must stay perfectly sharp, switch Format to PNG.",
    },
    {
      q: "Can I convert all pages at once?",
      a: "Yes. Leave Page range empty. Each page becomes its own JPG, named after the PDF with the page number at the end, and Download all (ZIP) saves them in one archive.",
    },
    {
      q: "Does it work on a phone?",
      a: "Yes, in a current mobile browser. Each page is drawn in memory, so start with 2× on a phone and go higher only if you need to.",
    },
  ],
} satisfies Article;
