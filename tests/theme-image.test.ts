import { describe, expect, it } from "vitest";

import { widthLadder } from "../src/theme-image";

describe("widthLadder", () => {
  it("spreads the rungs evenly between the two ends", () => {
    expect(widthLadder(8, 16, 3)).toEqual([8, 10, 12, 14, 16]);
  });

  it("reproduces the article's ladder from the drawn width to the file", () => {
    expect(widthLadder(850, 2140, 3)).toEqual([850, 1173, 1495, 1818, 2140]);
  });

  it("returns the two ends when no rung sits between them", () => {
    expect(widthLadder(8, 16, 0)).toEqual([8, 16]);
  });

  it("rounds every rung to the nearest whole pixel", () => {
    expect(widthLadder(100, 214, 4)).toEqual([100, 123, 146, 168, 191, 214]);
  });

  it("refuses a ladder the span cannot hold", () => {
    expect(() => widthLadder(8, 10, 2)).toThrow("does not fit");
  });

  it("refuses a descending or flat range", () => {
    expect(() => widthLadder(16, 8, 3)).toThrow("does not exceed");
    expect(() => widthLadder(8, 8, 3)).toThrow("does not exceed");
  });

  it("refuses a rung count that is not a non-negative integer", () => {
    expect(() => widthLadder(8, 16, -1)).toThrow("non-negative integer");
    expect(() => widthLadder(8, 16, 1.5)).toThrow("non-negative integer");
  });

  it("refuses a width that is not a whole positive pixel", () => {
    expect(() => widthLadder(8.5, 16, 3)).toThrow("whole CSS pixels");
  });
});
