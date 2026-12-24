// Real facts about who runs and writes the site. Empty fields are not rendered anywhere:
// never fill in a name, credential or profile link that is not true.
export const siteProfile = {
  /** Organization JSON-LD on each language home page. */
  organization: {
    /** Empty: the English brand "XiaoMo Toolbox" is the name and the other localized brands go in
     * alternateName, the same on every home page. A real name here goes first. */
    name: "",
    /** Official profiles of the site itself, e.g. a GitHub organization URL. */
    sameAs: [] as string[],
  },
  /** Byline on long-form pages and the bio on /{lang}/about. */
  author: {
    name: "",
    /** Public page about the author. Defaults to /{lang}/about when name is set. */
    url: "",
    /** Per language, e.g. { en: "...", zh: "..." }. Shown on the about page of that language. */
    bio: {} as Partial<Record<string, string>>,
  },
};
