/**
 * The facts this article shares across its locales: which PNG pair is a
 * sticker, how wide it is drawn, which widths the build emits for it, and how
 * its figures start out placed in the prose.
 *
 * Each locale file imports this module and adds only its own text, so the
 * translations differ by prose alone. The images are imported rather than named
 * by a public path, so the build reads their dimensions and emits them at the
 * widths below instead of at the file's own.
 */
import type {
  FigureCredit,
  FigureLicense,
  FigurePlacement,
} from "../../../figure";
import type { ThemeImageProps } from "../../../theme-image";
import observingDarkSrc from "./assets/sticker-observing-dark.png";
import observingLightSrc from "./assets/sticker-observing.png";
import thumbDarkSrc from "./assets/sticker-thumb-dark.png";
import thumbLightSrc from "./assets/sticker-thumb.png";

/** The width both stickers are drawn at, in CSS pixels. A figure wider than
 * this takes lines away from the prose it is floated beside. */
const drawnWidth = 180;

const widthsAndSizes = {
  width: drawnWidth,

  // The candidate widths the build emits: the drawn width, half again for a
  // 1.5x screen, and double for a 2x one. The artwork is 360 px, so the top
  // rung is its own width; a rung above a file's width is clamped away rather
  // than upscaled, which is why the rungs follow the drawn width and not the
  // artwork.
  widths: [drawnWidth, drawnWidth * 1.5, drawnWidth * 2],

  // The width the image is rendered at - which is what `sizes` has to state.
  // It is not a list of candidates: a value larger than the rendered width
  // makes the browser choose the largest rung and never the others.
  sizes: `${drawnWidth}px`,
} as const satisfies ThemeImageProps;

/** The thumb sticker: its two theme halves, drawn width and emitted widths. */
export const imageThumb = {
  light: thumbLightSrc,
  dark: thumbDarkSrc,
  ...widthsAndSizes,
} as const satisfies ThemeImageProps;

/** The observing sticker: its two theme halves, drawn width and emitted
 * widths. */
export const imageObserving = {
  light: observingLightSrc,
  dark: observingDarkSrc,
  ...widthsAndSizes,
} as const satisfies ThemeImageProps;

/** The placement every figure of this article starts from. */
export const figurePlacement = {
  align: "right",
  float: true,
} as const satisfies FigurePlacement;

export const figureInfo = {
  credit: { author: "Steve Hsu (什五)" } satisfies FigureCredit,
  license: { document: "restricted-artworks" } satisfies FigureLicense,
} as const;
