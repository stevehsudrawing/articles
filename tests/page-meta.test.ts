import { describe, expect, it } from "vitest";
import { documentMeta } from "../src/page-meta";

describe("documentMeta", () => {
  it("shows an unversioned same-language document's date alone", () => {
    expect(
      documentMeta(
        "en",
        { effectiveDate: "2026-12-20", sourceLocale: "en" },
        "/articles/en/licenses/example/",
      ),
    ).toEqual([
      {
        icon: "eventAvailable",
        label: "Effective date",
        values: [{ label: "2026-12-20" }],
      },
    ]);
  });

  it("shows a versioned translation's date and its governing source", () => {
    expect(
      documentMeta(
        "en",
        {
          version: "1.0",
          effectiveDate: "2026-11-22",
          sourceLocale: "zh-hant",
        },
        "/articles/zh-hant/licenses/example/",
      ),
    ).toEqual([
      {
        icon: "eventAvailable",
        label: "Effective date",
        values: [{ label: "v1.0 · 2026-11-22" }],
      },
      {
        icon: "language",
        label: "Source text",
        values: [
          {
            label: "中文 (繁體)",
            href: "/articles/zh-hant/licenses/example/",
            lang: "zh-Hant",
          },
        ],
      },
    ]);
  });

  it("names the source in the reader's language", () => {
    expect(
      documentMeta(
        "zh-hans",
        { effectiveDate: "2026-11-22", sourceLocale: "en" },
        "/articles/en/licenses/example/",
      ),
    ).toEqual([
      {
        icon: "eventAvailable",
        label: "生效日期",
        values: [{ label: "2026-11-22" }],
      },
      {
        icon: "language",
        label: "原文",
        values: [
          {
            label: "English",
            href: "/articles/en/licenses/example/",
            lang: "en",
          },
        ],
      },
    ]);
  });

  it("omits the source group when the reader's locale is the source locale", () => {
    expect(
      documentMeta(
        "zh-hant",
        {
          version: "2.0",
          effectiveDate: "2026-12-25",
          sourceLocale: "zh-hant",
        },
        "/articles/zh-hant/licenses/example/",
      ),
    ).toEqual([
      {
        icon: "eventAvailable",
        label: "生效日期",
        values: [{ label: "v2.0 · 2026-12-25" }],
      },
    ]);
  });
});
