import { describe, expect, it } from "vitest";
import {
  FIGURE_CLASS,
  figureLicenseKind,
  figurePlacement,
  type FigureLicense,
  type FigurePlacement,
} from "../src/figure";

describe("figurePlacement", () => {
  it("defaults to an unfloated centered figure", () => {
    expect(figurePlacement({})).toEqual([
      FIGURE_CLASS,
      `${FIGURE_CLASS}--center`,
    ]);
  });

  it("places each unfloated side by its own modifier", () => {
    for (const align of ["left", "center", "right"] as const) {
      expect(figurePlacement({ align })).toEqual([
        FIGURE_CLASS,
        `${FIGURE_CLASS}--${align}`,
      ]);
    }
  });

  it("adds the float modifier after the side it floats to", () => {
    for (const align of ["left", "right"] as const) {
      expect(figurePlacement({ float: true, align })).toEqual([
        FIGURE_CLASS,
        `${FIGURE_CLASS}--${align}`,
        `${FIGURE_CLASS}--float`,
      ]);
    }
  });

  it("refuses to float and center, naming the two sides that work", () => {
    const placement: FigurePlacement = { float: true, align: "center" };

    expect(() => figurePlacement(placement)).toThrow(
      'cannot float and center at once: align defaults to "center", and text cannot wrap a centered float. Use align="left" or align="right"',
    );
  });

  it("refuses a float with no side: the default is the center", () => {
    expect(() => figurePlacement({ float: true })).toThrow(
      'align defaults to "center"',
    );
  });
});

describe("figureLicenseKind", () => {
  it("returns the one source the author wrote", () => {
    expect(figureLicenseKind({ id: "CC-BY-4.0" })).toBe("id");
    expect(figureLicenseKind({ document: "restricted-artworks" })).toBe(
      "document",
    );
    expect(figureLicenseKind({ label: "All rights reserved" })).toBe("label");
    expect(
      figureLicenseKind({
        label: "All rights reserved",
        url: "https://example.com/rights",
      }),
    ).toBe("label");
  });

  it("refuses a license with no source, naming the figure", () => {
    expect(() =>
      figureLicenseKind({} as FigureLicense, "The meme figure"),
    ).toThrow(
      "The meme figure needs exactly one license source: id, document or label; received none.",
    );
  });

  it("refuses two sources", () => {
    expect(() =>
      figureLicenseKind({
        id: "CC-BY-4.0",
        label: "All rights reserved",
      } as unknown as FigureLicense),
    ).toThrow("id and label");
  });
});
