import { widthLadder, type ThemeImageProps } from "../../../theme-image";
import screenshot01 from "./assets/screenshot-01.png";

const drawnWidth = 850;

export const imageScreenshot01 = {
  light: screenshot01,
  width: drawnWidth,
  widths: widthLadder(drawnWidth, screenshot01.width, 3),
  sizes: `${drawnWidth}px`,
  class: "img-fluid",
} satisfies ThemeImageProps;
