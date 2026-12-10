import { describe, expect, it } from "vitest";
import { defaultLocale, localeFromPath } from "../src/i18n/locales";

describe("localeFromPath", () => {
  it("reads the locale from the first segment that names one", () => {
    expect(localeFromPath("/articles/zh-hans/hello/")).toBe("zh-hans");
    expect(localeFromPath("/articles/en/hello/")).toBe("en");
    expect(
      localeFromPath("/articles/zh-hant/licenses/restricted-artworks/"),
    ).toBe("zh-hant");
  });

  it("falls back to the default locale when no segment names one", () => {
    expect(localeFromPath("/")).toBe(defaultLocale);
    expect(localeFromPath("/articles/")).toBe(defaultLocale);
    expect(localeFromPath("/tags/ai/")).toBe(defaultLocale);
  });
});
