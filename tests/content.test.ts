import type { SchemaContext } from "astro/content/config";
import { z } from "astro/zod";
import type { CollectionEntry } from "astro:content";
import { describe, expect, it } from "vitest";
import { articleId, articleSchema, LICENSES } from "../src/content.config";
import type { Locale } from "../src/i18n/locales";

// The generated collection types are easy to lose in silence, because they
// reach TypeScript only through `tsconfig.json`. These two lines are an error
// today, and `@ts-expect-error` fails the typecheck the day one stops being
// one, which is exactly what a silent loss looks like.
// @ts-expect-error - a collection name is a locale identity, not a tag.
export type WrongCollectionName = CollectionEntry<"zh-Hant">;
// @ts-expect-error - the article schema has no `slug` field.
export type NoSuchField = CollectionEntry<"zh-hans">["data"]["slug"];

/**
 * A stand-in for Astro's schema context. Only `image()` is ever called, and the
 * real helper's return type is a specific Zod object that a hand-written
 * stand-in cannot be assignable to, so the cast happens here, once. Its shape is
 * the real one in miniature: a path goes in, image metadata comes out.
 */
const context = {
  image: () =>
    z.string().transform((src) => ({
      src,
      width: 1200,
      height: 630,
      format: "png",
    })),
} as unknown as SchemaContext;

/** Frontmatter that satisfies the schema, as the seed article writes it. */
const frontmatter = {
  title: "内容流水线的种子文章",
  description: "本站的第一篇文章。",
  date: "2026-10-11",
  license: "All-Rights-Reserved",
};

const schema = articleSchema("zh-hans")(context);

/** Calls one locale's `generateId` with the loader's options, for one path. */
function idOf(
  entry: string,
  data: Record<string, unknown>,
  locale: Locale = "zh-hans",
) {
  return articleId(locale)({ entry, base: new URL("file:///content/"), data });
}

describe("articleId", () => {
  it("returns the article folder's name", () => {
    expect(idOf("2026-10-11-seed/zh-hans.mdx", { date: "2026-10-11" })).toBe(
      "2026-10-11-seed",
    );
  });

  it("leaves a missing date to the schema", () => {
    expect(idOf("2026-10-11-seed/zh-hans.mdx", {})).toBe("2026-10-11-seed");
  });

  it("derives the same id for every locale of one article", () => {
    expect(idOf("2026-10-11-seed/en.mdx", { date: "2026-10-11" }, "en")).toBe(
      "2026-10-11-seed",
    );
  });

  it("rejects a file loose in the content folder", () => {
    expect(() => idOf("zh-hans.mdx", { date: "2026-10-11" })).toThrow(
      /An article is one folder plus one file/,
    );
  });

  it("rejects a source still named .md", () => {
    expect(() =>
      idOf("2026-10-11-seed/zh-hans.md", { date: "2026-10-11" }),
    ).toThrow("must be named zh-hans.mdx, not zh-hans.md");
  });

  it("rejects a legacy index.mdx and names the file to use instead", () => {
    expect(() =>
      idOf("2026-10-11-seed/index.mdx", { date: "2026-10-11" }),
    ).toThrow(/rename .* to 2026-10-11-seed\/zh-hans\.mdx/);
  });

  it("rejects another locale's file", () => {
    expect(() =>
      idOf("2026-10-11-seed/en.mdx", { date: "2026-10-11" }),
    ).toThrow(/must be named zh-hans\.mdx, not en\.mdx/);
  });

  it("rejects a file name in the wrong case", () => {
    expect(() =>
      idOf("2026-10-11-seed/zh-Hans.mdx", { date: "2026-10-11" }),
    ).toThrow(/must be named zh-hans\.mdx, not zh-Hans\.mdx/);
  });

  it("rejects a folder nested inside an article folder", () => {
    expect(() =>
      idOf("2026-10-11-seed/nested/zh-hans.mdx", { date: "2026-10-11" }),
    ).toThrow(/An article is one folder plus one file/);
  });

  it("rejects a folder name without the date", () => {
    expect(() => idOf("hello/zh-hans.mdx", { date: "2026-10-11" })).toThrow(
      /Article folder must be named/,
    );
  });

  it("rejects a date that disagrees with the folder", () => {
    expect(() =>
      idOf("2026-10-10-seed/zh-hans.mdx", { date: "2026-10-11" }),
    ).toThrow(/Folder date 2026-10-10 and frontmatter date 2026-10-11/);
  });

  it("rejects a date YAML parsed as a Date object", () => {
    expect(() =>
      idOf("2026-10-11-seed/zh-hans.mdx", { date: new Date("2026-10-11") }),
    ).toThrow(/Quote the date/);
  });

  it("rejects an `updated` YAML parsed as a Date object", () => {
    expect(() =>
      idOf("2026-10-11-seed/zh-hans.mdx", {
        date: "2026-10-11",
        updated: new Date("2026-12-01"),
      }),
    ).toThrow(/Quote the updated/);
  });
});

describe("articleSchema", () => {
  it("accepts the seed article's frontmatter", () => {
    const data = schema.parse(frontmatter);

    expect(data.title).toBe("内容流水线的种子文章");
    expect(data.lang).toBe("zh-hans");
    expect(data.draft).toBe(false);
  });

  it("injects the locale the schema was built with", () => {
    expect(articleSchema("en")(context).parse(frontmatter).lang).toBe("en");
  });

  it("accepts optional fields, a light-only cover and several tags", () => {
    const data = schema.parse({
      ...frontmatter,
      author: "什五",
      updated: "2026-12-01",
      draft: true,
      tags: ["design", "seed-article"],
      cover: { light: "./cover-light.png", alt: "一支斜置的笔与一条横线。" },
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    });

    expect(data.author).toBe("什五");
    expect(data.updated).toBe("2026-12-01");
    expect(data.tags).toEqual(["design", "seed-article"]);
    expect(data.draft).toBe(true);
    expect(data.cover?.light.width).toBe(1200);
    expect(data.cover?.alt).toBe("一支斜置的笔与一条横线。");
    expect(data.licenseUrl).toBe(
      "https://creativecommons.org/licenses/by/4.0/",
    );
  });

  it("rejects a cover without a light variant", () => {
    const result = schema.safeParse({
      ...frontmatter,
      cover: { dark: "./cover-dark.png", alt: "一支斜置的笔与一条横线。" },
    });

    expect(result.success).toBe(false);
  });

  it("rejects a cover with no alt, and says what to write", () => {
    const result = schema.safeParse({
      ...frontmatter,
      cover: { light: "./cover-light.png" },
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/needs an alt/);
  });

  it("rejects an alt that grew into a caption", () => {
    const result = schema.safeParse({
      ...frontmatter,
      cover: { light: "./cover-light.png", alt: "x".repeat(121) },
    });

    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toMatch(/under 120 characters/);
  });

  it("rejects a license outside the vocabulary", () => {
    expect(Object.keys(LICENSES)).toEqual([
      "All-Rights-Reserved",
      "CC0-1.0",
      "CC-BY-4.0",
      "CC-BY-SA-4.0",
      "CC-BY-ND-4.0",
      "CC-BY-NC-4.0",
      "CC-BY-NC-SA-4.0",
      "CC-BY-NC-ND-4.0",
    ]);
    expect(schema.safeParse({ ...frontmatter, license: "MIT" }).success).toBe(
      false,
    );
  });

  it("gives every license message keys, and a URL key except the reserved one", () => {
    for (const [id, license] of Object.entries(LICENSES)) {
      expect(license.labelKey, id).toMatch(/^text-license-label-/);
      expect(license.titleKey, id).toMatch(/^text-license-title-/);
      if ("urlKey" in license) {
        expect(id).not.toBe("All-Rights-Reserved");
        expect(license.urlKey, id).toMatch(/^url-license-/);
      } else {
        expect(id).toBe("All-Rights-Reserved");
      }
    }
    expect(LICENSES["All-Rights-Reserved"]).toEqual({
      labelKey: "text-license-label-all-rights-reserved",
      titleKey: "text-license-title-all-rights-reserved",
    });
    expect(LICENSES["CC-BY-4.0"]).toEqual({
      labelKey: "text-license-label-cc-by-4-0",
      titleKey: "text-license-title-cc-by-4-0",
      urlKey: "url-license-cc-by-4-0",
    });
  });

  it("rejects a date that is not YYYY-MM-DD", () => {
    expect(schema.safeParse({ ...frontmatter, date: "2026-1-1" }).success).toBe(
      false,
    );
  });

  it("rejects a tag that is not a slug", () => {
    expect(
      schema.safeParse({ ...frontmatter, tags: ["Seed Article"] }).success,
    ).toBe(false);
  });

  it("rejects the reserved page tag, and names the word to use", () => {
    const result = schema.safeParse({ ...frontmatter, tags: ["page"] });

    expect(result.success).toBe(false);
    if (result.success) {
      throw new Error("expected the reserved tag to be rejected");
    }
    expect(result.error.issues[0]?.message).toContain("webpage");
  });

  it("accepts webpage as a tag", () => {
    expect(
      schema.safeParse({ ...frontmatter, tags: ["webpage"] }).success,
    ).toBe(true);
  });

  it("rejects a licenseUrl that is not a URL", () => {
    expect(
      schema.safeParse({ ...frontmatter, licenseUrl: "creativecommons.org" })
        .success,
    ).toBe(false);
  });

  it("rejects frontmatter without a title or a date", () => {
    expect(schema.safeParse({ ...frontmatter, title: "" }).success).toBe(false);
    expect(schema.safeParse({ ...frontmatter, date: undefined }).success).toBe(
      false,
    );
  });
});
