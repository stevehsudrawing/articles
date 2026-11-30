import { describe, expect, it } from "vitest";
import { isColorCode } from "../src/colors";

/** The models a color may be written in, and the shapes an article uses. */
const ACCEPTED = [
  // The eleven strings the articles already carry.
  "#1780a0",
  "#fff",
  "#47c4ee",
  "#222",
  "#318700",
  "#49bf00",
  // Every notation the grammar can report.
  "#fff8",
  "#12345678",
  "rgb(49, 135, 0)",
  "rgb(49 135 0 / 50%)",
  "hsl(98, 100%, 27%)",
  "hwb(98 0% 27%)",
  "lab(60 40 50)",
  "lch(60 50 138)",
  "oklab(0.6 0.1 0.1)",
  "oklch(0.5491 0.172 138.68)",
  "color(srgb 0.19 0.53 0)",
  "color(display-p3 0.2 0.5 0)",
  "color(a98-rgb 0.4 0.5 0.4)",
  "color(prophoto-rgb 0.4 0.5 0.4)",
  "color(rec2020 0.4 0.5 0.4)",
  "color(xyz-d50 0.2 0.3 0.4)",
  "color(xyz-d65 0.2 0.3 0.4)",
  "color(srgb-linear 0.2 0.3 0.4)",
  "color(display-p3-linear 0.2 0.3 0.4)",
  // Values that are legal and paint, even though a browser clamps them.
  "rgb(300 0 0)",
  "rgb(calc(100 + 55) 0 0)",
];

/** Text that is not one color, or not a color this site draws a square for. */
const REFUSED = [
  "",
  "318700",
  "#12345",
  "#1234567",
  "rgb(49 135)",
  "#fff #000",
  " #318700",
  "#318700 ",
  "red",
  "olive",
  "transparent",
  "currentColor",
  "color-mix(in oklch, red, blue)",
  "rgb(from red r g b)",
  "rgb(0 0 0 / var(--a))",
  "npm run build",
  "`#318700`",
];

describe("isColorCode", () => {
  it.each(ACCEPTED)("accepts %s", (text) => {
    expect(isColorCode(text)).toBe(true);
  });

  it.each(REFUSED)("refuses %s", (text) => {
    expect(isColorCode(text)).toBe(false);
  });
});
