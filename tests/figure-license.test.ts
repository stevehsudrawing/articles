import { describe, expect, it, vi } from "vitest";
import { resolveFigureLicense } from "../src/figure-license";
import type { Locale } from "../src/i18n/locales";

// Vitest resolves the content store to an empty map: the data store lives in
// `.astro/`, which a fresh clone does not have, so a read of the collection
// proves nothing there. These are the reader's documents, shaped as the
// collection's entries are, and the collection read still runs.
const { documents } = vi.hoisted(() => ({
  documents: [
    { id: "restricted-artworks/en", data: { title: "Restricted artworks" } },
    {
      id: "restricted-artworks/zh-hans",
      data: { title: "Restricted artworks (zh-hans)" },
    },
  ],
}));

vi.mock("astro:content", async (importOriginal) => ({
  ...(await importOriginal<typeof import("astro:content")>()),
  getCollection: async (
    collection: string,
    filter?: (entry: { id: string }) => boolean,
  ) => {
    if (collection !== "licenses") return [];
    return filter ? documents.filter((entry) => filter(entry)) : documents;
  },
}));

describe("resolveFigureLicense", () => {
  it("reads the vocabulary's row for an id", async () => {
    await expect(
      resolveFigureLicense({ id: "CC-BY-4.0" }, "zh-hans"),
    ).resolves.toEqual({
      entry: {
        label: "CC BY 4.0",
        title: "Creative Commons Attribution 4.0",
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
    await expect(
      resolveFigureLicense({ document: "restricted-artworks" }, "en"),
    ).resolves.toEqual({
      entry: {
        label: "Restricted artworks",
        url: "/en/licenses/restricted-artworks/",
      },
    });
  });

  it("falls back to the default locale's text and marks its language", async () => {
    await expect(
      resolveFigureLicense({ document: "restricted-artworks" }, "fr" as Locale),
    ).resolves.toEqual({
      entry: {
        label: "Restricted artworks (zh-hans)",
        url: "/zh-hans/licenses/restricted-artworks/",
      },
      lang: "zh-Hans",
    });
  });

  it("refuses a document that exists in no locale", async () => {
    await expect(
      resolveFigureLicense({ document: "no-such-document" }, "en"),
    ).rejects.toThrow(
      'no license document "no-such-document" in en or zh-hans',
    );
  });
});
