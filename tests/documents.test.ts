import { describe, expect, it } from "vitest";
import { documentSlug, documentStamp, type Document } from "../src/documents";

describe("documentSlug", () => {
  it("returns the folder before the locale", () => {
    expect(documentSlug({ id: "shar-comment-terms/zh-hans" } as Document)).toBe(
      "shar-comment-terms",
    );
  });
});

describe("documentStamp", () => {
  it("prints the version and the effective date when there is a version", () => {
    expect(documentStamp({ version: "1.0", effectiveDate: "2026-11-22" })).toBe(
      "v1.0 · 2026-11-22",
    );
  });

  it("prints the effective date alone when the document has no version", () => {
    expect(documentStamp({ effectiveDate: "2026-11-22" })).toBe("2026-11-22");
  });
});
