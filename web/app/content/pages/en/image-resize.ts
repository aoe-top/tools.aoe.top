import type { Article } from "../../types.ts";

// Sizes below were measured on 2026-12-24 in Chromium 160 with this tool. Sources for every
// feature claim: /tmp/tools-aoe-seo/notes/media/claims.md.
export default {
  title: "Resize Images by Pixels or Percent",
  metaDescription:
    "Change the width and height of JPG, PNG and WebP images, or scale them from 1% to 1600%. Lock the aspect ratio and keep each file's format.",
  h1: "Resize Images",
  intro:
    "Type exact pixel dimensions or a percentage, and the resizer draws each image again at the new size in your browser. It can keep every file in its own format, so a PNG stays a PNG. It is free, needs no account and uploads nothing. The byte counts below were measured in Chromium 160 on 2026-12-24; other browsers' encoders give different sizes.",
  steps: [
    "Add one or more JPG, PNG or WebP images.",
    "Under Resize by, choose Dimensions to type a width and height, or Scale (%) to use a percentage.",
    "With Lock aspect ratio on, change one side and the other follows. Turn it off to set both sides yourself.",
    "Leave Format on Same as original, or pick PNG, JPEG or WebP.",
    "Click Resize, check the new size shown under the settings, and download.",
  ],
  useCases: [
    "Fitting screenshots to the width of a blog or documentation page.",
    "Halving phone photos before you attach them to an email.",
    "Making small thumbnails for a product list.",
    "Enlarging a small icon for a mockup, knowing it will look soft because no detail is added.",
  ],
  examples: [
    "A 1280 × 1280 JPEG of 460,545 bytes at 50%: 640 × 640, 155,413 bytes, still JPEG.",
    "A 1920 × 1080 PNG screenshot of 2,618,008 bytes, width set to 1280 with the ratio locked: 1280 × 720, 1,618,938 bytes, still PNG.",
  ],
  sections: [
    {
      heading: "Resize by percentage",
      id: "percent",
      body: [
        "Choose Scale (%) and enter a value from 1 to 1600. 50 halves both sides, which leaves a quarter of the pixels; 200 doubles them. The new width and height are rounded to whole pixels and never drop below 1.",
        "Percent mode always keeps the aspect ratio. In a batch, each image is scaled from its own size.",
      ],
      table: {
        head: ["Scale", "1920 × 1080 becomes"],
        rows: [
          ["25%", "480 × 270"],
          ["50%", "960 × 540"],
          ["75%", "1440 × 810"],
          ["150%", "2880 × 1620"],
          ["200%", "3840 × 2160"],
        ],
      },
    },
    {
      heading: "Resize to a file size in KB",
      id: "file-size",
      body: [
        "Pixel dimensions do not set a file size. A smaller image is usually a smaller file, but the result also depends on the format and quality: our 1920 × 1080 PNG was still 1.6 MB at 1280 × 720.",
        "If a form asks for an image under 100 KB or 1 MB, use the compressor's Target size mode. It lowers the quality first and scales the image down only when it has to.",
      ],
      links: [{ href: "/en/tools/image-compressor/target-size", text: "Compress an image to a target size" }],
    },
    {
      heading: "Format and quality after resizing",
      id: "format",
      body: [
        "Same as original keeps a PNG as PNG and a JPEG as JPEG. JPEG and WebP results are saved at quality 90 unless you change the slider.",
        "Each resize is a new encode, so resize from your original file rather than from a copy that was already resized.",
      ],
      links: [{ href: "/en/tools/image-converter#formats", text: "Compare JPEG, PNG and WebP" }],
    },
  ],
  limits: [
    "Width and height from 1 to 16,384 pixels, and at most 40 million pixels in the result.",
    "Scale from 1% to 1600%.",
    "With the ratio unlocked, the image is stretched or squashed to fit. The resizer does not crop or add borders.",
    "JPEG output fills transparent areas with white.",
    "Input: static JPG, PNG and WebP. Animated files are refused, and metadata is not copied.",
  ],
  faq: [
    {
      q: "Does resizing reduce quality?",
      a: "Shrinking removes pixels, and JPEG or WebP output is encoded again at the quality you set. Enlarging adds pixels without adding detail, so the image looks softer.",
    },
    {
      q: "Can I resize several images to the same size?",
      a: "Yes. With the ratio locked, every image gets the width or height you typed, and its other side follows its own shape. Turn the lock off to give every image the exact same width and height.",
    },
    {
      q: "How do I make an image square without distortion?",
      a: "Crop it first with the cropper's 1:1 ratio, then resize. Resizing a non-square image to a square with the lock off squashes it.",
    },
    {
      q: "Which formats can I save to?",
      a: "Same as original, PNG, JPEG or WebP.",
    },
  ],
} satisfies Article;
