import type { IconName } from "./icons";

/**
 * One fact in a metadata row, such as an article's author or an effective
 * date.
 *
 * The icon and the visible value are the row's content; `label` names the fact
 * for assistive technology and the hover tooltip. A fact with a link keeps the
 * anchor around its value and an aria-hidden indicator, so the value remains
 * the link's accessible name; the destination decides whether the link opens
 * in a new tab and which indicator it carries.
 */
export interface MetaItem {
  /** The glyph shown before the value. */
  icon: IconName;
  /** The fact's name, hidden visually but read aloud and shown as the tooltip. */
  label: string;
  /** The fact's visible value. */
  value: string;
  /** Where the value links; omitted when the fact is plain text. */
  href?: string;
  /**
   * The link's semantic relationship tokens, such as `license`.
   *
   * An external destination gains `noopener` when the row renders the link.
   */
  rel?: string;
  /** The language of the value, when it differs from the page. */
  lang?: string;
}

/**
 * One tag link under a metadata row.
 *
 * Tags are links to the tag pages rather than facts with icons, so they carry
 * only the label a reader sees and its destination.
 */
export interface MetaTag {
  /** The tag's visible label. */
  label: string;
  /** The tag page the label links to. */
  href: string;
}

/**
 * What a page shows beneath its hero introduction: icon-led facts, then its
 * tags.
 *
 * Both lists are optional, and a hero that receives neither renders nothing
 * extra; the order is the object's shape rather than an option, so a caller
 * cannot accidentally put tags above the facts.
 */
export interface PageMeta {
  /** The facts shown in one wrapping row, in display order. */
  items?: MetaItem[];
  /** The tag links shown beneath the facts. */
  tags?: MetaTag[];
}
