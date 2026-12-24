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
  en: {},
};
