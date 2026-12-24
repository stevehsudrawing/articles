import { describe, expect, it } from "vitest";
import { SITE as ORIGIN } from "../site.config.mjs";
import { mirrorUrl, type Article } from "../src/articles";
import { LICENSES } from "../src/content.config";
import { llmsTxt, llmsUrl, mirrorMarkdown } from "../src/llms";
import { REPOSITORY_URL } from "../src/site";

/** The origin with its dots escaped, for the address assertions below. */
const ORIGIN_PATTERN = ORIGIN.replace(/\./g, "\\.");

/** A published article with only the fields these documents read. */
function article(
  id: string,
  data: Record<string, unknown> = {},
  body = "## 1. A heading\n\nSome text.\n",
): Article {
  return {
    id,
    data: {
      title: "A title",
      description: "A description.",
      date: "2026-10-11",
      license: "All-Rights-Reserved",
      ...data,
    },
    body,
  } as unknown as Article;
}

const SITE = {
  siteName: "Steve Hsu (什五) 的文章",
  summary: "随想 · 故事 · 绘画 · 设计 · 技巧",
  // These documents are about articles: a license section is the one part of
  // the inventory they do not read, so they declare it empty.
  licenses: [],
};

describe("llmsUrl", () => {
  it("names the file at the base's root, with no trailing slash", () => {
    // The base is `/` under Vitest rather than `/articles`, so only the shape
    // is assertable here; the build is what shows the real address.
    expect(llmsUrl()).toMatch(/\/llms\.txt$/);
  });
});

describe("mirrorUrl", () => {
  it("sets the page's extension to `.md` and keeps no trailing slash", () => {
    expect(mirrorUrl("en", "2026-10-11-seed")).toMatch(
      /\/en\/2026-10-11-seed\/index\.md$/,
    );
  });

  it("gives each locale its own copy", () => {
    expect(mirrorUrl("en", "a")).not.toBe(mirrorUrl("zh-hant", "a"));
  });
});

describe("llmsTxt", () => {
  it("opens with the site's name and its own sentence", () => {
    const text = llmsTxt({
      ...SITE,
      locales: [{ locale: "zh-hans", articles: [article("a")] }],
    });

    expect(text.startsWith(`# ${SITE.siteName}\n\n> ${SITE.summary}\n`)).toBe(
      true,
    );
  });

  it("writes a section per locale in the order given, then its own two", () => {
    const text = llmsTxt({
      ...SITE,
      locales: [
        { locale: "zh-hans", articles: [article("a")] },
        { locale: "zh-hant", articles: [article("b")] },
        { locale: "en", articles: [article("c")] },
      ],
    });

    expect(text.match(/^## .*$/gm)).toEqual([
      "## 中文 (简体)",
      "## 中文 (繁體)",
      "## English",
      "## License",
      "## Project",
    ]);
  });

  it("lists each article with a link to its copy and its description", () => {
    const text = llmsTxt({
      ...SITE,
      locales: [{ locale: "en", articles: [article("2026-10-11-seed")] }],
    });

    // The base is `/` under Vitest, so the middle of the address is optional
    // here and only the build writes the real one.
    expect(text).toMatch(
      new RegExp(
        `\\(${ORIGIN_PATTERN}/(?:[^)]*/)?en/2026-10-11-seed/index\\.md\\): A description\\.$`,
        "m",
      ),
    );
  });

  it("gives a locale with nothing in it no section at all", () => {
    const text = llmsTxt({
      ...SITE,
      locales: [
        { locale: "zh-hans", articles: [article("a")] },
        { locale: "en", articles: [] },
      ],
    });

    expect(text).not.toContain("## English");
  });

  it("states that each article carries its own license", () => {
    const text = llmsTxt({ ...SITE, locales: [] });

    expect(text).toContain("## License");
    for (const id of Object.keys(LICENSES)) {
      expect(text).toContain(`\`${id}\``);
    }
  });

  it("names the project's source and its sitemap", () => {
    const text = llmsTxt({ ...SITE, locales: [] });

    expect(text).toContain(`[Source repository](${REPOSITORY_URL})`);
    expect(text).toMatch(/\[Sitemap\]\(https:\/\/[^)]*\/sitemap\.xml\)/);
  });

  it("ends with one newline and no more", () => {
    const text = llmsTxt({
      ...SITE,
      locales: [{ locale: "en", articles: [article("a")] }],
    });

    expect(text.endsWith("\n")).toBe(true);
    expect(text.endsWith("\n\n")).toBe(false);
  });
});

describe("mirrorMarkdown", () => {
  it("opens with the title as the heading and the description as a quote", () => {
    const [heading, blank, quote] = mirrorMarkdown({
      locale: "zh-hans",
      article: article("a"),
    }).split("\n");

    expect(heading).toBe("# A title");
    expect(blank).toBe("");
    expect(quote).toBe("> A description.");
  });

  it("states the publication date and the page it describes", () => {
    const text = mirrorMarkdown({ locale: "zh-hans", article: article("a") });

    expect(text).toContain("- Published: 2026-10-11");
    expect(text).toMatch(
      new RegExp(`- Canonical: ${ORIGIN_PATTERN}/(?:.*/)?zh-hans/a/$`, "m"),
    );
  });

  it("writes no update date when the article declares none", () => {
    const text = mirrorMarkdown({ locale: "en", article: article("a") });

    expect(text).not.toContain("- Updated:");
  });

  it("writes no update date when it would repeat the publication one", () => {
    const text = mirrorMarkdown({
      locale: "en",
      article: article("a", { updated: "2026-10-11" }),
    });

    expect(text).not.toContain("- Updated:");
  });

  it("writes the update date when it differs", () => {
    const text = mirrorMarkdown({
      locale: "en",
      article: article("a", { updated: "2026-10-24" }),
    });

    expect(text).toContain("- Updated: 2026-10-24");
  });

  it.each([
    ["en", "CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/deed.en"],
    [
      "zh-hans",
      "CC BY 4.0",
      "https://creativecommons.org/licenses/by/4.0/deed.zh-hans",
    ],
    [
      "zh-hant",
      "CC BY 4.0",
      "https://creativecommons.org/licenses/by/4.0/deed.zh-hant",
    ],
  ] as const)(
    "links CC-BY-4.0 to %s's localized deed",
    (locale, label, url) => {
      const text = mirrorMarkdown({
        locale,
        article: article("a", { license: "CC-BY-4.0" }),
      });

      expect(text).toContain(`- License: [${label}](${url})`);
    },
  );

  it.each([
    ["en", "All rights reserved"],
    ["zh-hans", "保留所有权利"],
    ["zh-hant", "保留所有權利"],
  ] as const)(
    "writes the reserved-rights label alone in %s",
    (locale, label) => {
      const text = mirrorMarkdown({
        locale,
        article: article("a", { license: "All-Rights-Reserved" }),
      });

      expect(text).toContain(`- License: ${label}`);
      expect(text).not.toContain("undefined");
    },
  );

  it("carries the source markdown as the body, ending in one newline", () => {
    const text = mirrorMarkdown({ locale: "en", article: article("a") });

    expect(text).toContain("\n\n## 1. A heading\n\nSome text.\n");
    expect(text.endsWith("Some text.\n")).toBe(true);
  });

  it("carries an MDX source as written, imports and components included", () => {
    const body =
      'import Figure from "../../components/ArticleFigure.astro";\n\n' +
      '## 1. A heading\n\n<Figure alt="A picture" />\n';
    const text = mirrorMarkdown({
      locale: "en",
      article: article("a", {}, body),
    });

    expect(text.endsWith(body)).toBe(true);
  });
});
