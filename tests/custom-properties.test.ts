import { readdirSync, readFileSync } from "node:fs";
import { extname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The tree the scan walks. `public/` serves no stylesheet and names no custom
 * property, so `src/` is the whole surface.
 */
const SOURCE_ROOT = fileURLToPath(new URL("../src", import.meta.url));

/**
 * Extensions that can declare or read a custom property: the two stylesheet
 * kinds, the component that inlines one, and the script that can hand a name to
 * `setProperty`.
 */
const SCANNED = new Set([".astro", ".css", ".scss", ".ts"]);

/**
 * The prefixes a source file may use: ours, and the names Bootstrap declares
 * and we only fill.
 */
const ALLOWED = ["--shar-", "--bs-"];

/**
 * The three places a custom property can appear, each capturing the name alone.
 * A bare `--name` pattern would also flag a BEM modifier (`.article-figure--left`)
 * and prose that quotes a name, so a declaration, a `var()` read and the
 * property API are matched instead.
 */
const POSITIONS = [
  /(?<![\w-])--([a-zA-Z][\w-]*)\s*:/g,
  /var\(\s*--([a-zA-Z][\w-]*)/g,
  /(?:get|set)Property(?:Value)?\(\s*["']--([a-zA-Z][\w-]*)/g,
];

/**
 * Collects every scannable file under `root`, recursively.
 *
 * @param root - Absolute directory to walk.
 * @returns Absolute file paths, sorted, so the report order is stable.
 */
function scannableFiles(root: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const path = join(root, entry.name);
    if (entry.isDirectory()) files.push(...scannableFiles(path));
    else if (SCANNED.has(extname(entry.name))) files.push(path);
  }
  return files.sort();
}

/**
 * Finds the custom properties in `source` whose prefix the repository does not
 * own.
 *
 * @param source - One file's text.
 * @returns Each offending name as `line:name`, in source order.
 */
function foreignProperties(source: string): string[] {
  const foreign: string[] = [];
  for (const pattern of POSITIONS) {
    for (const match of source.matchAll(pattern)) {
      const name = `--${match[1]}`;
      if (ALLOWED.some((prefix) => name.startsWith(prefix))) continue;
      const line = source.slice(0, match.index ?? 0).split("\n").length;
      foreign.push(`${line}:${name}`);
    }
  }
  return foreign;
}

/**
 * A scanned file as `src/<path>`, the path a failure names.
 *
 * @param file - Absolute path inside `SOURCE_ROOT`.
 * @returns The repository-relative path with forward slashes.
 */
function reportPath(file: string): string {
  return `src/${file
    .slice(SOURCE_ROOT.length + 1)
    .split(sep)
    .join("/")}`;
}

describe("the repository's custom properties", () => {
  it("scans the source, so a clean result means something", () => {
    expect(scannableFiles(SOURCE_ROOT).length).toBeGreaterThan(20);
  });

  it("carries --shar- or --bs- and nothing else", () => {
    const foreign = scannableFiles(SOURCE_ROOT).flatMap((file) =>
      foreignProperties(readFileSync(file, "utf8")).map(
        (entry) => `${reportPath(file)}:${entry}`,
      ),
    );

    expect(foreign).toEqual([]);
  });
});
