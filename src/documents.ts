import type { CollectionEntry } from "astro:content";

/** One legal document: a license or a policy, as its collection hands it over. */
export type Document =
  CollectionEntry<"licenses"> | CollectionEntry<"policies">;

/**
 * The slug of one legal document, taken from its entry's id.
 *
 * The id is `<slug>/<locale>`, so everything before the last segment is the
 * slug and everything after it is the locale.
 *
 * @param document - The document's entry.
 * @returns The slug, which is the last segment of its URL but one.
 */
export function documentSlug(document: Document): string {
  return document.id.slice(0, document.id.lastIndexOf("/"));
}

/**
 * The date line a document's page and catalog row print: the version and the
 * effective date, or the effective date alone for a document that never
 * carried a version.
 *
 * One function rather than three literals, because the surfaces must not
 * disagree about the shape a reader sees.
 *
 * @param document - The version, when there is one, and the effective date.
 * @returns `v1.0 · 2026-11-22`, or `2026-11-22` without a version.
 */
export function documentStamp(document: {
  version?: string;
  effectiveDate: string;
}): string {
  return document.version === undefined
    ? document.effectiveDate
    : `v${document.version} · ${document.effectiveDate}`;
}
