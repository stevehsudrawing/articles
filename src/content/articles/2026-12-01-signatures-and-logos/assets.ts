/**
 * The facts this article shares across its locales: which PNG pair is a
 * image, how wide it is drawn, which widths the build emits for it, and how
 * its figures start out placed in the prose.
 */
import type {
  FigureCredit,
  FigureLicense,
  FigurePlacement,
} from "../../../figure";
import type { ThemeImageProps } from "../../../theme-image";

import handwriteDarkSrc from "./assets/handwrite-dark.png";
import handwriteLightSrc from "./assets/handwrite-light.png";
import markDarkSrc from "./assets/mark-dark.png";
import markLightSrc from "./assets/mark-light.png";
import pixelizedDarkSrc from "./assets/pixelized-dark.png";
import pixelizedLightSrc from "./assets/pixelized-light.png";
import sharDarkSrc from "./assets/shar-dark.png";
import sharLightSrc from "./assets/shar-light.png";

/** The width images are drawn at, in CSS pixels. */
const drawnWidth = 128;

/** Size setting of images. */
const size = {
  width: drawnWidth,
  // The candidate widths the build emits: 5 steps from `drawnWidth` to its
  // original size (512 px).
  widths: [
    drawnWidth,
    drawnWidth * 1.5,
    drawnWidth * 2,
    drawnWidth * 3,
    drawnWidth * 4,
  ],
  // The width the image is rendered at - which is what `sizes` has to state.
  sizes: `${drawnWidth}px`,
} satisfies ThemeImageProps;

/** The placement every figure of this article starts from. */
export const figurePlacement = {
  align: "right",
  float: true,
} as const satisfies FigurePlacement;

/** The handwrite signature image. */
export const imageHandwrite = {
  ...size,
  light: handwriteLightSrc,
  dark: handwriteDarkSrc,
} as const satisfies ThemeImageProps;

/** The pixelized signature image. */
export const imagePixelized = {
  ...size,
  light: pixelizedLightSrc,
  dark: pixelizedDarkSrc,
} as const satisfies ThemeImageProps;

/** The pixel mark image. */
export const imageMark = {
  ...size,
  light: markLightSrc,
  dark: markDarkSrc,
} as const satisfies ThemeImageProps;

/** The logo of Steve Hsu (什五)'s Articles. */
export const imageShar = {
  ...size,
  light: sharLightSrc,
  dark: sharDarkSrc,
} as const satisfies ThemeImageProps;

export const figureInfo = {
  credit: { author: "Steve Hsu (什五)" } satisfies FigureCredit,
  license: { document: "restricted-artworks" } satisfies FigureLicense,
} as const;
