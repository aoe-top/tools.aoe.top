import type { Article } from "../../types.ts";

// Sizes below were measured on 2026-12-24 in Chromium 160 with this tool. Sources for every
// feature claim: /tmp/tools-aoe-seo/notes/media/claims.md.
export default {
  title: "Convert WebP to PNG, Keep Transparency",
  metaDescription:
    "Save WebP or JPG images as lossless PNG files on your device. WebP transparency is kept, a JPG stays opaque, and photos as PNG get much larger.",
  h1: "Convert WebP or JPG to PNG",
  name: "WebP or JPG to PNG",
  intro:
    "PNG opens in almost every image editor and keeps transparency. With PNG already selected, WebP or JPG images are saved as lossless .png files with no quality to choose. Files are converted in your browser and never uploaded. The byte counts below were measured in Chromium 160 on 2026-12-24; other browsers' encoders give different sizes.",
  steps: [
    "Add WebP or JPG images. PNG files work too if you want to save them again.",
    "PNG is already selected. There is no quality slider, because PNG is lossless.",
    "Click Convert and compare the sizes in the preview.",
    "Download each .png file, or all of them as a ZIP.",
  ],
  useCases: [
    "Opening a WebP saved from a website in an editor that does not read WebP.",
    "Keeping a transparent WebP sticker or logo transparent in an app that only takes PNG.",
    "Making a lossless copy to edit, so later saves add no more compression artifacts.",
  ],
  examples: [
    "A 600 × 400 WebP logo with transparent corners and a half-transparent strip to PNG: 21,488 bytes, corners still transparent and the strip still at half opacity.",
    "A 1280 × 1280 WebP photo of 463,832 bytes to PNG: 3,908,940 bytes, about eight times larger.",
    "A 1280 × 1280 JPG photo of 460,545 bytes to PNG: 3,981,173 bytes.",
  ],
  sections: [
    {
      heading: "JPG to PNG",
      id: "jpg-to-png",
      body: [
        "A JPG converts to PNG the same way. The PNG keeps the pixels as your browser decoded them, compression artifacts included, so it does not look better. It is simply safe from further loss when you edit and save it again.",
        "Converting does not make a JPG's background transparent. JPG files have no transparency to keep, and this site has no background remover.",
      ],
      links: [{ href: "/en/tools/image-converter#transparency", text: "Transparent backgrounds" }],
    },
    {
      heading: "Why PNG files are bigger",
      id: "file-size",
      body: [
        "PNG compresses without losing anything. That works well for flat graphics and screenshots, and poorly for photos: our test photo grew more than eightfold as PNG.",
        "If you need a smaller file that keeps transparency, WebP is usually a fraction of the PNG size.",
      ],
      links: [
        { href: "/en/tools/image-converter#to-webp", text: "Convert PNG or JPG to WebP" },
        { href: "/en/tools/image-compressor#png", text: "Compressing PNG files" },
      ],
    },
  ],
  limits: [
    "PNG output is lossless. There is no quality or compression level to set.",
    "Saving a PNG as PNG again does not shrink it, and the result can be larger.",
    "Animated WebP files are refused; only static images convert.",
    "Up to 16,384 pixels on a side and 40 million pixels per image.",
    "Metadata from the original is not copied.",
  ],
  faq: [
    {
      q: "Does WebP to PNG lose quality?",
      a: "No further loss. The PNG stores the pixels as your browser decoded them. Detail that a lossy WebP already dropped does not come back.",
    },
    {
      q: "Will my transparent WebP stay transparent?",
      a: "Yes. Transparency is kept, including half-transparent edges.",
    },
    {
      q: "Can I make the PNG smaller?",
      a: "Not with a PNG setting here. For a smaller file that keeps transparency, convert to WebP, where you can set the quality.",
    },
    {
      q: "Why won't my WebP file open in the converter?",
      a: "It is probably animated, and animated WebP is refused. Static WebP files up to 16,384 pixels on a side work.",
    },
  ],
} satisfies Article;
