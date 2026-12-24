// Optional copy overrides for the home and category pages, per language. A missing or empty
// field keeps the current text. Titles exclude the brand; the site appends " · {brand}".
export type CategoryCopy = {
  /** <title> of /{lang}/category/{cat}. The visible H1 stays the category name. */
  readonly title?: string;
  readonly description?: string;
  /** Paragraph under the category heading. */
  readonly intro?: string;
};
export type PageCopy = {
  readonly homeTitle?: string;
  readonly homeDescription?: string;
  /** Text of the visually hidden home H1. */
  readonly homeH1?: string;
  /** Paragraph after the tool directory on the home page. */
  readonly homeIntro?: string;
  /** Keyed by registry category: crypto, network, developer, text, office, image, calculate. */
  readonly categories?: Readonly<Record<string, CategoryCopy>>;
};
export const pageCopy: Readonly<Record<string, PageCopy>> = {
  en: {
    homeTitle: "Free Online Tools That Keep Files Private",
    homeDescription:
      "Free tools for PDFs, images, text, JSON, and everyday math. Most run in your browser, so files stay on your device and there's no upload to wait for.",
    // The home H1 is visually hidden, so it only repeats what the header shows: the brand and
    // the "All tools" link. Positioning words belong in the title, description and intro.
    homeH1: "XiaoMo Toolbox · All tools",
    homeIntro:
      "XiaoMo Toolbox is a free set of 52 tools for documents, images, text, code, and everyday math. 50 of them run entirely in your browser: PDFs, photos, and spreadsheets are processed on your device and never uploaded, so there's no waiting for a transfer. Only IP Lookup and Whois Lookup send what you enter, an IP address or a domain name, to our server. There's no account to create, and your favorites and recent tools are saved only in this browser.",
    categories: {
      crypto: {
        title: "Password, Hash and Encryption Tools",
        description:
          "Generate strong passwords, encrypt text with AES-GCM, hash text or files with MD5 or SHA-256, create HMACs, and encode Base64 or URLs in your browser.",
        intro:
          "Generate a strong password, encrypt a note with a passphrase, or check a file's SHA-256 checksum. The passwords, keys, and text you enter stay in your browser and are never sent or saved.",
      },
      network: {
        title: "IP Lookup, Whois and Subnet Tools",
        description:
          "Look up an IP address's location and network, check a domain's RDAP or Whois record, calculate IPv4 subnets, and convert Punycode domain names.",
        intro:
          "IP Lookup and Whois Lookup send the IP address or domain you enter to our server, which checks a local DB-IP database or the registry's RDAP or Whois service. The subnet calculator and Punycode converter run in your browser.",
      },
      developer: {
        title: "Code Formatters, JSON and Regex Tools",
        description:
          "Format and validate JSON, beautify XML, HTML, CSS, JavaScript, and SQL, convert JSON to YAML, and test regular expressions. Your code stays in your browser.",
        intro:
          "Paste minified JSON or a long SQL query and get readable output, with JSON errors shown by line and column. Formatting runs in your browser, so API responses and logs are never sent to a server.",
      },
      text: {
        title: "Word Counter, Text Diff and Cleanup Tools",
        description:
          "Count words, compare two texts, remove duplicate lines, sort lines, change case, find and replace, and preview Markdown, all in your browser.",
        intro:
          "Check a word count, see what changed between two drafts, or remove duplicate lines and sort a list. Your text is processed in your browser and is never sent to a server.",
      },
      office: {
        title: "PDF and Spreadsheet Tools in Your Browser",
        description:
          "Merge, split, and reorder PDFs, turn PDF pages into images or images into a PDF, and convert Excel to CSV. Your files never leave your browser.",
        intro:
          "Merge, split, and reorder PDFs, save pages as PNG or JPG, or combine photos into one PDF. You can also convert XLSX to CSV and back. Everything runs in your browser, so documents are never uploaded.",
      },
      image: {
        title: "Free Image Tools: Compress, Convert, Resize",
        description:
          "Compress, convert, resize, crop, and watermark JPG, PNG, and WebP images, pick colors, and create or read QR codes. Images are processed in your browser.",
        intro:
          "Shrink a photo for an upload form, switch between JPG, PNG, and WebP, resize, crop, or add a watermark. Images stay on your device and are never uploaded.",
      },
      calculate: {
        title: "Free Online Calculators and Converters",
        description:
          "Percentages, days between dates, metric and imperial units, Unix timestamps, number bases, UUIDs, and color codes, all calculated in your browser.",
        intro:
          "Work out a percent change or a sale price, count the days between two dates, or convert between metric and US or imperial units. Calculations run in your browser, and nothing you type is sent to a server.",
      },
    },
  },
  // The category label and the calculator tool are both "Rechner"; this keeps their titles apart.
  de: { categories: { calculate: { title: "Rechner und Umrechner" } } },
};
