import type { Article } from "../../types.ts";

// Sizes below were measured on 2026-12-24 in Chromium 160 with this tool. Sources for every
// feature claim: /tmp/tools-aoe-seo/notes/media/claims.md.
export default {
  title: "Convert Images to JPG, PNG or WebP",
  metaDescription:
    "Switch JPG, PNG and WebP images between those three formats on your device. PNG and WebP keep transparency; JPG fills it with white.",
  h1: "Convert Images to JPG, PNG or WebP",
  intro:
    "Use this converter when an app or website wants a different image format. It reads JPG, PNG and WebP files and saves them as any of the three, one file or a whole batch at a time. It runs in your browser, so nothing is uploaded, and it is free with no sign-up.",
  steps: [
    "Add JPG, PNG or WebP images by dropping them on the page or clicking Choose images.",
    "Pick the output format: PNG, JPEG or WebP. WebP is selected when the page opens.",
    "For JPEG and WebP, set the quality (90 by default). PNG has no quality setting.",
    "Click Convert and check the preview, especially around transparent edges.",
    "Download each file, or all of them as a ZIP.",
  ],
  useCases: [
    "A website or form that accepts only JPG.",
    "An image editor that cannot open a WebP file saved from a browser.",
    "Turning PNG screenshots into much smaller WebP files for a blog or docs page.",
    "Moving a logo with a transparent background between WebP and PNG without losing the transparency.",
  ],
  examples: [
    "A 1920 × 1080 PNG screenshot of 2,618,008 bytes to JPEG at quality 90: 418,825 bytes.",
    "The same screenshot to WebP at quality 90: 351,272 bytes.",
    "A 600 × 400 PNG logo with transparent corners to WebP: 5,500 bytes, corners still transparent. To JPEG: 8,627 bytes, corners white.",
    "A 1280 × 1280 JPEG photo of 460,545 bytes to PNG: 3,981,173 bytes, more than eight times larger.",
  ],
  sections: [
    {
      heading: "Which format to choose",
      id: "formats",
      body: [
        "JPEG opens almost everywhere but has no transparency. PNG keeps every pixel exactly, which makes it the safe choice for screenshots and editing, but photos saved as PNG get very large. WebP keeps transparency and is often the smallest of the three; current browsers open it, though some older software does not.",
      ],
      table: {
        head: ["Format", "Transparency", "Quality slider", "Good for"],
        rows: [
          ["JPEG", "No, filled white", "Yes", "Photos, strict forms"],
          ["PNG", "Yes", "No, lossless", "Screenshots, editing"],
          ["WebP", "Yes", "Yes", "Web pages, small files"],
        ],
      },
    },
    {
      heading: "Transparent backgrounds",
      id: "transparency",
      body: [
        "PNG and WebP output keep transparent and semi-transparent pixels as they are. JPEG has no alpha channel, so the converter paints the canvas white before drawing the image, and the settings panel notes this when JPEG is selected.",
        "Converting a JPG to PNG or WebP does not make its background transparent. The JPG never had transparency, and this site has no background remover.",
      ],
      links: [
        { href: "/en/tools/image-converter/png-to-jpg", text: "Convert PNG or WebP to JPG" },
        { href: "/en/tools/image-converter/webp-to-png", text: "Convert WebP or JPG to PNG" },
      ],
    },
    {
      heading: "Convert PNG or JPG to WebP",
      id: "to-webp",
      body: [
        "WebP is the default output. For PNG screenshots and graphics it can be far smaller while keeping transparency: our 1920 × 1080 screenshot went from 2,618,008 bytes to 351,272 at quality 90.",
        "A JPG saved as WebP at a high quality may barely change, because the JPG is already compressed. Our test photo was 460,545 bytes as JPG and 463,832 bytes as WebP at quality 90. When the goal is a smaller file, lower the quality or use the compressor.",
      ],
      links: [{ href: "/en/tools/image-compressor#quality", text: "How quality changes file size" }],
    },
  ],
  limits: [
    "Input: static JPG, PNG and WebP only. HEIC, AVIF, GIF, BMP, TIFF and SVG are refused.",
    "Animated WebP and animated PNG files are refused. The converter does not keep only the first frame.",
    "Output: PNG, JPEG or WebP. There is no SVG, ICO or PDF output; Image to PDF makes PDFs.",
    "Up to 16,384 pixels on a side and 40 million pixels per image.",
    "Width and height stay the same, and metadata is not copied to the new file.",
    "Files keep their name with a new extension, so photo.png becomes photo.jpg.",
  ],
  faq: [
    {
      q: "Can I convert HEIC photos from an iPhone?",
      a: "Not here. HEIC is not one of the accepted formats. To get JPG photos from the camera, set Settings > Camera > Formats to Most Compatible on the iPhone.",
    },
    {
      q: "Will converting to PNG improve quality?",
      a: "No. PNG stores the pixels it is given without further loss, but it cannot bring back detail a JPG or WebP already dropped. The file only gets larger.",
    },
    {
      q: "Can I convert many images at once?",
      a: "Yes. Add as many files as you like and click Convert once. Download all (ZIP) saves them together, and files with the same name get -2, -3 and so on inside the ZIP.",
    },
    {
      q: "Does converting change the image size?",
      a: "No. Width and height stay the same. Use the resizer to change dimensions.",
    },
  ],
} satisfies Article;
