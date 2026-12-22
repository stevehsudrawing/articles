import { BASE } from "../site.config.mjs";
import type { Locale } from "./i18n/locales";

/** The repository whose Discussions hold every article's thread. */
export const GISCUS_REPO = "stevehsudrawing/stevehsudrawing";

/** The repository's node id, which giscus asks for beside its name. */
export const GISCUS_REPO_ID = "R_kgDOSllRAw";

/** The category a new thread is filed under. */
export const GISCUS_CATEGORY = "Article Comments";

/** The category's node id. */
export const GISCUS_CATEGORY_ID = "DIC_kwDOSllRA84DNbDJ";

/**
 * The localStorage key of the reader's comments preference.
 *
 * camelCase like the Link-Hub's stored preferences. The stored values are the
 * strings `"true"` and `"false"`; anything else, or unreadable storage, counts
 * as off.
 */
export const COMMENTS_PREFERENCE_KEY = "sharComments";

/**
 * The document event that keeps the comments controls in step.
 *
 * Dispatched as a `CustomEvent` on `document` after the preference changes,
 * with `{ enabled }` in `detail`. Inline scripts read this name and the key from
 * an element's data attributes, because they cannot import this module.
 */
export const COMMENTS_PREFERENCE_EVENT = "shar:comments-change";

/**
 * The id of the article's comments heading.
 *
 * Shared by `ArticleComments.astro` and `TableOfContents.astro`, so the
 * heading's anchor and its table-of-contents entry cannot drift. The name
 * avoids the `comments` slug an authored `## Comments` heading would claim.
 */
export const COMMENTS_HEADING_ID = "article-comments";

/**
 * The site paths of the two giscus theme stylesheets.
 *
 * The compiled files are emitted to `dist/giscus/` and served under the site's
 * base. giscus resolves a custom theme URL against its own origin, so the
 * widget needs an absolute URL: `giscusThemeUrl()` adds the page origin.
 */
export const GISCUS_THEME_PATHS = {
  light: "giscus/light.css",
  dark: "giscus/dark.css",
} as const;

/**
 * The absolute stylesheet URL for one side of the site's theme.
 *
 * @param origin - The page's origin (`Astro.url.origin`), production or dev.
 * @param theme - The site theme the widget is showing.
 * @returns The theme stylesheet URL on that origin, under the site base.
 */
export function giscusThemeUrl(
  origin: string,
  theme: "light" | "dark",
): string {
  return `${origin}${BASE}/${GISCUS_THEME_PATHS[theme]}`;
}

/** giscus's language code for each site locale. */
const GISCUS_LANGUAGES: Record<Locale, string> = {
  "zh-hans": "zh-CN",
  "zh-hant": "zh-TW",
  en: "en",
};

/**
 * The term that keys one article's discussion in one locale.
 *
 * The article id is the content folder's date-slug, which the site already
 * treats as the article's identity, and the locale is the collection the page
 * came from; the pair names exactly one page without naming its deployed URL.
 * giscus stores the term on the discussion it creates, so changing the format
 * orphans every existing thread and is a migration, not a refactor.
 *
 * @param articleId - The article's id, its folder's name.
 * @param locale - The locale whose text the page shows.
 * @returns The discussion term, `<articleId>@<locale>`.
 */
export function discussionTerm(articleId: string, locale: Locale): string {
  return `${articleId}@${locale}`;
}

/**
 * The language code giscus documents for a site locale.
 *
 * The locale table's tags are BCP-47 (`zh-Hans`, `zh-Hant`), which giscus does
 * not accept; its own vocabulary is the narrower set below.
 *
 * @param locale - The page's locale.
 * @returns giscus's code for that language.
 */
export function giscusLang(locale: Locale): string {
  return GISCUS_LANGUAGES[locale];
}
