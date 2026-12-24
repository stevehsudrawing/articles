import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  matchesThemeScript,
  rewriteBuiltPages,
  rewritePageHtml,
  selectThemeEntry,
  themeScriptUrlPath,
} from "../build/render-blocking-theme";

const THEME_PATH = "/articles/_astro/Base.astro_astro_type_script_index_0.js";
const THEME_TAG = `<script type="module" src="${THEME_PATH}"></script>`;

/** Roots created by one test, removed after it finishes. */
const temporaryRoots: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryRoots
      .splice(0)
      .map((root) => rm(root, { recursive: true, force: true })),
  );
});

/**
 * Creates an HTML fixture tree under a fresh temporary directory.
 *
 * @param files - Output-relative paths and their file contents.
 * @returns The temporary directory's absolute path.
 */
async function fixture(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "shar-theme-"));
  temporaryRoots.push(root);
  for (const [path, html] of Object.entries(files)) {
    const target = join(root, ...path.split("/"));
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, html, "utf8");
  }
  return root;
}

/**
 * Wraps one theme script in a complete generated-document shell.
 *
 * @param head - Extra markup placed in the head before the script.
 * @returns A complete HTML document with one theme script.
 */
function themedPage(head = ""): string {
  return `<!doctype html><html lang="zh-Hans"><head>${head}<script type="module" src="${THEME_PATH}"></script></head><body></body></html>`;
}

describe("selectThemeEntry", () => {
  const source = "C:\\site\\src\\scripts\\theme.ts";

  it("finds the client entry by its constituent module, not its facade", () => {
    const bundle = {
      "assets/theme.css": {
        type: "asset",
        fileName: "_astro/theme.css",
      },
      "chunks/Base_server.mjs": {
        type: "chunk",
        isEntry: false,
        fileName: "chunks/Base_server.mjs",
        moduleIds: ["C:/site/src/layouts/Base.astro", source],
      },
      "chunks/preferences.mjs": {
        type: "chunk",
        isEntry: false,
        fileName: "chunks/preferences.mjs",
        moduleIds: ["C:/site/src/scripts/preferences.ts", source],
      },
      "chunks/Base_astro.js": {
        type: "chunk",
        isEntry: true,
        fileName: "_astro/Base.astro_astro_type_script_index_0.js",
        moduleIds: [
          "C:/site/src/layouts/Base.astro?astro&type=script&index=0&lang.ts",
          source,
        ],
      },
    };
    expect(selectThemeEntry(bundle, source)).toBe(
      "_astro/Base.astro_astro_type_script_index_0.js",
    );
  });

  it("matches only the exact source path", () => {
    const bundle = {
      "other.js": {
        type: "chunk",
        isEntry: true,
        fileName: "other.js",
        moduleIds: ["C:/site/src/scripts/theme-extra.ts"],
      },
    };
    expect(() => selectThemeEntry(bundle, source)).toThrow(
      "no client entry chunk contains",
    );
  });

  it("rejects an ambiguous client build", () => {
    const chunk = (fileName: string) => ({
      type: "chunk",
      isEntry: true,
      fileName,
      moduleIds: [source],
    });
    const bundle = { one: chunk("one.js"), two: chunk("two.js") };
    expect(() => selectThemeEntry(bundle, source)).toThrow(
      "expected one client entry",
    );
  });
});

describe("theme script URLs", () => {
  it("builds the pathname under a base with or without a trailing slash", () => {
    expect(themeScriptUrlPath("/articles/", "_astro/theme.js")).toBe(
      "/articles/_astro/theme.js",
    );
    expect(themeScriptUrlPath("/articles", "_astro/theme.js")).toBe(
      "/articles/_astro/theme.js",
    );
    expect(themeScriptUrlPath("/", "_astro/theme.js")).toBe("/_astro/theme.js");
  });

  it("compares pathnames and ignores only query or fragment", () => {
    expect(matchesThemeScript(THEME_PATH, THEME_PATH)).toBe(true);
    expect(matchesThemeScript(`${THEME_PATH}?v=1#top`, THEME_PATH)).toBe(true);
    expect(matchesThemeScript(`${THEME_PATH}.map`, THEME_PATH)).toBe(false);
    expect(matchesThemeScript("/_astro/Base.astro.js", THEME_PATH)).toBe(false);
    expect(matchesThemeScript("/other/_astro/Base.astro.js", THEME_PATH)).toBe(
      false,
    );
    expect(matchesThemeScript("http://[", THEME_PATH)).toBe(false);
  });
});

describe("rewritePageHtml", () => {
  it("marks the matching module tag without changing its other attributes", () => {
    const html = `<!doctype html><html><head><script data-label="a > b" src="${THEME_PATH}?v=1#top" type="module"></script><script type="module" src="/articles/_astro/preferences.js"></script></head><body><p>a < b</p></body></html>`;
    const result = rewritePageHtml(html, THEME_PATH, "zh-hans/index.html");
    expect(result.outcome).toBe("rewritten");
    expect(result.html).toBe(
      `<!doctype html><html><head><script data-label="a > b" src="${THEME_PATH}?v=1#top" type="module" blocking="render"></script><script type="module" src="/articles/_astro/preferences.js"></script></head><body><p>a < b</p></body></html>`,
    );
  });

  it("leaves nonmatching URLs and commented tags untouched", () => {
    const html = `<!doctype html><html><head><!-- ${THEME_TAG} --><script src="${THEME_PATH}.map"></script><script src="/other${THEME_PATH}"></script></head><body></body></html>`;
    expect(() => rewritePageHtml(html, THEME_PATH, "page.html")).toThrow(
      "has no script tag",
    );
  });

  it("ignores fake tags inside a real script body", () => {
    const html = `<html><head><script>const fake = '<script src="${THEME_PATH}">';</script>${THEME_TAG}</head><body></body></html>`;
    const result = rewritePageHtml(html, THEME_PATH, "page.html");
    expect(result.outcome).toBe("rewritten");
    expect(result.html).toContain(
      `<script type="module" src="${THEME_PATH}" blocking="render"></script>`,
    );
    expect(result.html).toContain(
      `const fake = '<script src="${THEME_PATH}">';`,
    );
  });

  it.each([
    [
      "boolean blocking",
      '<script type="module" src="THEME" blocking></script>',
      'blocking="render"',
    ],
    [
      "empty blocking",
      '<script type="module" blocking="" src="THEME"></script>',
      'blocking="render"',
    ],
    [
      "existing token",
      '<script type="module" src="THEME" blocking="auto"></script>',
      'blocking="auto render"',
    ],
    [
      "trailing whitespace",
      '<script type="module" src="THEME" blocking="auto "></script>',
      'blocking="auto render"',
    ],
    [
      "unquoted token",
      '<script type="module" src="THEME" blocking=auto></script>',
      'blocking="auto render"',
    ],
  ])("adds render to %s", (_name, template, expectedBlocking) => {
    const html = `<html><head>${template.replaceAll("THEME", THEME_PATH)}</head></html>`;
    const result = rewritePageHtml(html, THEME_PATH, "page.html");
    expect(result.outcome).toBe("rewritten");
    expect(result.html).toContain(expectedBlocking);
    expect(result.html.match(/render/g)).toHaveLength(1);
  });

  it.each(["render", "auto render", "auto\t\r\nrender"])(
    "keeps an existing render token once when blocking is %j",
    (value) => {
      const tag = `<script type="module" src="${THEME_PATH}" blocking="${value}"></script>`;
      const html = `<html><head>${tag}</head></html>`;
      expect(rewritePageHtml(html, THEME_PATH, "page.html")).toEqual({
        html,
        outcome: "rewritten",
      });
    },
  );

  it("rewrites a matching tag on the root page as well", () => {
    const result = rewritePageHtml(themedPage(), THEME_PATH, "index.html");
    expect(result.outcome).toBe("rewritten");
    expect(result.html).toContain(' blocking="render"');
  });

  it("leaves only the root chooser and headerless redirects exempt", () => {
    const chooser = `<html><head><script>location.replace("/articles/en/")</script></head><body><a href="/articles/en/">Language</a></body></html>`;
    expect(rewritePageHtml(chooser, THEME_PATH, "index.html")).toEqual({
      html: chooser,
      outcome: "chooser",
    });
    const stub = `<!doctype html><title>Redirecting to /articles/en/</title><meta http-equiv="Refresh" content="0;url=/articles/en/"><meta name="robots" content="noindex"><link rel="canonical" href="https://example.test/articles/en/"><body aria-current="page">Redirecting to /articles/en/</body>`;
    expect(rewritePageHtml(stub, THEME_PATH, "zh-hans/index.html")).toEqual({
      html: stub,
      outcome: "redirect",
    });
  });

  it("does not mistake refresh text in markup-like content for a redirect", () => {
    const fake = `<html><head><!-- <meta http-equiv="refresh"> --><title>&lt;meta http-equiv="refresh"&gt;</title></head><body></body></html>`;
    expect(() => rewritePageHtml(fake, THEME_PATH, "page.html")).toThrow(
      "is neither the root language chooser nor an Astro redirect stub",
    );
    const withRoot = `<html><head><meta http-equiv="refresh" content="0"></head></html>`;
    expect(() => rewritePageHtml(withRoot, THEME_PATH, "page.html")).toThrow(
      "is neither the root language chooser nor an Astro redirect stub",
    );
  });

  it("rejects more than one theme tag in the same page", () => {
    const html = themedPage(THEME_TAG);
    expect(() =>
      rewritePageHtml(html, THEME_PATH, "zh-hans/index.html"),
    ).toThrow("has 2 script tags for");
  });

  it.each([
    [
      "unclosed comment",
      `<html><!-- ${THEME_TAG}</html>`,
      "unterminated HTML comment",
    ],
    [
      "unclosed tag",
      `<html><script src="${THEME_PATH}"`,
      "unterminated HTML opening tag",
    ],
    [
      "unclosed raw body",
      `<html><script>const unfinished = "no closing tag";`,
      "unterminated <script> element",
    ],
    [
      "unclosed quoted value",
      `<html><script src="${THEME_PATH}></script>`,
      "unterminated HTML opening tag",
    ],
  ])("rejects a document with %s", (_name, html, reason) => {
    expect(() =>
      rewritePageHtml(html, THEME_PATH, "zh-hans/index.html"),
    ).toThrow(`render-blocking-theme: zh-hans/index.html: ${reason}`);
  });
});

describe("rewriteBuiltPages", () => {
  const redirect = `<!doctype html><title>Redirecting</title><meta http-equiv="refresh" content="0;url=/articles/en/"><body>Redirecting</body>`;
  const chooser = `<html><head><script>location.replace("/articles/en/")</script></head><body></body></html>`;

  it("validates, rewrites and counts every document, and repeats without drift", async () => {
    const pages = {
      "index.html": chooser,
      "zh-hans/index.html": themedPage(),
      "en/index.html": themedPage().replace(
        THEME_TAG,
        `<script src="${THEME_PATH}" type="module" blocking></script>`,
      ),
      "en/tag/gone/index.html": redirect,
      "404.html": themedPage(),
    };
    const root = await fixture(pages);
    const first = await rewriteBuiltPages(root, THEME_PATH);
    expect(first).toEqual({ rewritten: 3, redirects: 1, chooser: 1 });
    expect(await readFile(join(root, "index.html"), "utf8")).toBe(chooser);
    expect(await readFile(join(root, "en/tag/gone/index.html"), "utf8")).toBe(
      redirect,
    );
    expect(await readFile(join(root, "zh-hans/index.html"), "utf8")).toContain(
      ' blocking="render"',
    );
    expect(await readFile(join(root, "en/index.html"), "utf8")).toContain(
      'blocking="render"',
    );
    expect(await readFile(join(root, "404.html"), "utf8")).toContain(
      ' blocking="render"',
    );
    const written = await Promise.all(
      Object.keys(pages).map((path) => readFile(join(root, path), "utf8")),
    );
    expect(await rewriteBuiltPages(root, THEME_PATH)).toEqual(first);
    const repeated = await Promise.all(
      Object.keys(pages).map((path) => readFile(join(root, path), "utf8")),
    );
    expect(repeated).toEqual(written);
  });

  it("writes nothing when one page lacks the theme", async () => {
    const original = themedPage();
    const missing =
      "<!doctype html><html><head></head><body>No script</body></html>";
    const root = await fixture({
      "good/index.html": original,
      "zh-hans/index.html": missing,
    });
    await expect(rewriteBuiltPages(root, THEME_PATH)).rejects.toThrow(
      "zh-hans/index.html has no script tag",
    );
    expect(await readFile(join(root, "good/index.html"), "utf8")).toBe(
      original,
    );
    expect(await readFile(join(root, "zh-hans/index.html"), "utf8")).toBe(
      missing,
    );
  });

  it("writes nothing when one page is malformed", async () => {
    const original = themedPage();
    const malformed = `<html><script src="${THEME_PATH}"`;
    const root = await fixture({
      "good/index.html": original,
      "bad/index.html": malformed,
    });
    await expect(rewriteBuiltPages(root, THEME_PATH)).rejects.toThrow(
      "bad/index.html: unterminated HTML opening tag",
    );
    expect(await readFile(join(root, "good/index.html"), "utf8")).toBe(
      original,
    );
    expect(await readFile(join(root, "bad/index.html"), "utf8")).toBe(
      malformed,
    );
  });

  it("rejects a build with exempt pages but no themed page", async () => {
    const root = await fixture({
      "index.html": chooser,
      "en/index.html": redirect,
    });
    await expect(rewriteBuiltPages(root, THEME_PATH)).rejects.toThrow(
      "no built page contains the theme script",
    );
    expect(await readFile(join(root, "index.html"), "utf8")).toBe(chooser);
    expect(await readFile(join(root, "en/index.html"), "utf8")).toBe(redirect);
  });
});
