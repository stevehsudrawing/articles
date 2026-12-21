import { widthLadder, type ThemeImageProps } from "../../../theme-image";
import sampleLightSrc from "./assets/sample-light.png";
import sampleDarkSrc from "./assets/sample-dark.png";
import layout1Src from "./assets/layout-1.png";
import layout2Src from "./assets/layout-2.png";
import layout3Src from "./assets/layout-3.png";
import layout4Src from "./assets/layout-4.png";

function widthsAndSizes(
  image: ImageMetadata,
  drawnWidth: number,
  steps: number,
): ThemeImageProps {
  return {
    width: drawnWidth,
    widths: widthLadder(drawnWidth, image.width, steps),
    sizes: `${drawnWidth}px`,
  } satisfies ThemeImageProps;
}

export const imageSample = {
  light: sampleLightSrc,
  dark: sampleDarkSrc,
  ...widthsAndSizes(sampleLightSrc, 192, 3),
} as const satisfies ThemeImageProps;

export const imageLayout1 = {
  light: layout1Src,
  ...widthsAndSizes(layout1Src, 850, 3),
} as const satisfies ThemeImageProps;

export const imageLayout2 = {
  light: layout2Src,
  ...widthsAndSizes(layout1Src, 850, 3),
} as const satisfies ThemeImageProps;

export const imageLayout3 = {
  light: layout3Src,
  ...widthsAndSizes(layout1Src, 850, 3),
} as const satisfies ThemeImageProps;

export const imageLayout4 = {
  light: layout4Src,
  ...widthsAndSizes(layout1Src, 850, 3),
} as const satisfies ThemeImageProps;
