import { describe, expect, it } from "vitest";
import {
  isThemeChoice,
  parseCommentsPreference,
  parseThemeChoice,
  resolveTheme,
} from "../src/scripts/preferences";

describe("parseThemeChoice", () => {
  it("keeps explicit light and dark choices", () => {
    expect(parseThemeChoice("light")).toBe("light");
    expect(parseThemeChoice("dark")).toBe("dark");
  });

  it("treats absent and unknown values as auto", () => {
    expect(parseThemeChoice(null)).toBe("auto");
    expect(parseThemeChoice("system")).toBe("auto");
  });
});

describe("isThemeChoice", () => {
  it("accepts only the stored vocabulary", () => {
    expect(isThemeChoice("auto")).toBe(true);
    expect(isThemeChoice("light")).toBe(true);
    expect(isThemeChoice("dark")).toBe(true);
    expect(isThemeChoice("system")).toBe(false);
    expect(isThemeChoice(undefined)).toBe(false);
  });
});

describe("resolveTheme", () => {
  it("resolves auto against the system preference", () => {
    expect(resolveTheme("auto", true)).toBe("dark");
    expect(resolveTheme("auto", false)).toBe("light");
  });

  it("keeps an explicit choice regardless of the system", () => {
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
});

describe("parseCommentsPreference", () => {
  it("enables only the stored true value", () => {
    expect(parseCommentsPreference("true")).toBe(true);
    expect(parseCommentsPreference("false")).toBe(false);
    expect(parseCommentsPreference(null)).toBe(false);
    expect(parseCommentsPreference("1")).toBe(false);
  });
});
