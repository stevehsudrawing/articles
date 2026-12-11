import { describe, expect, it } from "vitest";
import { articleUrl, order, visibleOrder, type Article } from "../src/articles";

/** A published article with only the fields the ordering reads. */
function article(id: string, date: string): Article {
  return { id, data: { date } } as unknown as Article;
}

/** An article in one locale, for the merge rule. */
function located(
  id: string,
  collection: "zh-hans" | "zh-hant" | "en",
  date = "2026-01-01",
): Article {
  return { id, collection, data: { date } } as unknown as Article;
}

describe("order", () => {
  it("puts the newest first", () => {
    const sorted = order([
      article("2026-01-01-old", "2026-01-01"),
      article("2026-10-11-new", "2026-10-11"),
      article("2026-05-05-middle", "2026-05-05"),
    ]);

    expect(sorted.map((entry) => entry.id)).toEqual([
      "2026-10-11-new",
      "2026-05-05-middle",
      "2026-01-01-old",
    ]);
  });

  it("breaks a tie on the same day by id, descending", () => {
    const sorted = order([
      article("2026-01-01-alpha", "2026-01-01"),
      article("2026-01-01-beta", "2026-01-01"),
    ]);

    expect(sorted.map((entry) => entry.id)).toEqual([
      "2026-01-01-beta",
      "2026-01-01-alpha",
    ]);
  });

  it("leaves the array it is given alone", () => {
    const entries = [
      article("2026-01-01-old", "2026-01-01"),
      article("2026-10-11-new", "2026-10-11"),
    ];
    order(entries);

    expect(entries.map((entry) => entry.id)).toEqual([
      "2026-01-01-old",
      "2026-10-11-new",
    ]);
  });
});

describe("visibleOrder", () => {
  const site = [
    located("2026-10-03-a", "zh-hans"),
    located("2026-10-02-b", "zh-hans"),
    located("2026-10-01-c", "zh-hans"),
  ];

  it("puts the locale's articles first and keeps the site's order after them", () => {
    const own = [located("2026-10-02-b", "en")];

    expect(visibleOrder("en", site, own).map(({ id }) => id)).toEqual([
      "2026-10-02-b",
      "2026-10-03-a",
      "2026-10-01-c",
    ]);
  });

  it("uses the locale's entry in place of the site's", () => {
    const own = [located("2026-10-03-a", "en")];
    const visible = visibleOrder("en", site, own);

    expect(visible[0]).toBe(own[0]);
    expect(visible.map(({ id }) => id)).toEqual([
      "2026-10-03-a",
      "2026-10-02-b",
      "2026-10-01-c",
    ]);
  });

  it("keeps a fallback's own collection, which is what the card marks", () => {
    const own = [located("2026-10-03-a", "en")];

    expect(visibleOrder("en", site, own)[1].collection).toBe("zh-hans");
  });

  it("does not mutate the arrays it is given", () => {
    const own = [located("2026-10-02-b", "en")];
    const siteIds = site.map(({ id }) => id);

    visibleOrder("en", site, own);

    expect(site.map(({ id }) => id)).toEqual(siteIds);
    expect(own.map(({ id }) => id)).toEqual(["2026-10-02-b"]);
  });
});

describe("articleUrl", () => {
  it("prefixes the locale and keeps the trailing slash", () => {
    expect(articleUrl("zh-hans", "2026-10-11-seed")).toBe(
      "/zh-hans/2026-10-11-seed/",
    );
  });
});
