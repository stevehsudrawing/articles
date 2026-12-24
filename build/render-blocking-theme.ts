import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { BASE } from "../site.config.mjs";

/** The theme module's absolute path, normalized to forward slashes. */
const THEME_MODULE = fileURLToPath(
  new URL("../src/scripts/theme.ts", import.meta.url),
).replaceAll("\\", "/");

/** A browser waits to paint only where it recognizes this blocking token. */
const RENDER_BLOCKING = "render";

/** Elements whose text is not parsed as HTML until their closing tag. */
const RAW_TEXT_ELEMENTS = new Set(["style", "textarea", "title"]);

/** ASCII whitespace used to split HTML token-list attributes. */
const ASCII_WHITESPACE = /[\t\n\f\r ]+/;

/** The minimum Rollup chunk metadata needed to find the theme entry. */
interface RollupChunk {
  /** The output item kind. */
  type: "chunk";
  /** The emitted name, relative to the build output directory. */
  fileName: string;
  /** Whether this chunk is a Rollup entry point. */
  isEntry: boolean;
  /** The modules Rollup placed in this chunk. */
  moduleIds: readonly string[];
}

/**
 * One attribute from a constrained HTML opening-tag scan.
 */
interface HtmlAttribute {
  /** The ASCII-lowercased attribute name. */
  name: string;
  /** The attribute name's end offset in the tag. */
  nameEnd: number;
  /** The decoded attribute value, or `null` for a boolean attribute. */
  value: string | null;
  /** The value's start offset in the tag, or `null` when absent. */
  valueStart: number | null;
  /** The value's end offset in the tag, excluding its quotes. */
  valueEnd: number | null;
  /** The quote surrounding the value, or `null` for an unquoted value. */
  quote: string | null;
}

/** One real script opening tag found in an HTML document. */
interface ScriptOpeningTag {
  /** The offset of the tag's opening angle bracket. */
  start: number;
  /** The offset immediately after the tag's closing angle bracket. */
  end: number;
  /** The complete opening tag. */
  tag: string;
}

/** The structural facts gathered during one HTML scan. */
interface ScannedHtml {
  /** Real script opening tags, excluding comments and script bodies. */
  scripts: ScriptOpeningTag[];
  /** Whether an opening `html` tag occurs outside comments and raw text. */
  hasHtmlRoot: boolean;
  /** Whether a meta element names a refresh. */
  hasMetaRefresh: boolean;
}

/** The outcome of applying the theme rule to one emitted HTML document. */
export interface PageRewrite {
  /** The resulting document, unchanged unless it matched the theme tag. */
  html: string;
  /** How this document satisfied the delivery rule. */
  outcome: "rewritten" | "redirect" | "chooser";
}

/** Counts returned after all required pages have been validated and written. */
export interface RewriteSummary {
  /** Documents with one theme tag, including an already marked tag. */
  rewritten: number;
  /** Untouched Astro redirect stubs. */
  redirects: number;
  /** Whether the untouched root language chooser was present. */
  chooser: number;
}

/** The structural slice of a Vite plugin used by the build collector. */
interface VitePlugin {
  /** The plugin's unique name. */
  name: string;
  /** Reads the final client bundle without changing its emitted files. */
  generateBundle(options: unknown, bundle: Record<string, unknown>): void;
}

/**
 * Normalizes one module identifier to the file path it names.
 *
 * @param identifier - The Rollup module identifier.
 * @returns The identifier without its query or hash, using forward slashes.
 */
function modulePath(identifier: string): string {
  return identifier.split(/[?#]/, 1)[0].replaceAll("\\", "/");
}

/**
 * Narrows one bundle value to an entry chunk.
 *
 * @param value - One item from a Rollup output bundle.
 * @returns Whether the item is a chunk with usable entry metadata.
 */
function isEntryChunk(value: unknown): value is RollupChunk {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<RollupChunk>;
  return (
    candidate.type === "chunk" &&
    candidate.isEntry === true &&
    typeof candidate.fileName === "string" &&
    Array.isArray(candidate.moduleIds) &&
    candidate.moduleIds.every((identifier) => typeof identifier === "string")
  );
}

/**
 * Finds the emitted client entry containing the theme module.
 *
 * The entry's facade is Astro's generated module for the script in the layout;
 * the real theme source is one of its constituent modules. Dependencies that
 * also contain the theme module are ignored unless they are separate entries.
 *
 * @param bundle - The client Rollup output bundle.
 * @param themeModule - The theme module's absolute path.
 * @returns The single entry's emitted filename.
 * @throws When no entry or more than one entry contains the theme module.
 */
export function selectThemeEntry(
  bundle: Readonly<Record<string, unknown>>,
  themeModule: string,
): string {
  const expected = modulePath(themeModule);
  const entries: string[] = [];
  for (const item of Object.values(bundle)) {
    if (!isEntryChunk(item)) continue;
    if (
      item.moduleIds.some((identifier) => modulePath(identifier) === expected)
    ) {
      entries.push(item.fileName);
    }
  }
  if (entries.length === 0) {
    throw new Error(
      `render-blocking-theme: no client entry chunk contains ${expected}`,
    );
  }
  if (entries.length > 1) {
    throw new Error(
      `render-blocking-theme: expected one client entry for ${expected}, found ${entries.join(", ")}`,
    );
  }
  return entries[0];
}

/**
 * Builds the exact URL pathname of the emitted theme entry.
 *
 * @param base - The site's configured base path.
 * @param fileName - The emitted filename relative to the output directory.
 * @returns The pathname a theme script must have to match.
 */
export function themeScriptUrlPath(base: string, fileName: string): string {
  const prefix = base.endsWith("/") ? base.slice(0, -1) : base;
  return `${prefix}/${fileName.replace(/^\/+/, "")}`;
}

/**
 * Compares a script's `src` with the theme path, ignoring query and fragment.
 *
 * @param src - The script's raw `src` attribute.
 * @param themePath - The exact pathname of the emitted theme entry.
 * @returns Whether the URL pathname identifies the theme and no other asset.
 */
export function matchesThemeScript(src: string, themePath: string): boolean {
  try {
    return new URL(src, "https://shar.invalid/").pathname === themePath;
  } catch {
    return false;
  }
}

/**
 * Finds the next tag-closing angle bracket outside quoted attribute values.
 *
 * @param html - The document text.
 * @param start - The first offset after the opening angle bracket.
 * @returns The offset of the unquoted closing angle bracket.
 * @throws When the opening tag or one of its quoted values does not finish.
 */
function findTagEnd(html: string, start: number): number {
  let quote: string | null = null;
  for (let index = start; index < html.length; index++) {
    const character = html[index];
    if (quote !== null) {
      if (character === quote) quote = null;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
    } else if (character === ">") {
      return index;
    }
  }
  throw new Error("unterminated HTML opening tag");
}

/**
 * Advances past a raw-text or script element's contents to its closing tag.
 *
 * @param html - The document text.
 * @param start - The first offset after the opening tag.
 * @param name - The element's lowercase name.
 * @returns The offset immediately after the closing tag.
 * @throws When the element's closing tag is missing or unfinished.
 */
function skipElementBody(html: string, start: number, name: string): number {
  const closing = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, "gi");
  closing.lastIndex = start;
  const match = closing.exec(html);
  if (!match) throw new Error(`unterminated <${name}> element`);
  const end = html.indexOf(">", match.index + 2 + name.length);
  if (end === -1) throw new Error(`unterminated </${name}> closing tag`);
  return end + 1;
}

/**
 * Reads the attributes of one constrained HTML opening tag.
 *
 * @param tag - A complete opening tag without angle-bracket text in quotes.
 * @returns Its attributes in source order.
 * @throws When an attribute is malformed or its quoted value is unfinished.
 */
function parseAttributes(tag: string): HtmlAttribute[] {
  const opening = /^<([A-Za-z][A-Za-z0-9:-]*)/.exec(tag);
  if (!opening) throw new Error("malformed HTML opening tag");
  const end = tag.length - 1;
  const attributes: HtmlAttribute[] = [];
  let index = 1 + opening[1].length;
  while (index < end) {
    if (/[\t\n\f\r ]/.test(tag[index]) || tag[index] === "/") {
      index++;
      continue;
    }
    if (tag[index] === "=") throw new Error("malformed HTML attribute");
    const nameStart = index;
    while (index < end && !/[\t\n\f\r =/>]/.test(tag[index])) {
      index++;
    }
    if (index === nameStart) throw new Error("malformed HTML attribute");
    const name = tag.slice(nameStart, index).toLowerCase();
    const nameEnd = index;
    while (index < end && /[\t\n\f\r ]/.test(tag[index])) index++;
    if (tag[index] !== "=") {
      attributes.push({
        name,
        nameEnd,
        value: null,
        valueStart: null,
        valueEnd: null,
        quote: null,
      });
      continue;
    }
    index++;
    while (index < end && /[\t\n\f\r ]/.test(tag[index])) index++;
    if (index >= end) throw new Error(`attribute ${name} has no value`);
    const openingQuote = tag[index];
    if (openingQuote === '"' || openingQuote === "'") {
      index++;
      const valueStart = index;
      while (index < end && tag[index] !== openingQuote) index++;
      if (index >= end) throw new Error(`unterminated attribute ${name}`);
      attributes.push({
        name,
        nameEnd,
        value: tag.slice(valueStart, index),
        valueStart,
        valueEnd: index,
        quote: openingQuote,
      });
      index++;
      continue;
    }
    const valueStart = index;
    while (index < end && !/[\t\n\f\r >]/.test(tag[index])) {
      index++;
    }
    attributes.push({
      name,
      nameEnd,
      value: tag.slice(valueStart, index),
      valueStart,
      valueEnd: index,
      quote: null,
    });
  }
  return attributes;
}

/**
 * Finds an attribute's first occurrence, as HTML does.
 *
 * @param attributes - The parsed attributes of one opening tag.
 * @param name - The lowercase attribute name.
 * @returns The first matching attribute, if present.
 */
function findAttribute(
  attributes: readonly HtmlAttribute[],
  name: string,
): HtmlAttribute | undefined {
  return attributes.find((attribute) => attribute.name === name);
}

/**
 * Scans a generated document for real script tags and redirect-shape facts.
 *
 * Comments, attribute values of other elements, and the raw bodies of scripts
 * and style-like elements are skipped instead of searched as markup.
 *
 * @param html - The HTML document text.
 * @returns Its script opening tags and structural flags.
 * @throws When a comment, tag, quoted value or raw-text element is unfinished.
 */
function scanHtml(html: string): ScannedHtml {
  const scripts: ScriptOpeningTag[] = [];
  let hasHtmlRoot = false;
  let hasMetaRefresh = false;
  let index = 0;
  while (index < html.length) {
    const opening = html.indexOf("<", index);
    if (opening === -1) break;
    if (html.startsWith("<!--", opening)) {
      const closing = html.indexOf("-->", opening + 4);
      if (closing === -1) throw new Error("unterminated HTML comment");
      index = closing + 3;
      continue;
    }
    const end = findTagEnd(html, opening + 1);
    const tag = html.slice(opening, end + 1);
    const match = /^<([A-Za-z][A-Za-z0-9:-]*)(?=[\t\n\f\r />])/.exec(tag);
    if (!match) {
      index = end + 1;
      continue;
    }
    const name = match[1].toLowerCase();
    if (name === "html") hasHtmlRoot = true;
    if (name === "meta") {
      const attributes = parseAttributes(tag);
      const directive = findAttribute(attributes, "http-equiv")?.value;
      if (directive?.trim().toLowerCase() === "refresh") {
        hasMetaRefresh = true;
      }
    }
    if (name === "script") {
      scripts.push({ start: opening, end: end + 1, tag });
      index = skipElementBody(html, end + 1, name);
      continue;
    }
    if (RAW_TEXT_ELEMENTS.has(name)) {
      index = skipElementBody(html, end + 1, name);
      continue;
    }
    index = end + 1;
  }
  return { scripts, hasHtmlRoot, hasMetaRefresh };
}

/**
 * Adds the render token to one theme opening tag without disturbing others.
 *
 * @param tagged - The parsed theme script opening tag.
 * @returns The tag with `render` in its blocking token list.
 */
function addRenderBlocking(tagged: {
  tag: string;
  attributes: readonly HtmlAttribute[];
}): string {
  const { tag, attributes } = tagged;
  const blocking = findAttribute(attributes, "blocking");
  if (!blocking) {
    const close = tag.length - 1;
    return `${tag.slice(0, close)} blocking="render"${tag.slice(close)}`;
  }
  const rawValue = blocking.value ?? "";
  const tokens = rawValue.split(ASCII_WHITESPACE).filter(Boolean);
  if (tokens.includes(RENDER_BLOCKING)) return tag;
  if (blocking.valueStart === null || blocking.valueEnd === null) {
    return `${tag.slice(0, blocking.nameEnd)}="render"${tag.slice(blocking.nameEnd)}`;
  }
  const separator =
    rawValue.length === 0 || /[\t\n\f\r ]$/.test(rawValue) ? "" : " ";
  const value = `${rawValue}${separator}${RENDER_BLOCKING}`;
  const replacement = blocking.quote === null ? `"${value}"` : value;
  return `${tag.slice(0, blocking.valueStart)}${replacement}${tag.slice(blocking.valueEnd)}`;
}

/**
 * Applies the delivery rule to one HTML document in memory.
 *
 * A matching page is rewritten regardless of its path. A page with no match
 * is untouched only when it is the root language chooser or an Astro redirect
 * stub; every other document is an error rather than a silently skipped page.
 *
 * @param html - The original generated HTML.
 * @param themePath - The exact pathname of the emitted theme entry.
 * @param pagePath - The document's output-relative, forward-slash path.
 * @returns The rewritten or exempted document and its outcome.
 * @throws When the document is malformed, ambiguous or missing the theme tag.
 */
export function rewritePageHtml(
  html: string,
  themePath: string,
  pagePath: string,
): PageRewrite {
  let scanned: ScannedHtml;
  try {
    scanned = scanHtml(html);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`render-blocking-theme: ${pagePath}: ${message}`);
  }
  const matches: {
    tag: string;
    attributes: HtmlAttribute[];
    start: number;
    end: number;
  }[] = [];
  for (const script of scanned.scripts) {
    try {
      const attributes = parseAttributes(script.tag);
      const src = findAttribute(attributes, "src")?.value;
      if (
        src !== null &&
        src !== undefined &&
        matchesThemeScript(src, themePath)
      ) {
        matches.push({
          tag: script.tag,
          attributes,
          start: script.start,
          end: script.end,
        });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`render-blocking-theme: ${pagePath}: ${message}`);
    }
  }
  if (matches.length > 1) {
    throw new Error(
      `render-blocking-theme: ${pagePath} has ${matches.length} script tags for ${themePath}; expected one`,
    );
  }
  if (matches.length === 0) {
    if (pagePath === "index.html") return { html, outcome: "chooser" };
    if (!scanned.hasHtmlRoot && scanned.hasMetaRefresh) {
      return { html, outcome: "redirect" };
    }
    throw new Error(
      `render-blocking-theme: ${pagePath} has no script tag for ${themePath} and is neither the root language chooser nor an Astro redirect stub`,
    );
  }
  const match = matches[0];
  const rewritten = addRenderBlocking(match);
  return {
    html: `${html.slice(0, match.start)}${rewritten}${html.slice(match.end)}`,
    outcome: "rewritten",
  };
}

/**
 * Lists every emitted HTML document under a build directory.
 *
 * @param root - The absolute build output directory.
 * @param relative - The current forward-slash-relative directory.
 * @returns Sorted output-relative paths of all regular `.html` files.
 */
async function htmlFiles(root: string, relative = ""): Promise<string[]> {
  const entries = await readdir(relative ? join(root, relative) : root, {
    withFileTypes: true,
  });
  const found: string[] = [];
  for (const entry of entries) {
    const path = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...(await htmlFiles(root, path)));
    else if (entry.isFile() && entry.name.endsWith(".html")) found.push(path);
  }
  return found.sort();
}

/**
 * Validates every built HTML page before writing any of the transformed files.
 *
 * @param directory - The absolute build output directory.
 * @param themePath - The exact pathname of the emitted theme entry.
 * @returns Counts of themed, redirect and chooser documents.
 * @throws Before any write when no page has the theme or one page fails.
 */
export async function rewriteBuiltPages(
  directory: string,
  themePath: string,
): Promise<RewriteSummary> {
  const files = await htmlFiles(directory);
  const pages = await Promise.all(
    files.map(async (relative) => ({
      relative,
      original: await readFile(join(directory, ...relative.split("/")), "utf8"),
    })),
  );
  const planned = pages.map((page) => ({
    ...page,
    result: rewritePageHtml(page.original, themePath, page.relative),
  }));
  const summary: RewriteSummary = {
    rewritten: 0,
    redirects: 0,
    chooser: 0,
  };
  for (const page of planned) {
    if (page.result.outcome === "rewritten") summary.rewritten++;
    else if (page.result.outcome === "redirect") summary.redirects++;
    else summary.chooser++;
  }
  if (summary.rewritten === 0) {
    throw new Error(
      `render-blocking-theme: no built page contains the theme script ${themePath}`,
    );
  }
  await Promise.all(
    planned
      .filter((page) => page.result.outcome === "rewritten")
      .map((page) =>
        writeFile(
          join(directory, ...page.relative.split("/")),
          page.result.html,
          "utf8",
        ),
      ),
  );
  return summary;
}

/**
 * Creates the build-only integration that marks the theme as render-blocking.
 *
 * The source script stays a plain Astro-processed TypeScript entry. A
 * build-only Rollup plugin records the client entry chunk containing the
 * theme; once Astro has written its pages, the integration validates all HTML
 * and adds the blocking token only to that entry's generated script tags.
 * Development and type checking do not emit a bundle or rewrite HTML.
 *
 * @returns The Astro integration for the theme's render-blocking enhancement.
 */
export function renderBlockingTheme(): AstroIntegration {
  let themeFileName: string | undefined;
  return {
    name: "shar:render-blocking-theme",
    hooks: {
      "astro:config:setup": ({ updateConfig }) => {
        const collector: VitePlugin = {
          name: "shar:theme-entry-collector",
          generateBundle(_options, bundle) {
            const environment = (
              this as unknown as {
                environment?: {
                  name: string;
                };
              }
            ).environment;
            if (environment?.name !== "client") return;
            themeFileName = selectThemeEntry(bundle, THEME_MODULE);
          },
        };
        // Astro's public config type omits Vite's plugin array here even
        // though this hook merges it into both Vite environments.
        updateConfig({
          vite: { plugins: [collector] },
        } as unknown as Parameters<typeof updateConfig>[0]);
      },
      "astro:build:done": async ({ dir, logger }) => {
        if (!themeFileName) {
          throw new Error(
            `render-blocking-theme: the client build did not report the entry containing ${THEME_MODULE}`,
          );
        }
        const themePath = themeScriptUrlPath(BASE, themeFileName);
        const summary = await rewriteBuiltPages(fileURLToPath(dir), themePath);
        logger.info(
          `marked ${themeFileName} as render-blocking on ${summary.rewritten} pages (${summary.redirects} redirect stubs and ${summary.chooser} chooser unchanged)`,
        );
      },
    },
  };
}
