import { fileURLToPath } from "node:url";
import * as sass from "sass";
import { describe, expect, it } from "vitest";

/**
 * Compiles the site font sheet to CSS.
 *
 * @returns The compiled CSS.
 */
function compile(): string {
  return sass.compile(
    fileURLToPath(new URL("../src/styles/fonts.scss", import.meta.url)),
    {
      style: "expanded",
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

describe("the site font tokens", () => {
  const css = compile();

  it("keeps the Latin serif families quoted", () => {
    expect(css).toContain(
      '--shar-font-serif-en: "Source Serif 4 Variable", "Source Serif 4", Georgia, "Times New Roman";',
    );
  });

  it("leaves the generic system families unquoted", () => {
    expect(css).toContain("--shar-font-serif-system: ui-serif, serif;");
  });
});
