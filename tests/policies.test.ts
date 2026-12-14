import { describe, expect, it } from "vitest";
import { policyUrl, SHAR_COMMENT_TERMS } from "../src/policies";

describe("SHAR_COMMENT_TERMS", () => {
  it("names the comments terms' slug", () => {
    expect(SHAR_COMMENT_TERMS).toBe("shar-comment-terms");
  });
});

describe("policyUrl", () => {
  it("prefixes the default locale and keeps the trailing slash", () => {
    expect(policyUrl("zh-hans", "shar-comment-terms")).toBe(
      "/zh-hans/policies/shar-comment-terms/",
    );
  });

  it("keeps a non-default locale's prefix", () => {
    expect(policyUrl("en", "shar-comment-terms")).toBe(
      "/en/policies/shar-comment-terms/",
    );
  });
});
