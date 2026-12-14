import { describe, expect, it } from "vitest";
import { discussionTerm, giscusLang } from "../src/comments";

describe("discussionTerm", () => {
  it("keys one discussion per article and locale", () => {
    expect(discussionTerm("2026-07-15-character-story", "zh-hans")).toBe(
      "2026-07-15-character-story@zh-hans",
    );
  });

  it("keeps the locale in the term, so two locales do not share a thread", () => {
    expect(discussionTerm("2026-07-15-character-story", "en")).not.toBe(
      discussionTerm("2026-07-15-character-story", "zh-hans"),
    );
  });
});

describe("giscusLang", () => {
  it("maps the site's locales to giscus's language codes", () => {
    expect(giscusLang("zh-hans")).toBe("zh-CN");
    expect(giscusLang("zh-hant")).toBe("zh-TW");
    expect(giscusLang("en")).toBe("en");
  });
});
