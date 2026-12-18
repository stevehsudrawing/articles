import { readdirSync, readFileSync } from "node:fs";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "acorn";
import { describe, expect, it } from "vitest";

/** The source tree scanned for Astro components with verbatim scripts. */
const SOURCE_ROOT = fileURLToPath(new URL("../src", import.meta.url));

/**
 * A `<script>` element with its attributes and body. The closing tag is safe
 * because the verbatim scripts here contain no literal `</script>`.
 */
const SCRIPT = /<script\b([^>]*)>([\s\S]*?)<\/script>/g;

/** The attribute that marks a script the build ships verbatim. */
const VERBATIM = /\bis:inline\b/;

/**
 * Every `.astro` file under `root`, recursively.
 *
 * @param root - Absolute directory to walk.
 * @returns Absolute file paths, sorted for a stable report.
 */
function astroFiles(root: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) files.push(...astroFiles(path));
    else if (extname(entry.name) === ".astro") files.push(path);
  }
  return files.sort();
}

/**
 * The verbatim inline scripts in one component.
 *
 * @param source - An `.astro` file's text.
 * @returns Each script body together with the line it starts on.
 */
function verbatimScripts(source: string): { line: number; body: string }[] {
  return [...source.matchAll(SCRIPT)]
    .filter((match) => VERBATIM.test(match[1]))
    .map((match) => ({
      line: source.slice(0, match.index ?? 0).split("\n").length,
      body: match[2],
    }));
}

/**
 * A path relative to `src/`, for a failure that names the file.
 *
 * @param file - An absolute path inside `SOURCE_ROOT`.
 * @returns The repository-relative path with forward slashes.
 */
function reportPath(file: string): string {
  return `src/${file
    .slice(SOURCE_ROOT.length + 1)
    .split(sep)
    .join("/")}`;
}

describe("the verbatim inline scripts", () => {
  const scripts = astroFiles(SOURCE_ROOT).flatMap((file) =>
    verbatimScripts(readFileSync(file, "utf8")).map((script) => ({
      ...script,
      file: reportPath(file),
    })),
  );

  it("scans the components, so a clean result means something", () => {
    expect(scripts.length).toBeGreaterThanOrEqual(4);
  });

  it("parse as ECMAScript 2023", () => {
    const failures = scripts.flatMap(({ file, line, body }) => {
      try {
        parse(body, { ecmaVersion: 2023, sourceType: "script" });
        return [];
      } catch (error) {
        return [
          `${file}:${line}: ${error instanceof Error ? error.message : String(error)}`,
        ];
      }
    });

    expect(failures).toEqual([]);
  });
});
