import { describe, expect, it } from "vitest";
import { sharedFieldMismatch, type Article } from "../src/articles";
import { alertMarkerErrors, contentPathError } from "../src/content-layout";

/**
 * One article as the guard sees it: a path, and the fields it compares. The
 * rest of a `CollectionEntry` is not read, so the cast states only what is
 * used.
 */
function article(path: string, data: Record<string, unknown>): Article {
  const id = path.split("/").slice(-2, -1)[0];
  return { id, filePath: path, data } as unknown as Article;
}

describe("contentPathError", () => {
  it("accepts one file per locale in one document folder", () => {
    for (const file of [
      "/src/content/articles/2026-10-11-seed/zh-hans.mdx",
      "/src/content/articles/2026-10-11-seed/zh-hant.mdx",
      "/src/content/articles/2026-10-11-seed/en.mdx",
    ]) {
      expect(contentPathError(file), file).toBeUndefined();
    }
  });

  it("accepts a license document, which carries a slug instead of a date", () => {
    for (const file of [
      "/src/content/licenses/restricted-artworks/zh-hans.mdx",
      "/src/content/licenses/restricted-artworks/en.mdx",
    ]) {
      expect(contentPathError(file), file).toBeUndefined();
    }
  });

  it("accepts a policy document, which carries a slug instead of a date", () => {
    for (const file of [
      "/src/content/policies/shar-comment-terms/zh-hans.mdx",
      "/src/content/policies/shar-comment-terms/en.mdx",
    ]) {
      expect(contentPathError(file), file).toBeUndefined();
    }
  });

  it("rejects a source still named .md, and names the rename", () => {
    expect(
      contentPathError("/src/content/articles/2026-10-11-seed/zh-hans.md"),
    ).toContain("Content sources are .mdx");
  });

  it("rejects a file name in the wrong case", () => {
    expect(
      contentPathError("/src/content/articles/2026-10-11-seed/zh-Hans.mdx"),
    ).toMatch(/must be named after a locale, one of zh-hans, zh-hant, en/);
  });

  it("rejects a leftover index.mdx and names the file to use instead", () => {
    expect(
      contentPathError("/src/content/articles/2026-10-11-seed/index.mdx"),
    ).toMatch(/rename it to articles\/2026-10-11-seed\/<locale>\.mdx/);
  });

  it("rejects a path whose first segment is not a kind", () => {
    expect(
      contentPathError("/src/content/2026-10-11-seed/zh-hans.mdx"),
    ).toMatch(/names no content kind/);
  });

  it("rejects an unknown kind", () => {
    expect(contentPathError("/src/content/blog/x/zh-hans.mdx")).toMatch(
      /names no content kind/,
    );
  });

  it("rejects a kind without a document folder", () => {
    expect(contentPathError("/src/content/articles/zh-hans.mdx")).toMatch(
      /names no document folder/,
    );
  });

  it("rejects a file nested deeper than kind, folder and file", () => {
    expect(
      contentPathError("/src/content/articles/2026-10-11-seed/sub/zh-hans.mdx"),
    ).toMatch(/nested too deep/);
  });

  it("rejects a file loose in the content folder", () => {
    expect(contentPathError("/src/content/zh-hans.mdx")).toMatch(
      /is loose in \/src\/content\//,
    );
  });

  it("rejects a folder without the date", () => {
    expect(contentPathError("/src/content/articles/hello/zh-hans.mdx")).toMatch(
      /must be named <YYYY-MM-DD>-<id>/,
    );
  });

  it("rejects a license file that names no locale, and names the shape", () => {
    expect(
      contentPathError("/src/content/licenses/restricted-artworks/notes.mdx"),
    ).toMatch(/must be named after a locale, one of zh-hans, zh-hant, en/);
    expect(
      contentPathError("/src/content/licenses/restricted-artworks/index.mdx"),
    ).toMatch(/rename it to licenses\/restricted-artworks\/<locale>\.mdx/);
  });

  it("rejects a license folder that is not a lowercase slug", () => {
    expect(
      contentPathError("/src/content/licenses/Restricted-Artworks/zh-hans.mdx"),
    ).toMatch(/must be named a lowercase hyphenated slug/);
  });

  it("rejects a policy folder that is not a lowercase slug", () => {
    expect(
      contentPathError("/src/content/policies/Shar-Comment-Terms/zh-hans.mdx"),
    ).toMatch(/must be named a lowercase hyphenated slug/);
  });

  it("rejects a license nested deeper than its slug", () => {
    expect(
      contentPathError(
        "/src/content/licenses/restricted-artworks/sub/zh-hans.mdx",
      ),
    ).toMatch(/nested too deep/);
  });

  it("rejects a path outside the content folder", () => {
    expect(contentPathError("zh-hans.mdx")).toMatch(/is outside/);
  });
});

describe("sharedFieldMismatch", () => {
  /** The three fields one article states once, as two locales agree on them. */
  const agreed = {
    author: "Steve Hsu",
    license: "CC-BY-4.0",
    tags: ["design", "seed-article"],
  };

  it("accepts locales that agree", () => {
    expect(
      sharedFieldMismatch([
        article("/src/content/articles/2026-10-11-seed/zh-hans.mdx", agreed),
        article("/src/content/articles/2026-10-11-seed/en.mdx", agreed),
      ]),
    ).toBeUndefined();
  });

  it("accepts a single locale, and an empty list", () => {
    expect(
      sharedFieldMismatch([
        article("/src/content/articles/2026-10-11-seed/zh-hans.mdx", agreed),
      ]),
    ).toBeUndefined();
    expect(sharedFieldMismatch([])).toBeUndefined();
  });

  it("names a divergent author and both files", () => {
    const message = sharedFieldMismatch([
      article("/src/content/articles/2026-10-11-seed/zh-hans.mdx", agreed),
      article("/src/content/articles/2026-10-11-seed/en.mdx", {
        ...agreed,
        author: "Someone Else",
      }),
    ]);

    expect(message).toContain('"author"');
    expect(message).toContain(
      "src/content/articles/2026-10-11-seed/zh-hans.mdx",
    );
    expect(message).toContain("src/content/articles/2026-10-11-seed/en.mdx");
  });

  it("names a divergent license", () => {
    expect(
      sharedFieldMismatch([
        article("/src/content/articles/2026-10-11-seed/zh-hans.mdx", agreed),
        article("/src/content/articles/2026-10-11-seed/en.mdx", {
          ...agreed,
          license: "All-Rights-Reserved",
        }),
      ]),
    ).toContain('"license"');
  });

  it("names a tag list in a different order", () => {
    expect(
      sharedFieldMismatch([
        article("/src/content/articles/2026-10-11-seed/zh-hans.mdx", agreed),
        article("/src/content/articles/2026-10-11-seed/en.mdx", {
          ...agreed,
          tags: ["seed-article", "design"],
        }),
      ]),
    ).toContain('"tags"');
  });

  it("names a field one locale leaves unset", () => {
    const { author: _author, ...withoutAuthor } = agreed;

    expect(
      sharedFieldMismatch([
        article("/src/content/articles/2026-10-11-seed/zh-hans.mdx", agreed),
        article("/src/content/articles/2026-10-11-seed/en.mdx", withoutAuthor),
      ]),
    ).toContain("(unset)");
  });
});

describe("alertMarkerErrors", () => {
  const seed = "/src/content/articles/2026-10-11-seed/zh-hans.mdx";

  it("accepts the five kinds inside a blockquote", () => {
    const text = [
      "---",
      "title: x",
      "---",
      "",
      "> [!NOTE]",
      ">",
      "> 内容",
      "> [!TIP] 自定义标题",
      "> [!IMPORTANT]",
      "> [!WARNING]",
      "> [!CAUTION]",
    ].join("\n");

    expect(alertMarkerErrors(seed, text)).toEqual([]);
  });

  it("names a kind that does not exist, with its line", () => {
    const text = [
      "---",
      "title: x",
      "---",
      "",
      "> [!NOTEA]",
      ">",
      "> 内容",
    ].join("\n");

    expect(alertMarkerErrors(seed, text)).toEqual([
      `${seed}:5 writes [!NOTEA], which is not an alert kind. Use NOTE, TIP, IMPORTANT, WARNING or CAUTION, and to show a marker as text, put it in a code span or a fence`,
    ]);
  });

  it("skips a fenced block, which is how the syntax is shown", () => {
    const text = [
      "---",
      "title: x",
      "---",
      "",
      "```markdown",
      "> [!NOTEA]",
      "```",
      "",
      "~~~",
      "> [!OOPS]",
      "~~~",
    ].join("\n");

    expect(alertMarkerErrors(seed, text)).toEqual([]);
  });

  it("skips the frontmatter, where a description may start with one", () => {
    const text = ["---", 'description: "[!NOTE] is a marker"', "---", ""].join(
      "\n",
    );

    expect(alertMarkerErrors(seed, text)).toEqual([]);
  });

  it("ignores a marker inside a code span, and one inside a sentence", () => {
    const text = [
      "---",
      "title: x",
      "---",
      "",
      "写 `> [!NOTEA]` 这样。",
      "> 见 [!NOTEA] 的说法",
    ].join("\n");

    expect(alertMarkerErrors(seed, text)).toEqual([]);
  });

  it("lists every offender at once", () => {
    const text = ["---", "title: x", "---", "", "> [!NOTEA]", "> [!OOPS]"].join(
      "\n",
    );

    expect(alertMarkerErrors(seed, text)).toHaveLength(2);
  });
});
