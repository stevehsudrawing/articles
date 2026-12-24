import type { IconName } from "./icons";

/**
 * One displayed value within a metadata item, such as an author's name, a
 * date, a license, or a tag.
 *
 * `label` is the visible text and, when linked, the link's accessible name.
 * The destination decides whether the link opens in a new tab and which
 * indicator it carries; the indicator remains outside the accessible name.
 * `title` adds a native hover hint without changing that label or destination.
 */
export interface MetaValue {
  /** The visible value, or the text a link opens. */
  label: string;
  /** Where the value links; omitted when the value is plain text. */
  href?: string;
  /**
   * Supplementary hover text, such as a license's full name or reuse terms.
   *
   * Rendered as the value's native tooltip; an empty string emits no
   * attribute. It supplements `label` rather than replacing it, and is not a
   * touch or keyboard affordance. Plain values with a title look like help
   * terms on screen; linked values keep their ordinary link appearance.
   */
  title?: string;
  /**
   * The link's semantic relationship tokens, such as `license`.
   *
   * An external destination gains `noopener` when the row renders the link.
   */
  rel?: string;
  /** The language of the value, when it differs from the page's language. */
  lang?: string;
}

/**
 * One icon-led group in a metadata row, such as an article's author, an
 * effective date, or its tags.
 *
 * `label` names the group for assistive technology and the hover tooltip; it is
 * not a visible value. The icon leads the values, which a row renders in order
 * with its own punctuation between adjacent entries.
 */
export interface MetaItem {
  /** The glyph shown before the values. */
  icon: IconName;
  /** The group's name, hidden visually but read aloud and shown as the tooltip. */
  label: string;
  /** The values shown in order; callers supply at least one. */
  values: MetaValue[];
}
