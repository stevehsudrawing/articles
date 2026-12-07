import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import spelling from "./spelling-variants.json";

/** The repository root, one level above `tests/`. */
const ROOT = fileURLToPath(new URL("..", import.meta.url));

/**
 * A British form and its United States form. Each key is the shortest text
 * every inflection of the word carries, so `colour` covers `colours`,
 * `coloured` and `recoloured` in one row. An `-ise` verb takes three rows -
 * the verb, its `-ising` form and its `-isation` noun - because neither
 * inflection contains the other. The list is curated rather than exhaustive: a
 * dictionary would flag identifiers and proper nouns, and the drift this
 * guards against is the project's own. The vocabulary is data in
 * `spelling-variants.json`, because it has a second reader outside this
 * repository, which runs the same list over the trees no repository test can
 * reach.
 */
export const VARIANTS: ReadonlyArray<readonly [string, string]> =
  Object.entries(spelling.variants);

/** The rows, longest key first, so a word takes the most specific one. */
const ROWS = [...VARIANTS].sort((a, b) => b[0].length - a[0].length);

/**
 * Words that carry a listed form but are spelled the same in both variants.
 * `programmed` and `programmer` contain `programme`, `greyhound` contains
 * `grey`, and `analyses` is the noun's plural in both - the verb's third
 * person, which is the one form the two disagree on, does not turn up in this
 * project's prose. `labelledby` is here because the spelling is WAI-ARIA's own:
 * the attribute is `aria-labelledby`, and no stylesheet or script may rename
 * it.
 */
const KEEP = new Set(spelling.keep);

/**
 * Repository-relative paths the walk leaves alone: generated output, the
 * installed tree, the lockfile (other people's package names and descriptions),
 * a third party's verbatim license text, and the two files that name every
 * variant on purpose - this test and the vocabulary it reads.
 */
const SKIPPED: readonly string[] = [
  ".astro/",
  ".git/",
  "dist/",
  "node_modules/",
  "pnpm-lock.yaml",
  "public/licenses/",
  "tests/spelling-variants.json",
  "tests/spelling.test.ts",
];

/** The extensions read as text. */
const TEXT_EXTENSIONS = new Set([
  ".astro",
  ".css",
  ".html",
  ".js",
  ".json",
  ".md",
  ".mdx",
  ".mjs",
  ".sh",
  ".ts",
  ".txt",
  ".vue",
  ".yaml",
  ".yml",
]);

/** One listed form found in a file, and the word it should have been. */
type Hit = {
  /** The path, relative to the repository root, with `/` separators. */
  file: string;
  /** The 1-based line number. */
  line: number;
  /** The whole word the form was found in. */
  word: string;
  /** The same word, rewritten. */
  suggestion: string;
};

/**
 * Whether a file's name marks it as text this check reads. A dotfile carries no
 * extension of its own, so it counts as text; a name without any dot, such as a
 * husky hook, does not.
 *
 * @param name - The file's own name, without its directory.
 * @returns True when the file is read as text.
 */
function isText(name: string): boolean {
  const lastDot = name.lastIndexOf(".");
  if (lastDot === -1) {
    return false;
  }
  if (lastDot === 0 && !name.includes(".", 1)) {
    return true;
  }
  return TEXT_EXTENSIONS.has(name.slice(lastDot));
}

/**
 * Whether a path can carry Markdown, whose code spans and fences are data.
 *
 * @param file - The repository-relative path.
 * @returns True for a `.md` or `.mdx` file.
 */
function isMarkdown(file: string): boolean {
  return file.endsWith(".md") || file.endsWith(".mdx");
}

/** An open fence: its marker character and the length of the run. */
type Fence = {
  /** The marker, a backtick or a tilde. */
  character: string;
  /** The number of marks that opened the block. */
  length: number;
};

/**
 * The opening of a fenced block: a run of three or more marks, then the rest
 * of the line, which carries the info string on an opener or the spaces after
 * a closer.
 */
const FENCE = /^\s*(`{3,}|~{3,})(.*)$/;

/**
 * Every text file under a directory, as sorted repository-relative paths.
 *
 * @param directory - Where to start; the repository root by default.
 * @returns The paths, `/`-separated and sorted, so a failure reads the same
 *   way twice.
 */
function textFiles(directory = ROOT): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    const relativePath = relative(ROOT, path).split(sep).join("/");
    const skipped = SKIPPED.some(
      (skip) => relativePath === skip || relativePath.startsWith(skip),
    );
    if (skipped) {
      continue;
    }
    if (entry.isDirectory()) {
      found.push(...textFiles(path));
    } else if (entry.isFile() && isText(entry.name)) {
      found.push(relativePath);
    }
  }
  return found.sort();
}

/**
 * Rewrites a matched word, keeping an initial or a full capital.
 *
 * @param word - The matched word.
 * @param uk - The British form inside it.
 * @param us - The United States form to write instead.
 * @returns The word as it should read.
 */
function rewrite(word: string, uk: string, us: string): string {
  return word.replace(new RegExp(uk, "gi"), (hit) => {
    if (hit === hit.toUpperCase()) {
      return us.toUpperCase();
    }
    return hit[0] === hit[0].toUpperCase()
      ? us[0].toUpperCase() + us.slice(1)
      : us;
  });
}

/**
 * Every listed form in a text, in the order the text carries them. A word is
 * reported once, against the longest key it contains: `centred` is a row of its
 * own, and the `centre` row must not rewrite it to `centerd`. A fenced block or
 * an inline code span in a Markdown file is data, not usage, and is left alone.
 *
 * @param file - The path a report names.
 * @param text - The text to read.
 * @returns One entry per word found.
 */
function findVariants(file: string, text: string): Hit[] {
  const hits: Hit[] = [];
  const markdown = isMarkdown(file);
  let fence: Fence | null = null;
  text.split(/\r?\n/).forEach((line, index) => {
    const marker = markdown ? FENCE.exec(line) : null;
    if (fence) {
      if (
        marker &&
        marker[1][0] === fence.character &&
        marker[1].length >= fence.length &&
        marker[2].trim() === ""
      ) {
        fence = null;
      }
      return;
    }
    if (marker) {
      fence = { character: marker[1][0], length: marker[1].length };
      return;
    }
    const prose = markdown
      ? line.replace(/(`+)[\s\S]*?\1/g, (span) => " ".repeat(span.length))
      : line;
    for (const match of prose.matchAll(/\w+/g)) {
      const word = match[0];
      const lower = word.toLowerCase();
      if (KEEP.has(lower)) {
        continue;
      }
      const row = ROWS.find(([uk]) => lower.includes(uk));
      if (!row) {
        continue;
      }
      hits.push({
        file,
        line: index + 1,
        word,
        suggestion: rewrite(word, row[0], row[1]),
      });
    }
  });
  return hits;
}

/**
 * The one-line form a failure reports.
 *
 * @param hit - The entry to write.
 * @returns `file:line word -> suggestion`.
 */
function describeHit(hit: Hit): string {
  return `${hit.file}:${hit.line} ${hit.word} -> ${hit.suggestion}`;
}

describe("isText", () => {
  it("reads a dotfile and a named extension, and skips the rest", () => {
    expect(isText(".editorconfig")).toBe(true);
    expect(isText("astro.config.mjs")).toBe(true);
    expect(isText("pre-commit")).toBe(false);
    expect(isText("logo.png")).toBe(false);
  });
});

describe("findVariants", () => {
  it("finds an inflection, a prefix and an initial capital", () => {
    const found = findVariants(
      "sample.md",
      "colour Colours recoloured colouring",
    );

    expect(found.map((hit) => hit.suggestion)).toEqual([
      "color",
      "Colors",
      "recolored",
      "coloring",
    ]);
    expect(found[0]).toMatchObject({
      file: "sample.md",
      line: 1,
      word: "colour",
    });
  });

  it("leaves the United States spelling alone", () => {
    expect(findVariants("sample.md", "color colors colored coloring")).toEqual(
      [],
    );
  });

  it("rewrites a word against the longest form it contains", () => {
    const found = findVariants("sample.md", "the centred panel and the centre");

    expect(found.map((hit) => hit.suggestion)).toEqual(["centered", "center"]);
  });

  it("does not flag a word that only looks like a listed form", () => {
    const text = "analysis analyst promise revised surprise";

    expect(findVariants("sample.md", text)).toEqual([]);
  });

  it("leaves a word the two variants spell the same way", () => {
    const text = "a programmer programmed analyses greyhound";

    expect(findVariants("sample.md", text)).toEqual([]);
  });

  it("reports the line each form sits on", () => {
    const found = findVariants("sample.md", "clean\nbehaviour\nclean");

    expect(found.map((hit) => hit.line)).toEqual([2]);
  });
});

describe("findVariants in Markdown", () => {
  it("leaves a fenced block alone and resumes after it", () => {
    const text =
      "prose\n\n```plaintext\ncolour from contrast\n```\n\nthe colour of the page";

    expect(findVariants("sample.md", text).map((hit) => hit.line)).toEqual([7]);
  });

  it("leaves a tilde fence alone", () => {
    expect(findVariants("sample.mdx", "~~~\ncolour\n~~~\n")).toEqual([]);
  });

  it("keeps a different marker inside a fence", () => {
    const text = "```\ncolour\n~~~\ncolour\n```\n";

    expect(findVariants("sample.md", text)).toEqual([]);
  });

  it("keeps a shorter run inside a longer fence", () => {
    const text = "````\n```\ncolour\n```\n````\n";

    expect(findVariants("sample.md", text)).toEqual([]);
  });

  it("does not close on a run with trailing text", () => {
    const text = "```\ncolour\n``` x\ncolour\n```\n";

    expect(findVariants("sample.md", text)).toEqual([]);
  });

  it("leaves an inline code span alone", () => {
    const text = "the commit `03-header-colour-from-contrast` landed";

    expect(findVariants("sample.mdx", text)).toEqual([]);
  });

  it("reads a double-backtick span as one span", () => {
    expect(findVariants("sample.md", "``a `colour` b``")).toEqual([]);
  });

  it("still reports prose beside a code span", () => {
    const found = findVariants("sample.md", "the colour of `color`");

    expect(found.map((hit) => hit.word)).toEqual(["colour"]);
  });

  it("reads a code file's backtick as a template literal", () => {
    const found = findVariants("sample.ts", "const label = `the colour`;");

    expect(found.map((hit) => hit.word)).toEqual(["colour"]);
  });
});

describe("the repository's text", () => {
  it("is written in English (United States)", () => {
    const report = textFiles()
      .flatMap((file) =>
        findVariants(file, readFileSync(join(ROOT, file), "utf8")),
      )
      .map(describeHit)
      .join("\n");

    expect(report).toBe("");
  });
});
