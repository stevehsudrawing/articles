import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as sass from "sass";
import { describe, expect, it } from "vitest";
import { fontFaceRules } from "../build/giscus-theme-plugin";

/**
 * The giscus theme variables shared by both themes: syntax roles, buttons and
 * the surface, text, border and accent roles.
 */
const SHARED_VARIABLES = [
  // syntax
  "color-prettylights-syntax-comment",
  "color-prettylights-syntax-constant",
  "color-prettylights-syntax-entity",
  "color-prettylights-syntax-storage-modifier-import",
  "color-prettylights-syntax-entity-tag",
  "color-prettylights-syntax-keyword",
  "color-prettylights-syntax-string",
  "color-prettylights-syntax-variable",
  "color-prettylights-syntax-brackethighlighter-unmatched",
  "color-prettylights-syntax-invalid-illegal-text",
  "color-prettylights-syntax-invalid-illegal-bg",
  "color-prettylights-syntax-carriage-return-text",
  "color-prettylights-syntax-carriage-return-bg",
  "color-prettylights-syntax-string-regexp",
  "color-prettylights-syntax-markup-list",
  "color-prettylights-syntax-markup-heading",
  "color-prettylights-syntax-markup-italic",
  "color-prettylights-syntax-markup-bold",
  "color-prettylights-syntax-markup-deleted-text",
  "color-prettylights-syntax-markup-deleted-bg",
  "color-prettylights-syntax-markup-inserted-text",
  "color-prettylights-syntax-markup-inserted-bg",
  "color-prettylights-syntax-markup-changed-text",
  "color-prettylights-syntax-markup-changed-bg",
  "color-prettylights-syntax-markup-ignored-text",
  "color-prettylights-syntax-markup-ignored-bg",
  "color-prettylights-syntax-meta-diff-range",
  "color-prettylights-syntax-brackethighlighter-angle",
  "color-prettylights-syntax-sublimelinter-gutter-mark",
  "color-prettylights-syntax-constant-other-reference-link",
  // buttons
  "color-btn-text",
  "color-btn-bg",
  "color-btn-border",
  "color-btn-shadow",
  "color-btn-inset-shadow",
  "color-btn-hover-bg",
  "color-btn-hover-border",
  "color-btn-active-bg",
  "color-btn-active-border",
  "color-btn-selected-bg",
  "color-btn-primary-text",
  "color-btn-primary-bg",
  "color-btn-primary-border",
  "color-btn-primary-shadow",
  "color-btn-primary-inset-shadow",
  "color-btn-primary-hover-bg",
  "color-btn-primary-hover-border",
  "color-btn-primary-selected-bg",
  "color-btn-primary-selected-shadow",
  "color-btn-primary-disabled-text",
  "color-btn-primary-disabled-bg",
  "color-btn-primary-disabled-border",
  // surfaces, text, borders and states
  "color-action-list-item-default-hover-bg",
  "color-segmented-control-bg",
  "color-segmented-control-button-bg",
  "color-segmented-control-button-selected-border",
  "color-fg-default",
  "color-fg-muted",
  "color-fg-subtle",
  "color-canvas-default",
  "color-canvas-overlay",
  "color-canvas-inset",
  "color-canvas-subtle",
  "color-border-default",
  "color-border-muted",
  "color-neutral-muted",
  "color-accent-fg",
  "color-accent-emphasis",
  "color-accent-muted",
  "color-accent-subtle",
  "color-success-fg",
  "color-attention-fg",
  "color-attention-muted",
  "color-attention-subtle",
  "color-danger-fg",
  "color-danger-muted",
  "color-danger-subtle",
  "color-primer-shadow-inset",
  "color-social-reaction-bg-hover",
  "color-social-reaction-bg-reacted-hover",
];

/** The theme-specific scale variables and the loading image suffix. */
const THEMES = {
  light: {
    entry: "light.scss",
    scale: ["color-scale-gray-1", "color-scale-blue-1"],
    images: ["progressive-disclosure-line.svg", "mona-loading-default.gif"],
    selection: "*::selection{background:#318700;color:#fff}",
    codeSelection:
      "pre::selection,pre ::selection{background:hsl(230,1%,90%);color:inherit}",
  },
  dark: {
    entry: "dark.scss",
    scale: ["color-scale-gray-7", "color-scale-blue-8"],
    images: ["progressive-disclosure-line-dark.svg", "mona-loading-dark.gif"],
    selection: "*::selection{background:#49bf00;color:#000}",
    codeSelection:
      "pre::selection,pre ::selection{background:hsl(220,13%,28%);color:inherit}",
  },
} as const;

/**
 * Compiles one theme entry to CSS.
 *
 * @param entry - The entry file name under `src/styles/giscus/`.
 * @returns The compiled CSS.
 */
function compile(entry: string): string {
  return sass.compile(
    fileURLToPath(new URL(`../src/styles/giscus/${entry}`, import.meta.url)),
    {
      style: "compressed",
      charset: false,
      loadPaths: [fileURLToPath(new URL("../node_modules", import.meta.url))],
      silenceDeprecations: [
        "import",
        "global-builtin",
        "color-functions",
        "if-function",
      ],
    },
  ).css;
}

describe.each(["light", "dark"] as const)("the %s giscus theme", (theme) => {
  const spec = THEMES[theme];
  const css = compile(spec.entry);

  it("starts its output with the main rule", () => {
    expect(css.startsWith("main{")).toBe(true);
  });

  it("sets every giscus theme variable", () => {
    for (const name of [...SHARED_VARIABLES, ...spec.scale]) {
      expect(css).toContain(`--${name}:`);
    }
    expect(css.match(/--color-[a-z0-9-]+:/g)?.length).toBe(82);
  });

  it("resolves every value, without a reference to a page token", () => {
    expect(css).not.toContain("var(--shar-");
    expect(css).not.toContain("var(--bs-");
  });

  it("carries both loading-image rules", () => {
    expect(css).toContain("main .pagination-loader-container");
    expect(css).toContain("main .gsc-loading-image");
    for (const image of spec.images) expect(css).toContain(image);
  });

  it("sets both giscus font families from the site stacks", () => {
    expect(css).toContain("--font-family-sans:");
    expect(css).toContain("--font-family-monospace:");
    expect(css).not.toContain("font-family-serif");
    const sans = css.match(/--font-family-sans:\s*([^;]*)/)?.[1]?.trim() ?? "";
    const mono =
      css.match(/--font-family-monospace:\s*([^;]*)/)?.[1]?.trim() ?? "";
    expect(sans.startsWith('"Inter Variable",')).toBe(true);
    expect(mono.startsWith('"Roboto Mono Variable",')).toBe(true);
  });

  it("selects the CJK stack from the iframe language", () => {
    const root = css.match(/(?:^|[}])html\{([^}]*)\}/)?.[1] ?? "";
    const hans = css.match(/html:lang\(zh-CN\)\{([^}]*)\}/)?.[1] ?? "";
    const hant =
      css.match(/html:lang\(zh-TW\),html:lang\(zh-HK\)\{([^}]*)\}/)?.[1] ?? "";
    expect(root).toContain("Sarasa Gothic J");
    expect(root).not.toContain(":lang");
    expect(hans).toContain("PingFang SC");
    expect(hans).toContain("Sarasa Gothic J");
    expect(hant).toContain("PingFang TC");
    expect(hant).toContain("Sarasa Gothic J");
  });

  it("colors text selections and code-block selections from the site roles", () => {
    const selection = css.indexOf(spec.selection);
    const codeSelection = css.indexOf(spec.codeSelection);
    const corners = css.indexOf(
      "*,*::before,*::after{border-radius:0 !important}",
    );
    expect(selection).toBeGreaterThan(css.indexOf("html:lang(zh-CN)"));
    expect(codeSelection).toBeGreaterThan(selection);
    expect(corners).toBeGreaterThan(codeSelection);
  });

  it("squares every corner with a universal important rule", () => {
    expect(
      css.endsWith("*,*::before,*::after{border-radius:0 !important}"),
    ).toBe(true);
  });
});

describe("the giscus theme tokens", () => {
  it("reads both themes from the shared palette and syntax partials", () => {
    const tokens = readFileSync(
      fileURLToPath(
        new URL("../src/styles/giscus/_tokens.scss", import.meta.url),
      ),
      "utf8",
    );
    expect(tokens).toContain('@import "../palette"');
    expect(tokens).toContain('@import "../syntax"');
    expect(tokens).toContain("$giscus-light");
    expect(tokens).toContain("$giscus-dark");
  });
});

describe("fontFaceRules", () => {
  it("keeps only the @font-face blocks, in order", () => {
    const css =
      "main{color:red}@font-face{font-family:One;src:url(/one.woff2)}" +
      "a{color:blue}@font-face{font-family:Two;src:url(/two.woff2)}";
    expect(fontFaceRules(css)).toBe(
      "@font-face{font-family:One;src:url(/one.woff2)}" +
        "@font-face{font-family:Two;src:url(/two.woff2)}",
    );
  });

  it("returns the empty string when the stylesheet has none", () => {
    expect(fontFaceRules("main{color:red}a{color:blue}")).toBe("");
  });
});
