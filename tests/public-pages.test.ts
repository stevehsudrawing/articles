import { describe, expect, it } from "vitest";
import { PER_PAGE, type Article } from "../src/articles";
import type { LicenseRow } from "../src/licenses";
import {
  isIndexable,
  pagesOf,
  type LocaleContent,
  type PublicPage,
} from "../src/public-pages";

describe("isIndexable", () => {
  it("keeps a published article in", () => {
    expect(isIndexable({ draft: false })).toBe(true);
  });

  it("keeps a draft article out", () => {
    expect(isIndexable({ draft: true })).toBe(false);
  });

  it("keeps a tag page holding an article in", () => {
    expect(isIndexable({ articles: 1 })).toBe(true);
  });

  it("keeps a tag page holding nothing out", () => {
    expect(isIndexable({ articles: 0 })).toBe(false);
  });
});

/** A published article with only the fields the inventory reads. */
function article(
  id: string,
  date: string,
  rest: { updated?: string; tags?: string[]; draft?: boolean } = {},
): Article {
  return { id, data: { date, ...rest } } as unknown as Article;
}

const TAGS = ["design", "sci-fi"];

/** A license row with only the fields the inventory reads filled in. */
function licenseRow(slug: string, lastmod: string): LicenseRow {
  return {
    slug,
    locale: "zh-hans",
    sourceLocale: "en",
    title: slug,
    description: "",
    version: "1.0",
    effectiveDate: lastmod,
    lastmod,
    url: `/articles/zh-hans/licenses/${slug}/`,
    sourceUrl: `/articles/en/licenses/${slug}/`,
  };
}

/** The path each record holds, in the order `pagesOf()` returns them. */
function paths(pages: readonly PublicPage[]): string[] {
  return pages.map((page) => page.path);
}

describe("pagesOf", () => {
  const ARTICLES = [
    article("2026-10-11-new", "2026-10-11", {
      updated: "2026-10-24",
      tags: ["design"],
    }),
    article("2026-07-15-old", "2026-07-15", { tags: ["sci-fi"] }),
  ];

  const content: LocaleContent = {
    articles: ARTICLES,
    listing: ARTICLES,
    tags: TAGS,
  };

  it("lists the home, the list, the tag index, every tag page and every article", () => {
    expect(paths(pagesOf("zh-hans", content))).toEqual([
      "",
      "page/1/",
      "tags/page/1/",
      "tags/design/page/1/",
      "tags/sci-fi/page/1/",
      "2026-10-11-new/",
      "2026-07-15-old/",
    ]);
  });

  it("names every page's locale and absolute URL", () => {
    const [home] = pagesOf("en", content);

    expect(home.locale).toBe("en");
    expect(home.url).toMatch(/^https:\/\/[^/]+\/en\/$/);
    expect(home.kind).toBe("home");
  });

  it("dates the home, the list and the tag index by the newest publication", () => {
    const pages = pagesOf("zh-hans", content);
    const byDate = (path: string) =>
      pages.find((page) => page.path === path)?.lastmod;

    expect(byDate("")).toBe("2026-10-11");
    expect(byDate("page/1/")).toBe("2026-10-11");
    expect(byDate("tags/page/1/")).toBe("2026-10-11");
  });

  it("dates an article by its update when it declares one", () => {
    const pages = pagesOf("zh-hans", content);

    expect(pages.find((page) => page.path === "2026-10-11-new/")?.lastmod).toBe(
      "2026-10-24",
    );
    expect(pages.find((page) => page.path === "2026-07-15-old/")?.lastmod).toBe(
      "2026-07-15",
    );
  });

  it("dates a tag page by the newest article on it", () => {
    const pages = pagesOf("zh-hans", content);

    expect(
      pages.find((page) => page.path === "tags/design/page/1/")?.lastmod,
    ).toBe("2026-10-11");
  });

  it("serves a locale with nothing published the site's list without article pages", () => {
    const fallback = article("2026-10-11-new", "2026-10-11", {
      tags: ["design"],
    });
    const pages = pagesOf("en", {
      articles: [],
      listing: [fallback],
      tags: ["design"],
    });

    expect(paths(pages)).toEqual([
      "",
      "page/1/",
      "tags/page/1/",
      "tags/design/page/1/",
    ]);
    expect(pages[0].lastmod).toBe("2026-10-11");
    expect(
      pages
        .filter((page) => page.kind === "tag")
        .every((page) => page.indexable),
    ).toBe(true);
  });

  it("counts the list on the tag pages, but keeps article pages for the locale's own set", () => {
    const own = article("2026-07-15-own", "2026-07-15", { tags: ["design"] });
    const fallback = article("2026-10-11-fallback", "2026-10-11", {
      tags: ["design"],
    });
    const pages = pagesOf("en", {
      articles: [own],
      listing: [fallback, own],
      tags: ["design"],
    });

    expect(paths(pages)).toEqual([
      "",
      "page/1/",
      "tags/page/1/",
      "tags/design/page/1/",
      "2026-07-15-own/",
    ]);
    expect(
      pages.find((page) => page.path === "tags/design/page/1/")?.lastmod,
    ).toBe("2026-10-11");
  });

  it("leaves every tag page indexable where the locale carries the tag", () => {
    const pages = pagesOf("zh-hans", content);

    expect(
      pages
        .filter((page) => page.kind === "tag")
        .every((page) => page.indexable),
    ).toBe(true);
  });

  it("marks a draft article as a preview", () => {
    const pages = pagesOf("en", {
      articles: [article("2026-10-11-draft", "2026-10-11", { draft: true })],
      listing: [],
      tags: [],
    });

    expect(pages.find((page) => page.kind === "article")?.indexable).toBe(
      false,
    );
  });

  it("opens the license section with its catalog, then lists the documents", () => {
    const row = licenseRow("restricted-artworks", "2026-11-22");
    const pages = pagesOf("zh-hans", {
      ...content,
      licenses: [row],
      licenseCatalog: [row],
    });

    expect(pages.slice(-2).map((page) => [page.kind, page.path])).toEqual([
      ["license-index", "licenses/"],
      ["license", "licenses/restricted-artworks/"],
    ]);
    expect(pages[pages.length - 2].indexable).toBe(true);
    expect(pages[pages.length - 2].lastmod).toBe("2026-11-22");
    expect(pages[pages.length - 1].lastmod).toBe("2026-11-22");
  });

  it("appends the policy documents after the license pages", () => {
    const row = licenseRow("restricted-artworks", "2026-11-22");
    const pages = pagesOf("zh-hans", {
      ...content,
      licenses: [row],
      licenseCatalog: [row],
      policies: [{ slug: "shar-comment-terms", lastmod: "2026-12-14" }],
    });
    const policy = pages[pages.length - 1];

    expect(policy.kind).toBe("policy");
    expect(policy.path).toBe("policies/shar-comment-terms/");
    expect(policy.indexable).toBe(true);
    expect(policy.lastmod).toBe("2026-12-14");
  });

  it("lists no policy page when the locale has no policies", () => {
    const pages = pagesOf("zh-hans", content);

    expect(pages.some((page) => page.kind === "policy")).toBe(false);
  });

  it("serves the catalog as a preview when it lists nothing", () => {
    const pages = pagesOf("zh-hans", {
      ...content,
      licenses: [],
      licenseCatalog: [],
    });
    const catalog = pages.find((page) => page.kind === "license-index");

    expect(catalog?.indexable).toBe(false);
  });

  it("adds a second list page only when the articles need one", () => {
    const many = Array.from({ length: PER_PAGE + 1 }, (_, index) =>
      article(`2026-01-01-${String(index).padStart(2, "0")}`, "2026-01-01", {
        tags: ["design"],
      }),
    );

    const lists = pagesOf("zh-hans", {
      articles: many,
      listing: many,
      tags: TAGS,
    }).filter((page) => page.kind === "list");

    expect(lists.map((page) => page.path)).toEqual(["page/1/", "page/2/"]);
    expect(lists[1].lastmod).toBe("2026-01-01");
  });
});
