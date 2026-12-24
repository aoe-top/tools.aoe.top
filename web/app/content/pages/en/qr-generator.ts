import type { Article } from "../../types.ts";

// Sizes below were measured on 2026-12-24 in Chromium 160 with this tool. Sources for every
// feature claim: /tmp/tools-aoe-seo/notes/media/claims.md.
export default {
  title: "QR Code Generator: No Sign-Up, No Expiry",
  metaDescription:
    "Turn a link or any text into a static QR code PNG from 64 to 2048 pixels, in your own colors. Free, with no sign-up, no watermark and no expiry date.",
  h1: "Create a QR Code",
  intro:
    "Type a link or any text and download a QR code as a PNG. The text is stored in the pattern itself, with no short link or tracking server in between, so the code keeps working as long as the thing it points to does. The code is made in your browser. The PNG sizes below were measured in Chromium 160 on 2026-12-24; other browsers' encoders give different sizes.",
  steps: [
    "Type or paste a URL, or any other text, into Text or URL.",
    "Set the size in pixels, from 64 to 2048. It starts at 320.",
    "Pick the foreground and background colors. Dark on light scans best.",
    "Choose an error correction level: L, M, Q or H. M is the default.",
    "Click Generate, check the preview, then click Download to save qrcode.png.",
  ],
  useCases: [
    "A link to a menu, booking page or survey on a printed flyer or poster.",
    "A serial number or short code on a shipping or stock label.",
    "A link on a presentation slide, so people can open it on their phones.",
    "An address or a short note as plain text on an event badge.",
  ],
  examples: [
    "https://tools.aoe.top/en at 320 pixels, level M: a 4,561-byte PNG.",
    "The same link at 1024 pixels, level H: a 26,665-byte PNG, large enough to scale down for print.",
  ],
  sections: [
    {
      heading: "Static codes don't expire",
      id: "no-expiry",
      body: [
        "Many free generators make dynamic codes: the pattern holds a short link on their server, which then redirects to your page. When the free plan ends, the redirect can stop and the printed code stops working.",
        "This generator makes static codes only. Your text is encoded straight into the image, so nothing on this site can expire, and scans are not counted. If you move or delete the page a code points to, print a new code.",
      ],
    },
    {
      heading: "Error correction levels",
      id: "error-correction",
      body: [
        "Error correction adds spare data, so a code can still scan when part of it is dirty, scratched or covered. Higher levels add more modules, which makes the pattern denser at the same size. M suits most links.",
      ],
      table: {
        head: ["Level", "Can lose about", "Use it for"],
        rows: [
          ["L", "7%", "Screens and clean prints"],
          ["M", "15%", "Most uses (default)"],
          ["Q", "25%", "Labels that may scuff"],
          ["H", "30%", "Rough or outdoor surfaces"],
        ],
      },
    },
    {
      heading: "Size and printing",
      id: "print",
      body: [
        "The size is the width of the PNG in pixels, including a quiet border of 4 modules on every side. For print, generate at 1024 or 2048 pixels and scale the image down in your layout rather than up.",
        "If the size leaves less than one pixel per module, the tool shows an error. A code close to that limit can still be hard to scan, so give it more pixels or shorten the text.",
      ],
    },
  ],
  limits: [
    "Output is a PNG only. There is no SVG or PDF export.",
    "No logo in the middle, no frame and no “Scan me” label.",
    "No dynamic codes, no scan statistics and no way to change where a printed code points.",
    "No special forms for Wi-Fi, contacts or events. The code holds exactly the text you type.",
    "Foreground and background must be different colors, and the size must be 64 to 2048 pixels.",
    "Very long text may not fit in a QR code at all, and the tool shows an error. Higher error correction leaves less room.",
  ],
  faq: [
    {
      q: "Will my QR code expire?",
      a: "No. It is a static code: the text is part of the image, and this site plays no part when someone scans it. It only stops working if the link inside it stops working.",
    },
    {
      q: "Is there a watermark or a sign-up?",
      a: "No. The PNG holds only the code and its border in the colors you chose, and there is no account to create.",
    },
    {
      q: "Can I see how many people scanned my code?",
      a: "No. Scans go straight to the link in the code without passing through this site, so there is nothing to count. If your analytics tool supports tracking parameters, add them to your link before you generate the code.",
    },
  ],
} satisfies Article;
