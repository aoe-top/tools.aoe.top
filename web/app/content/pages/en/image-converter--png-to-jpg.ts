import type { Article } from "../../types.ts";

// Sizes below were measured on 2026-12-24 in Chromium 160 with this tool. Sources for every
// feature claim: /tmp/tools-aoe-seo/notes/media/claims.md.
export default {
  title: "Convert PNG or WebP to JPG",
  metaDescription:
    "Save PNG or WebP images as JPG on your device. Transparent areas turn white, quality starts at 90, and animated WebP files are refused.",
  h1: "Convert PNG or WebP to JPG",
  name: "PNG or WebP to JPG",
  intro:
    "JPG has no transparency, so each PNG or WebP image is drawn on a white background before it is saved as a .jpg file. JPEG is the preselected output here, for the sites and apps that still take only JPG, and nothing is uploaded. The byte counts below were measured in Chromium 160 on 2026-12-24; other browsers' encoders give different sizes.",
  steps: [
    "Add PNG or WebP images. JPG files work too if you want to save them again.",
    "JPEG is already selected. Set the quality, which starts at 90.",
    "Click Convert and check the preview. Transparent areas are now white.",
    "Download each .jpg file, or all of them as a ZIP.",
  ],
  useCases: [
    "Uploading a PNG screenshot to a form that only takes JPG.",
    "Opening a WebP image saved from a website in an app that cannot read WebP.",
    "Sending a photo that was saved as PNG at a fraction of its size.",
  ],
  examples: [
    "A 1920 × 1080 PNG screenshot of 2,618,008 bytes to JPG at quality 90: 418,825 bytes.",
    "A 600 × 400 PNG logo with transparent corners to JPG: 8,627 bytes, with white corners.",
    "A 1280 × 1280 WebP photo of 463,832 bytes to JPG at quality 90: 498,899 bytes.",
  ],
  sections: [
    {
      heading: "WebP to JPG",
      id: "webp-to-jpg",
      body: [
        "WebP images saved from websites convert the same way: add the file, keep JPEG, and convert. The JPG often comes out larger than the WebP, because WebP compresses better at a similar quality. Our 463,832-byte WebP became a 498,899-byte JPG at quality 90.",
        "Animated WebP files are refused with a message. The converter does not quietly keep only the first frame.",
      ],
    },
    {
      heading: "Why the background turns white",
      id: "white-background",
      body: [
        "JPEG has no alpha channel. Before drawing your image, the converter fills the whole canvas with white, so fully transparent areas become white and semi-transparent edges blend into white.",
        "To keep transparency, convert to PNG or WebP instead. White is the only background JPG output uses here.",
      ],
      links: [
        { href: "/en/tools/image-converter/webp-to-png", text: "Convert WebP or JPG to PNG" },
        { href: "/en/tools/image-converter#formats", text: "Compare JPEG, PNG and WebP" },
      ],
    },
    {
      heading: "Picking a JPG quality",
      id: "quality",
      body: [
        "90 keeps text and edges clean in most images. If size matters more than detail, try 75 to 82 and compare the preview. If a form names a maximum file size, let the compressor's Target size mode choose the quality.",
      ],
      links: [{ href: "/en/tools/image-compressor/target-size", text: "Compress an image to a target size" }],
    },
  ],
  limits: [
    "JPG has no transparency: transparent and semi-transparent pixels are blended with white.",
    "Animated WebP and animated PNG files are refused.",
    "Every conversion is a new lossy encode, so saving a JPG as JPG again loses a little more detail.",
    "Up to 16,384 pixels on a side and 40 million pixels per image.",
    "Metadata from the original is not copied.",
  ],
  faq: [
    {
      q: "Can I pick a background color other than white?",
      a: "No. JPG output always uses white. Convert to PNG or WebP to keep transparency, then add a background in an image editor.",
    },
    {
      q: "Why is my JPG bigger than the WebP?",
      a: "WebP compresses better than JPEG at a similar quality. Lower the JPG quality, or use the compressor's Target size mode to hit a specific size.",
    },
    {
      q: "Does a PNG lose quality when it becomes a JPG?",
      a: "A little. JPEG drops some detail to save space, and it shows first around small text and sharp lines. Raise the quality toward 100 if text looks fuzzy.",
    },
    {
      q: "Can I convert several PNG files to JPG at once?",
      a: "Yes. Add them all, click Convert once, then use Download all (ZIP).",
    },
  ],
} satisfies Article;
