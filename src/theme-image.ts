import type { ImageMetadata } from "astro";

/**
 * The props that describe an image, as opposed to the box that draws it.
 *
 * `ThemeImage` draws one of these, and `ArticleFigure` draws one inside a
 * figure, where the image's props travel as one object so the figure does not
 * grow a proxy prop per `Picture` knob. The type lives here rather than beside
 * the component because an `.astro` file exports nothing importable.
 */
export interface ThemeImageProps {
  /** The light half, which is the only half a lone image needs. */
  light?: ImageMetadata;
  /** The dark twin, when the artwork has one. */
  dark?: ImageMetadata;
  /**
   * What the picture shows.
   *
   * Empty for artwork the site repeats on a page whose heading already names it,
   * where a description would announce the same thing twice. A figure requires
   * it, because a description there is content.
   */
  alt?: string;
  /** The image's own box: its crop and its width caps, not a frame around it. */
  class?: string;
  /** How wide that box is at each breakpoint, so the browser picks a variant. */
  sizes?: string;
  /**
   * Whether the browser may defer the fetch until the image nears the viewport.
   *
   * The lightbox passes `lazy` so a closed dialog fetches nothing; the figure's
   * own image leaves it to the page.
   */
  loading?: "eager" | "lazy";
  /**
   * The ladder of widths to render, as `Picture`'s own `widths`.
   *
   * The consumer owns it, because the box is the consumer's: a cover box passes
   * the ladder it is drawn at, while an image drawn at its own size passes
   * nothing and is rendered once.
   */
  widths?: number[];
  /**
   * The width the image is drawn at, as `Picture`'s own `width`.
   *
   * It becomes the `width` attribute on the `<img>` - the box the browser
   * reserves - and the width the build renders a variant at, clamped to the
   * file's own width, so a drawing larger than its file is a scaled bitmap
   * rather than a sharper one. A larger drawing is a larger export.
   */
  width?: number;
  /** The height that belongs with `width`; alone it resizes by height instead. */
  height?: number;
  /** Whether this picture is the page's largest paint, which is fetched first. */
  priority?: boolean;
}

/**
 * A ladder of widths from the width an image is drawn at to its file's own
 * width, as `ThemeImageProps.widths` takes them.
 *
 * The rungs between the two ends are evenly spaced in whole pixels: `(8, 16,
 * 3)` is `[8, 10, 12, 14, 16]`, and an 850 px drawing of a 2140 px file is
 * `[850, 1173, 1495, 1818, 2140]`. When the span does not divide evenly, each
 * rung is rounded, so the steps alternate between the two nearest integers.
 *
 * @param from - The width the image is drawn at, in CSS pixels.
 * @param to - The file's own width: the build drops any rung wider than the
 *   source and keeps the maximum.
 * @param steps - How many rungs sit strictly between the two ends; the result
 *   holds `steps + 2` widths.
 * @returns The widths, ascending, with `from` first and `to` last.
 * @throws Error when a width is not a whole positive pixel, when `to` does not
 *   exceed `from`, when `steps` is not a non-negative integer, or when the
 *   span holds fewer pixels than the ladder has rungs to fill.
 */
export function widthLadder(from: number, to: number, steps: number): number[] {
  if (!Number.isInteger(from) || from <= 0 || !Number.isInteger(to)) {
    throw new Error(
      `A width ladder needs whole CSS pixels: got ${from} and ${to}.`,
    );
  }
  if (to <= from) {
    throw new Error(`A width ladder climbs: ${to} does not exceed ${from}.`);
  }
  if (!Number.isInteger(steps) || steps < 0) {
    throw new Error(
      `The rung count must be a non-negative integer: got ${steps}.`,
    );
  }
  if (to - from < steps + 1) {
    throw new Error(
      `A ladder of ${steps + 2} rungs does not fit between ${from} and ${to}: ${to - from + 1} whole widths are available.`,
    );
  }

  return Array.from({ length: steps + 2 }, (_, index) =>
    Math.round(from + ((to - from) * index) / (steps + 1)),
  );
}
