/**
 * The article's reading size.
 *
 * A reader chooses the prose's scale with the article tools bar's slider and
 * its step buttons, and the rules in `base.scss` multiply the body's size and
 * every heading level by the chosen one. Only `.article-body` reads it: the
 * hero, the contents, the bar and the site chrome keep their own sizes.
 *
 * The steps are one fact with one home. The markup renders the same list as
 * the slider's indexed choices and as data attributes for the page's inline
 * script - an inline script cannot import - and the layout renders the default
 * as the status region's first text, so nothing can disagree about what 100
 * percent is.
 */

/**
 * The sizes a reader can choose, ascending.
 *
 * The slider, the two step buttons and the percentage labels all read this
 * list, so the slider's index always selects one of these values exactly and
 * the labels cannot drift from the sizes.
 */
export const READING_SCALES = [0.9, 1, 1.1, 1.2, 1.3] as const;

/**
 * The scale a page starts on, which is the one Bootstrap's own sizes describe.
 */
export const DEFAULT_READING_SCALE = 1;

/**
 * A scale as the whole percentage a reader is told.
 *
 * The live region reads the caption and this number together, so the value has
 * to be a percentage rather than a multiplier: `1.1` is `110`, not `110%` of
 * anything the reader could see.
 *
 * @param scale - One of `READING_SCALES`.
 * @returns That scale in whole percent.
 */
export function readingScalePercent(scale: number): number {
  return Math.round(scale * 100);
}
