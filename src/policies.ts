import { getCollection, type CollectionEntry } from "astro:content";
import { getRelativeLocaleUrl } from "astro:i18n";
import { documentSlug } from "./documents";
import { defaultLocale, localeIdentities, type Locale } from "./i18n/locales";

/** One policy document, as the collection hands it over. */
export type Policy = CollectionEntry<"policies">;

/**
 * The comments terms of use's slug.
 *
 * The comments gate and the header link to the comments terms by this value,
 * so the name is written once here rather than repeated at each link.
 */
export const SHAR_COMMENT_TERMS = "shar-comment-terms";

/**
 * A locale's policy documents, ordered by slug.
 *
 * The filter reads the id rather than the data, because the id is what the
 * loader derived from the path: a document's language is the file it lives in,
 * not a field an author can get wrong.
 *
 * @param locale - The locale whose documents to read.
 * @returns That locale's documents, by slug.
 */
export async function policyEntries(locale: Locale): Promise<Policy[]> {
  const entries = await getCollection("policies", ({ id }) =>
    id.endsWith(`/${locale}`),
  );
  return [...entries].sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * One policy document in one locale.
 *
 * @param locale - The locale to read it in.
 * @param slug - The document's slug, which is its folder's name.
 * @returns The entry, or `undefined` when that locale has no file.
 */
export async function policyEntry(
  locale: Locale,
  slug: string,
): Promise<Policy | undefined> {
  const entries = await getCollection(
    "policies",
    ({ id }) => id === `${slug}/${locale}`,
  );
  return entries[0];
}

/**
 * The slugs every locale's policy route is generated for.
 *
 * The default locale's set is the site's set; a locale holds a document
 * exactly when its file exists there. This is the same rule the license and
 * article routes use for their `getStaticPaths`.
 *
 * @returns The slugs, in order.
 */
export async function policySlugs(): Promise<string[]> {
  const entries = await policyEntries(defaultLocale);
  return entries.map(documentSlug);
}

/**
 * The locales that hold one policy document.
 *
 * @param slug - The document's slug.
 * @returns The locales, in the site's locale order.
 */
export async function policyLocales(slug: string): Promise<Locale[]> {
  const entries = await getCollection(
    "policies",
    ({ id }) => id.slice(0, id.lastIndexOf("/")) === slug,
  );
  const held = new Set(
    entries.map((entry) => entry.id.slice(entry.id.lastIndexOf("/") + 1)),
  );
  return localeIdentities.filter((locale) => held.has(locale));
}

/**
 * The URL of a policy document in one locale.
 *
 * @param locale - The locale the reader is in.
 * @param slug - The document's slug.
 * @returns The locale-prefixed URL, with the trailing slash the site uses.
 */
export function policyUrl(locale: Locale, slug: string): string {
  return getRelativeLocaleUrl(locale, `policies/${slug}/`);
}

/** One policy, as the inventory lists it. */
export interface PolicyRow {
  /** The document's slug, which is its URL's last segment. */
  slug: string;
  /** The day the text took effect. */
  lastmod: string;
}

/**
 * A locale's policies, as the inventory lists them.
 *
 * @param locale - The locale whose policies to list.
 * @returns One row per policy, by slug.
 */
export async function policyRows(locale: Locale): Promise<PolicyRow[]> {
  return (await policyEntries(locale)).map((entry) => ({
    slug: documentSlug(entry),
    lastmod: entry.data.effectiveDate,
  }));
}
