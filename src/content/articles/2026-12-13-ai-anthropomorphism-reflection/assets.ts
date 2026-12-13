import { widthLadder, type ThemeImageProps } from "../../../theme-image";
import meme01 from "./assets/meme-01.jpg";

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

export const imageMeme01 = {
  light: meme01,
  ...widthsAndSizes(meme01, 300, 3),
} as const satisfies ThemeImageProps;
