import { describe, expect, it } from "vitest";
import { resolveFigureLicense } from "../src/figure-license";
import { licenseEntry, licenseUrl } from "../src/licenses";
import type { Locale } from "../src/i18n/locales";

describe("resolveFigureLicense", () => {
  it("reads the vocabulary's row for an id", async () => {
    await expect(
      resolveFigureLicense({ id: "CC-BY-4.0" }, "zh-hans"),
    ).resolves.toEqual({
      entry: {
        label: "Creative Commons Attribution 4.0",
        url: "https://creativecommons.org/licenses/by/4.0/",
      },
    });
  });

  it("passes a literal entry through", async () => {
    await expect(
      resolveFigureLicense({ label: "版权归原作者所有" }, "en"),
    ).resolves.toEqual({ entry: { label: "版权归原作者所有" } });
  });

  it("reads a published document's title and its own locale's URL", async () => {
    const resolved = await resolveFigureLicense(
      { document: "restricted-artworks" },
      "en",
    );
    const document = await licenseEntry("en", "restricted-artworks");

    expect(resolved.entry.label).toBe(document?.data.title);
    expect(resolved.entry.url).toBe(licenseUrl("en", "restricted-artworks"));
    expect(resolved.lang).toBeUndefined();
  });

  it("falls back to the default locale's text and marks its language", async () => {
    const resolved = await resolveFigureLicense(
      { document: "restricted-artworks" },
      "fr" as Locale,
    );
    const document = await licenseEntry("zh-hans", "restricted-artworks");

    expect(resolved.entry.label).toBe(document?.data.title);
    expect(resolved.entry.url).toBe(
      licenseUrl("zh-hans", "restricted-artworks"),
    );
    expect(resolved.lang).toBe("zh-Hans");
  });

  it("refuses a document that exists in no locale", async () => {
    await expect(
      resolveFigureLicense({ document: "no-such-document" }, "en"),
    ).rejects.toThrow(
      'no license document "no-such-document" in en or zh-hans',
    );
  });
});
