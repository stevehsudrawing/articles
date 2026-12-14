import { describe, expect, it } from "vitest";
import {
  COMMENTS_PREFERENCE_EVENT,
  COMMENTS_PREFERENCE_KEY,
  discussionTerm,
  giscusLang,
  giscusThemeUrl,
} from "../src/comments";
import { localeIdentities } from "../src/i18n/locales";
import { messagesOf } from "../src/i18n/messages";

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

describe("giscusThemeUrl", () => {
  it("builds the deployed theme URLs under the site base", () => {
    expect(giscusThemeUrl("https://stevehsu.link", "light")).toBe(
      "https://stevehsu.link/articles/giscus/light.css",
    );
    expect(giscusThemeUrl("https://stevehsu.link", "dark")).toBe(
      "https://stevehsu.link/articles/giscus/dark.css",
    );
  });

  it("builds the dev theme URLs from the dev origin", () => {
    expect(giscusThemeUrl("http://localhost:4321", "light")).toBe(
      "http://localhost:4321/articles/giscus/light.css",
    );
  });
});

describe("comments preference", () => {
  it("pins the storage key and the change event", () => {
    expect(COMMENTS_PREFERENCE_KEY).toBe("sharComments");
    expect(COMMENTS_PREFERENCE_EVENT).toBe("shar:comments-change");
  });

  it("names the gate and its switches in every locale", () => {
    for (const locale of localeIdentities) {
      const messages = messagesOf(locale);
      expect(messages["text-action-comments"]).toBeTruthy();
      expect(messages["text-action-enable-comments"]).toBeTruthy();
      expect(messages["text-note-comments-gate"]).toBeTruthy();
    }
  });
});
