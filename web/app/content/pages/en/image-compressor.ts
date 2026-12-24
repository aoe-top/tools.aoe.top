import type { Article } from "../../types.ts";

// Sizes below were measured on 2026-12-24 in Chromium 160 with this tool. Sources for every
// feature claim: /tmp/tools-aoe-seo/notes/media/claims.md.
export default {
  title: "Compress Images Without Uploading Them",
  metaDescription:
    "Make JPG, PNG and WebP files smaller on your device. Set a quality, or a size limit such as 100 KB, and download a batch as one ZIP.",
  h1: "Compress Images in Your Browser",
  intro:
    "This compressor encodes your images again inside the browser tab, so the files never leave your device. Trade quality for size with a slider, or give it a size limit and let it find the quality for you. It is free, with no account and no watermark.",
  steps: [
    "Drop one or more JPG, PNG or WebP images on the page, or click Choose images.",
    "Pick the output format. WebP is selected when the page opens; JPEG works almost everywhere; PNG is lossless.",
    "Under Compress by, keep Quality and move the slider (82 by default), or choose Target size and enter a limit.",
    "Click Compress. The preview shows the new size and the change in percent.",
    "Download each file, or click Download all (ZIP) once there are two or more results.",
  ],
  useCases: [
    "A job, school or visa portal that rejects photos over a set size.",
    "Product photos for an online store, where smaller files load faster.",
    "Screenshots for an email or chat app that limits attachment size.",
    "A folder of JPG photos to share without sending the full-size originals.",
  ],
  examples: [
    "A 1280 × 1280 JPEG photo of 460,545 bytes, saved as WebP at quality 82: 313,364 bytes, 32% smaller.",
    "The same photo as JPEG at quality 60: 230,747 bytes, about half the original.",
    "A 1920 × 1080 PNG screenshot of 2,618,008 bytes, saved as WebP at quality 82: 231,774 bytes, 91% smaller.",
    "The same photo with a 100 KB target: a 99,152-byte WebP at quality 27, still 1280 × 1280.",
  ],
  sections: [
    {
      heading: "How quality changes file size",
      id: "quality",
      body: [
        "Quality is a number from 0 to 100 that tells the JPEG or WebP encoder how much detail it may drop. Lower numbers give smaller files, with blur and blocky patches showing first around text and sharp edges.",
        "Size does not fall in a straight line. On our test photo, going from quality 90 to 75 cut the WebP file in half, while going from 75 to 60 saved only another 19%.",
        "Encoding a file that is already compressed can make it bigger. Our test JPEG grew from 460,545 to 493,299 bytes when saved again as JPEG at quality 90, so check the percentage under the result before you download.",
      ],
      table: {
        head: ["Quality", "JPEG (bytes)", "WebP (bytes)"],
        rows: [
          ["60", "230,747", "185,214"],
          ["75", "353,172", "229,286"],
          ["82", "421,040", "313,364"],
          ["90", "493,299", "463,832"],
        ],
      },
      links: [
        { href: "/en/tools/image-compressor/target-size", text: "Let the tool pick the quality for a size limit" },
      ],
    },
    {
      heading: "Compress to a size limit",
      id: "target-size",
      body: [
        "Choose Target size to enter a limit in KB or MB, or tap 50 KB, 100 KB, 200 KB, 500 KB or 1 MB. Here 1 KB means 1,000 bytes.",
        "The tool looks for the highest quality that stays under the limit and scales the image down only when even quality 10 is too big. If an image still cannot fit, it says Target not reached and saves no file for it.",
      ],
      links: [
        { href: "/en/tools/image-compressor/target-size#how-it-works", text: "How the size search works" },
      ],
    },
    {
      heading: "Compressing PNG files",
      id: "png",
      body: [
        "PNG is lossless, so there is no quality setting: the output keeps every pixel and any transparency. The browser's PNG encoder does not try hard to squeeze files, so a PNG saved again as PNG is often no smaller. Our 1920 × 1080 screenshot grew from 2,618,008 to 3,190,099 bytes.",
        "To make a PNG much smaller, save it as WebP, which keeps transparency, or as JPEG if nothing in it is transparent. Lossy PNG compression that reduces the color palette is not available here.",
      ],
      links: [
        { href: "/en/tools/image-converter#to-webp", text: "Convert PNG to WebP" },
        { href: "/en/tools/image-converter#formats", text: "Compare JPEG, PNG and WebP" },
      ],
    },
    {
      heading: "Compress and keep JPEG",
      id: "jpeg",
      body: [
        "Pick JPEG as the format to get a .jpg file back. WebP is the default here and many upload forms accept only JPG, so check the format before you compress.",
        "JPEG has no transparency. Transparent areas are filled with white, and the settings panel says so when JPEG is selected.",
        "For a JPG that is already compressed, start between quality 75 and 82. On our test photo, quality 82 saved 9% and quality 75 saved 23%, while quality 90 made the file 7% larger.",
      ],
      links: [{ href: "/en/tools/image-converter/png-to-jpg", text: "Convert PNG or WebP to JPG" }],
    },
  ],
  limits: [
    "Input: static JPG, PNG and WebP. GIF, HEIC, AVIF, BMP, TIFF and SVG are refused, and so are animated WebP and animated PNG files.",
    "Output is the JPEG, PNG or WebP format you pick. The compressor has no Same as original option.",
    "Up to 16,384 pixels on a side and 40 million pixels per image. Very large files can still fail on devices with little memory.",
    "Every output is a new file without the original's metadata, such as EXIF camera data and GPS location.",
    "If your browser cannot encode WebP itself, the page loads a WebP encoder from this site and runs it on your device, which takes longer.",
  ],
  faq: [
    {
      q: "What quality should I use?",
      a: "Start at the default, 82, and compare the preview with the original. Go lower for photos that only need to look good on screen, and higher for images with small text or thin lines.",
    },
    {
      q: "Why is my compressed file bigger than the original?",
      a: "The original was probably already compressed, or it is a PNG saved again as PNG. Lower the quality, switch to WebP, or use Target size, which keeps an image that is already under the limit no larger than the original.",
    },
    {
      q: "Does compressing remove EXIF and location data?",
      a: "Yes. Each image is drawn again and encoded as a new file, which leaves out EXIF, GPS location and other metadata. Keep your original if you need that information.",
    },
    {
      q: "How many images can I compress at once?",
      a: "There is no set limit. Files are compressed one at a time and the results stay in the tab until you leave, so a very large batch depends on your device's memory.",
    },
    {
      q: "Can I compress GIF or HEIC files?",
      a: "No. Only static JPG, PNG and WebP files are accepted. Convert HEIC photos to JPG on your phone or computer first.",
    },
  ],
} satisfies Article;
