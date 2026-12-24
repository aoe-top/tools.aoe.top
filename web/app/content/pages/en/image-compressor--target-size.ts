import type { Article } from "../../types.ts";

// Sizes below were measured on 2026-12-24 in Chromium 160 with this tool. Sources for every
// feature claim: /tmp/tools-aoe-seo/notes/media/claims.md.
export default {
  title: "Compress an Image to a Target Size in KB",
  metaDescription:
    "Set a limit such as 100 KB and get the highest-quality JPG or WebP that fits. 1 KB counts as 1,000 bytes. An image that can't fit is not saved.",
  h1: "Compress an Image to a Specific File Size",
  name: "Compress to a target size",
  intro:
    "Upload forms often say “max 100 KB” or “under 1 MB”. Target size is set to 100 KB when you arrive. The tool finds the highest quality that fits your limit, and says plainly when an image cannot get that small. The work happens in your browser, and nothing is uploaded. The byte counts below were measured in Chromium 160 on 2026-12-24; other browsers' encoders give different sizes.",
  steps: [
    "Add one or more JPG, PNG or WebP images.",
    "Choose JPEG or WebP as the format. Use JPEG if the form asks for a .jpg file.",
    "Type a limit and pick KB or MB, or tap 50 KB, 100 KB, 200 KB, 500 KB or 1 MB.",
    "Click Compress. Each image shows its exact size in bytes, the quality used and whether it was scaled down.",
    "Download the images that met the limit. An image marked Target not reached has no download.",
  ],
  useCases: [
    "Passport, visa or exam photos with a fixed size cap.",
    "Profile photos for job sites that reject large files.",
    "Forum avatars and email signatures with a strict KB limit.",
    "Listing photos that must stay under 1 MB for a marketplace.",
  ],
  examples: [
    "A 1280 × 1280 JPEG photo of 460,545 bytes, 100 KB, JPEG: 97,197 bytes at quality 21, full size.",
    "The same photo, 100 KB, WebP: 99,152 bytes at quality 27, full size.",
    "The same photo, 200 KB, JPEG: 194,830 bytes at quality 48.",
    "The same photo, 50 KB, WebP: 48,972 bytes at quality 13, scaled down to 1130 × 1130.",
    "A 1920 × 1080 PNG screenshot of 2,618,008 bytes, 100 KB, JPEG: 99,087 bytes at quality 25.",
    "The 1280 × 1280 photo with a limit of 0.1 KB (100 bytes): Target not reached. The smallest JPEG was 864 bytes at 32 × 32, so no file was saved.",
  ],
  sections: [
    {
      heading: "How the size search works",
      id: "how-it-works",
      body: [
        "The tool tries quality 100 first. If that is too big, it tries quality 10, then halves the gap between the two again and again until it has the highest quality that fits.",
        "If quality 10 is still too big, it scales the image down, keeping its shape, and searches again. It stops after 10 steps, or once the shorter side reaches 32 pixels.",
        "The file you download is the exact file that was measured. Nothing is encoded again after the check.",
      ],
    },
    {
      heading: "KB, KiB and the numbers you see",
      id: "units",
      body: [
        "Here 1 KB is 1,000 bytes and 1 MB is 1,000,000 bytes. Some systems, Windows among them, count 1 KB as 1,024 bytes. A file under 100,000 bytes is under 100 KB either way, so the result passes both checks.",
        "In Target size mode the page lists exact byte counts, so you can compare them with the form's limit. Partial bytes in what you type are dropped: 99.9999 KB means 99,999 bytes.",
      ],
      table: {
        head: ["Limit", "Bytes", "In 1,024-byte KB"],
        rows: [
          ["50 KB", "50,000", "48.8"],
          ["100 KB", "100,000", "97.7"],
          ["200 KB", "200,000", "195.3"],
          ["500 KB", "500,000", "488.3"],
          ["1 MB", "1,000,000", "976.6"],
        ],
      },
    },
    {
      heading: "When an image is already small enough",
      id: "already-small",
      body: [
        "If the original is already under the limit, the tool does not make it bigger. It keeps the full size and picks the highest quality that is no larger than the original file.",
        "Only when the chosen format cannot get that small, such as a tiny PNG saved as JPEG, does the result grow. It still stays under your limit, and the page tells you it is larger than the original.",
      ],
    },
    {
      heading: "Why PNG is not offered",
      id: "png",
      body: [
        "PNG is lossless, so its size does not depend on a quality setting and a size search has nothing to adjust. In Target size mode the PNG option is greyed out.",
        "Pick WebP to keep transparency, or JPEG when the form needs a .jpg file. JPEG fills transparent areas with white.",
      ],
      links: [
        { href: "/en/tools/image-compressor#png", text: "Compressing PNG files" },
        { href: "/en/tools/image-compressor#jpeg", text: "Compress and keep JPEG" },
      ],
    },
  ],
  limits: [
    "Output is JPEG or WebP only. PNG is not available in this mode.",
    "Quality never goes below 10. Past that point the image is scaled down instead.",
    "Scaling stops after 10 steps or when the shorter side reaches 32 pixels.",
    "Each try is a full encode, so large images take a few seconds. A 4800 × 4800 photo took about 5 seconds to reach a 50 KB WebP in our test.",
    "Input is the same as the compressor: static JPG, PNG or WebP, up to 16,384 pixels on a side and 40 million pixels.",
  ],
  faq: [
    {
      q: "Why did my image get smaller in width and height?",
      a: "Even quality 10 was over your limit at full size, so the tool scaled the image down until it fit. The result line says “scaled down to” and gives the new size. Raise the limit if you need the full size.",
    },
    {
      q: "Will the file also be under the limit on Windows?",
      a: "Yes. The limit uses 1,000-byte kilobytes, which is stricter than the 1,024-byte kilobytes Windows shows. A file of at most 100,000 bytes shows as 97.7 KB or less there.",
    },
    {
      q: "What does Target not reached mean?",
      a: "Even at quality 10, the image stayed over the limit after the tool had scaled it down 10 times or to a shorter side of 32 pixels. The page shows the smallest size it reached and saves no file for that image. Try a higher limit.",
    },
    {
      q: "Can I set the limit in MB?",
      a: "Yes. Choose MB in the Unit menu. Decimals work, so 1.5 MB means 1,500,000 bytes.",
    },
  ],
} satisfies Article;
