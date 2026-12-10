import { describe, expect, it } from "vitest";
import { ICONS } from "../src/icons";
import { LINK_GLYPHS, linkKind } from "../src/links";

describe("linkKind", () => {
  it("classifies the sub-site's own pages as internal", () => {
    for (const href of [
      "/articles",
      "/articles/2026-01-01-foo/",
      "#tools",
      "relative/path",
      "../up",
      "",
      "https://stevehsu.link/articles",
      "http://stevehsu.link/articles/x",
      "//stevehsu.link/articles",
      "https://stevehsu.link/articles?page=2",
    ]) {
      expect(linkKind(href), href).toBe("internal");
    }
  });

  it("classifies the same site's other pages as static", () => {
    for (const href of [
      "https://stevehsu.link",
      "https://stevehsu.link/",
      "https://stevehsu.link/about",
      "http://stevehsu.link",
      "//stevehsu.link/images/a.webp",
      "/articles-notes",
      "/images/a.webp",
    ]) {
      expect(linkKind(href), href).toBe("static");
    }
  });

  it("classifies another host as external", () => {
    for (const href of [
      "https://www.deviantart.com/name",
      "https://www.pixiv.net/x",
      "HTTP://EXAMPLE.COM",
      "//example.com/x",
      "https://stevehsu.link.example.com/x",
    ]) {
      expect(linkKind(href), href).toBe("external");
    }
  });

  it("classifies a mailto link as email, in either case", () => {
    expect(linkKind("mailto:stevehsudrawing@outlook.com")).toBe("email");
    expect(linkKind("MAILTO:a@b.c")).toBe("email");
  });

  it("leaves a scheme it does not navigate with as other", () => {
    for (const href of [
      "tel:+1",
      "data:text/plain,hi",
      "javascript:void(0)",
      "https://",
    ]) {
      expect(linkKind(href), href).toBe("other");
    }
  });

  it("never throws, and answers with a kind, for a hostile value", () => {
    const kinds = ["internal", "static", "external", "email", "other"];
    for (const href of ["http://[", "%zz", ":", "//", "\\\\"]) {
      expect(kinds).toContain(linkKind(href));
    }
  });
});

describe("LINK_GLYPHS", () => {
  it("marks the destinations a reader leaves the page for", () => {
    expect(LINK_GLYPHS.static).toBe(ICONS.arrowOutward);
    expect(LINK_GLYPHS.external).toBe(ICONS.arrowOutward);
    expect(LINK_GLYPHS.email).toBe(ICONS.mail);
  });

  it("leaves the site's own pages unmarked", () => {
    expect(LINK_GLYPHS.internal).toBeUndefined();
    expect(LINK_GLYPHS.other).toBeUndefined();
  });
});
