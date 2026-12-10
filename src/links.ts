// How a rendered link is classified. The renderer marks the links that leave
// the sub-site, and the mark depends on what the click does: a page inside
// `/articles` is another article, a page on the same site outside it is the
// hub or the gallery, another site opens in a new tab, and `mailto:` opens a
// mail client. `BASE` and `SITE` come from `site.config.mjs`, the one place the
// absolute address is written.

import { BASE, SITE } from "../site.config.mjs";
import { ICONS } from "./icons";

/** What a link's `href` says about where the click goes. */
export type LinkKind = "internal" | "static" | "external" | "email" | "other";

/** The host the sub-site is served from. */
const SITE_HOST = new URL(SITE).host;

/** A `mailto:` URL, in either case. */
const MAILTO = /^mailto:/i;

/** A URL scheme at the start of a value: `https:`, `tel:`, `data:`. */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/** An HTTP(S) scheme, the only one whose host this classifier reads. */
const HTTP = /^https?:/i;

/**
 * Whether a path belongs to the sub-site.
 *
 * `/articles` itself is the sub-site's door, and `/articles-notes` shares the
 * prefix without being inside it, so the base has to match as a whole
 * segment.
 *
 * @param path - The absolute path of a URL, beginning with `/`.
 * @returns Whether the path is `BASE` or lies below it.
 */
function isUnderBase(path: string): boolean {
  return path === BASE || path.startsWith(`${BASE}/`);
}

/**
 * Classifies a parsed absolute URL.
 *
 * @param url - The URL to classify.
 * @returns `external` for another host, else `internal` or `static`.
 */
function kindForUrl(url: URL): LinkKind {
  if (url.host !== SITE_HOST) {
    return "external";
  }
  return isUnderBase(url.pathname) ? "internal" : "static";
}

/**
 * Parses an absolute URL and classifies it, treating a malformed value as no
 * destination this step can name.
 *
 * A visitor that throws drops the article's body and still lets the build
 * exit 0, so the parse has to be total: an unparsable value is `other`, and
 * the link is left as the author wrote it.
 *
 * @param value - The absolute URL string.
 * @returns The kind, or `other` when the URL does not parse.
 */
function kindForUrlString(value: string): LinkKind {
  try {
    return kindForUrl(new URL(value));
  } catch {
    return "other";
  }
}

/**
 * Classifies a link's `href`.
 *
 * The order is the classification: a trimmed value recognizes an anchor
 * before any scheme is read, `mailto:` is tested before the generic scheme,
 * and a root-relative path is compared with the base without a URL parse.
 *
 * @param href - The value of the link's `href` attribute.
 * @returns The kind of destination the link names.
 */
export function linkKind(href: string): LinkKind {
  const value = href.trim();
  if (value === "" || value.startsWith("#")) {
    return "internal";
  }
  if (MAILTO.test(value)) {
    return "email";
  }
  if (value.startsWith("//")) {
    return kindForUrlString(`https:${value}`);
  }
  if (SCHEME.test(value)) {
    return HTTP.test(value) ? kindForUrlString(value) : "other";
  }
  if (value.startsWith("/")) {
    return isUnderBase(value) ? "internal" : "static";
  }
  return "internal";
}

/** The class the outward-link and email glyphs wear. */
export const LINK_INDICATOR = "link-indicator";

/** The glyph each kind wears beside the text it follows. */
export const LINK_GLYPHS: Partial<Record<LinkKind, string>> = {
  static: ICONS.arrowOutward,
  external: ICONS.arrowOutward,
  email: ICONS.mail,
};
