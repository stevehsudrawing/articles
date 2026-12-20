// The renderer's own steps. What the built markup needs and the Markdown
// pipeline does not supply is added here, in one pass over the tree each; the
// only library they use is the parser the processor already runs on.
//
//   1. Bootstrap's `table` class on every GFM table. Bootstrap attaches its
//      table styles to the class, and a bare `<table>` gets only Reboot's
//      `caption-side` and `border-collapse`.
//   2. A task list's checkbox drawn as a Material Symbols glyph. GFM emits
//      `<input type="checkbox" disabled>`, which no stylesheet draws: a
//      browser's own checkbox keeps its shape and accent, and it ignores both
//      the theme and the accent scale. The glyph is the drawing; the input
//      stays - invisible, zero-sized, in the flow - because the state it
//      carries is what a screen reader reads. See `markdownStep` below.
//   3. `tabindex="0"` on every `<pre>`. A fenced block scrolls horizontally,
//      and a scrollable box that cannot take focus cannot be scrolled by
//      keyboard. Shiki's output carried the attribute; Prism's does not.
//   4. A link back to a section beside every heading - see `markdownHeadings`
//      below.
//   5. A GitHub alert's marker turned into an alert block, with a title in the
//      article's own language - see `markdownAlerts` below.
//   6. The renderer's two English footnote strings renamed in the article's
//      own language, and its back-reference mark redrawn - see
//      `markdownFootnotes` below.
//   7. A bar above every fenced block, naming the language its author wrote -
//      see `markdownCodeBlocks` below.
//   8. A fenced block's lines split apart, so each can carry the number the
//      gutter draws beside it - see `markdownCodeLineNumbers` below.
//   9. A square beside an inline code span whose whole text is a CSS color -
//      see `markdownColors` below.
//  10. An arrow on a link that leaves the sub-site, an envelope on one that
//      writes an email, and a new tab for a link that leaves the site - see
//      `markdownLinks` below.
//  11. The raw HTML those steps insert turned into elements, which is what an
//      MDX page can compile - see `markdownRawHtml` below.
//
// The Astro 7 processor is Sätteri, so the hook is a Sätteri hast visitor and
// not a unified plugin: `markdown.rehypePlugins` is the legacy path and needs
// `@astrojs/markdown-remark` installed, which replaces the processor. A
// visitor also filters in the parser rather than in JavaScript - only the
// elements named in `filter` are handed across - so the walk costs nothing on
// the rest of the document.

import { satteriHeadingIdsPlugin } from "@astrojs/markdown-satteri";
import { htmlToHast } from "satteri";
import { ALERT_KINDS, parseAlertMarker } from "./alerts";
import { isColorCode } from "./colors";
import { defaultLocale, localeIdentities, type Locale } from "./i18n/locales";
import { t } from "./i18n/messages";
import { ICONS } from "./icons";
import { LINK_GLYPHS, LINK_INDICATOR, linkKind } from "./links";

/** A node of the rendered tree, as much of it as the steps read. */
interface HastChild {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  value?: string;
  children?: readonly HastChild[];
}

/** An element of the rendered tree, as much of it as this step reads. */
interface HastElement extends HastChild {
  tagName: string;
}

/** The visitor's context, as much of it as this step uses. */
interface HastVisitorContext {
  /**
   * Inserts one node directly before another.
   *
   * @param node - The node the new one comes before.
   * @param newNode - The node to insert.
   */
  insertBefore(node: Readonly<HastElement>, newNode: unknown): void;
  /**
   * Sets one property on one node.
   *
   * @param node - The node to change.
   * @param key - The property's name, in hast's camelCase form (`tabIndex`).
   * @param value - The value; an array becomes a space-separated attribute.
   */
  setProperty(node: Readonly<HastElement>, key: string, value: unknown): void;
}

/**
 * One class added to a node's class list, keeping what the node carries.
 *
 * @param node - The element to read.
 * @param name - The class to add.
 * @returns The class list to set, or `null` when the node already has it.
 */
function withClass(node: Readonly<HastElement>, name: string): string[] | null {
  const classes = node.properties?.className;
  const list = Array.isArray(classes) ? classes.map(String) : [];
  return list.includes(name) ? null : [...list, name];
}

/** The checkbox wrapper's class, its filled state, and the input's own class. */
const TASK_CHECKBOX = "task-checkbox";
const TASK_CHECKBOX_CHECKED = "is-checked";
const TASK_CHECKBOX_INPUT = "task-checkbox-input";

/**
 * The hast visitor `astro.config.mjs` installs, by name and tag filter.
 *
 * The three changes share one visitor because they share one pass: a table gets
 * a class, a task list's checkbox gets its glyph, and everything else in the
 * filter - a `<pre>` - is made focusable.
 */
export const markdownStep = {
  name: "articles/renderer-step",
  element: {
    filter: ["table", "input", "pre"],
    /**
     * Gives a matched element its class, its glyph or its focus, keeping any
     * class the element already carries.
     *
     * @param node - The matched element.
     * @param context - The visitor's context.
     */
    visit(node: Readonly<HastElement>, context: HastVisitorContext): void {
      if (node.tagName === "input") {
        if (node.properties?.type !== "checkbox") {
          return;
        }
        // The state is already in the tree, so it becomes a class on the
        // wrapper: the glyph comes before the input, and a checkbox has no
        // state a stylesheet can read without a script.
        const checked = node.properties?.checked === true;
        context.insertBefore(node, {
          type: "element",
          tagName: "span",
          properties: {
            className: checked
              ? [TASK_CHECKBOX, TASK_CHECKBOX_CHECKED]
              : [TASK_CHECKBOX],
            ariaHidden: "true",
          },
          children: [
            {
              type: "raw",
              value: checked ? ICONS.checkBox : ICONS.checkBoxOutlineBlank,
            },
          ],
        });
        const inputClasses = withClass(node, TASK_CHECKBOX_INPUT);
        if (inputClasses) {
          context.setProperty(node, "className", inputClasses);
        }
        return;
      }
      if (node.tagName === "table") {
        const classes = withClass(node, "table");
        if (classes) {
          context.setProperty(node, "className", classes);
        }
        return;
      }
      context.setProperty(node, "tabIndex", 0);
    },
  },
};

/** An element with children, as `wrapNode` takes one. */
interface HastParentElement {
  type: "element";
  tagName: string;
  properties: Record<string, unknown>;
  children: unknown[];
}

/** The heading step's context, as much of it as it uses. */
interface HeadingVisitorContext {
  /** The file being rendered, for the language the link is named in. */
  readonly fileURL: URL | undefined;
  /**
   * The text of one element's descendants, as a screen reader would read it.
   *
   * @param node - The element to read.
   * @returns Its text without markup.
   */
  textContent(node: Readonly<HastElement>): string;
  /**
   * Wraps one node in a parent, placing the parent's own children after it.
   *
   * @param node - The node to wrap.
   * @param parent - The element it becomes the first child of.
   */
  wrapNode(node: Readonly<HastElement>, parent: HastParentElement): void;
}

/** The wrapper a heading and its permalink share, and the permalink's class. */
const HEADING_WRAPPER = "heading-with-anchor";
const HEADING_ANCHOR = "heading-anchor";

/**
 * Puts a link back to a section beside every heading in the article body.
 *
 * The link is a **sibling** of the heading inside a wrapper, never a child: a
 * child's accessible name is appended to the heading's own, and an `aria-hidden`
 * child would be a focusable link with no name at all. Beside it, the heading
 * keeps its name and its text content - which is also what the slug and the
 * table of contents are computed from - and the link carries its own.
 *
 * Two headings are left alone. The renderer's footnote label is `sr-only` and
 * absolutely positioned, so an anchor hooked to it would hang over the article
 * at that spot; and a heading with no `id` has nothing to link to.
 *
 * The glyph is the whole affordance, so the label names the section rather than
 * describing the picture.
 */
export const markdownHeadings = {
  name: "articles/heading-anchors",
  element: {
    filter: ["h2", "h3", "h4", "h5", "h6"],
    /**
     * Wraps one heading and appends its permalink.
     *
     * @param node - The heading, whose `id` the anchor points at.
     * @param context - The visitor's context.
     */
    visit(node: Readonly<HastElement>, context: HeadingVisitorContext): void {
      const id = node.properties?.id;
      if (typeof id !== "string") {
        return;
      }
      const classes = node.properties?.className;
      if (Array.isArray(classes) && classes.includes("sr-only")) {
        return;
      }

      const { locale } = localeOf(context.fileURL);
      context.wrapNode(node, {
        type: "element",
        tagName: "div",
        properties: { className: [HEADING_WRAPPER] },
        children: [
          {
            type: "element",
            tagName: "a",
            properties: {
              className: [HEADING_ANCHOR],
              href: `#${id}`,
              ariaLabel: t(
                locale,
                "text-action-permalink",
                context.textContent(node),
              ),
            },
            children: [
              {
                type: "element",
                tagName: "span",
                properties: { ariaHidden: "true" },
                children: [{ type: "raw", value: ICONS.link2 }],
              },
            ],
          },
        ],
      });
    },
  },
};

/** An element or a text node, as much of it as the steps below read. */
interface TreeNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: readonly TreeNode[];
}

/** The alert step's context, as much of it as it uses. */
interface AlertVisitorContext {
  /**
   * The file being rendered, as the processor was told it.
   *
   * An article file is named after its locale, so this is where the alert's
   * title learns which language to speak; `undefined` when the caller gave no
   * URL at all.
   */
  readonly fileURL: URL | undefined;
  /**
   * Removes one child of an element.
   *
   * @param node - The parent.
   * @param index - The child's position.
   */
  removeChildAt(node: Readonly<TreeNode>, index: number): void;
  /**
   * Inserts a node as an element's first child.
   *
   * @param node - The parent.
   * @param child - The node to insert.
   */
  prependChild(node: Readonly<TreeNode>, child: unknown): void;
  /**
   * Sets one property on one node.
   *
   * @param node - The node to change.
   * @param key - The property's name, in hast's camelCase form (`className`).
   * @param value - The value; an array becomes a space-separated attribute.
   */
  setProperty(node: Readonly<TreeNode>, key: string, value: unknown): void;
  /**
   * Records a diagnostic for the build to print.
   *
   * @param options - What to say, and how loudly.
   */
  report(options: {
    message: string;
    severity?: "error" | "warning" | "info";
  }): void;
}

/**
 * The name of the file being rendered.
 *
 * @param fileURL - The document's URL, when the processor was given one.
 * @returns Its last path segment, or a placeholder when there is none.
 */
function fileNameOf(fileURL: URL | undefined): string {
  return fileURL?.pathname.split("/").pop() ?? "(unknown file)";
}

/**
 * The locale an article file is written in.
 *
 * Every article file is named after its locale - `zh-hans.mdx` - which is the
 * identity the rest of the site treats as authoritative, so the file name is
 * the only thing this step needs from the document it is rendering.
 *
 * @param fileURL - The document's URL, when the processor was given one.
 * @returns The locale, and whether the file named one.
 */
function localeOf(fileURL: URL | undefined): {
  locale: Locale;
  named: boolean;
} {
  const name = fileNameOf(fileURL).replace(/\.mdx$/, "");
  if (!localeIdentities.includes(name as Locale)) {
    return { locale: defaultLocale, named: false };
  }
  return { locale: name as Locale, named: true };
}

/**
 * The alert's half of the glyph wrapper: `.text-icon` in `base.scss` puts the
 * glyph on the title's baseline, and this name is the gap before the title.
 */
const ALERT_ICON = "alert-icon";

/**
 * Turns a GitHub alert into an alert block with a localized title.
 *
 * The marker is GitHub's, so the source stays portable and an author writes
 * what they would write in a GitHub comment. What the marker becomes is this
 * site's: a block on Bootstrap's `.alert` plus the kind's own color family, a
 * title that names the kind in the article's own language, and the kind's
 * glyph.
 *
 * It stays a `<blockquote>`: measured, `setProperty(node, "tagName", "div")`
 * writes a `tagName="div"` attribute rather than renaming the element, and the
 * visitor's return value is not a replacement path for a node that keeps its
 * own children. `base.scss` therefore excludes `.alert` from its blockquote
 * rule - the quotation's dimming and left border belong to a quotation.
 *
 * The title has three sources, in order: text the author wrote after the
 * marker, other inline nodes on that same line, and the message table. A marker
 * that names no kind is reported and left as text - printing `[!NOTEA]` is a
 * worse failure than a warning in the build output.
 */
export const markdownAlerts = {
  name: "articles/alerts",
  element: {
    filter: ["blockquote"],
    /**
     * Recognizes the marker and rebuilds the blockquote's first paragraph.
     *
     * @param node - The blockquote.
     * @param context - The visitor's context.
     */
    visit(node: Readonly<TreeNode>, context: AlertVisitorContext): void {
      // The tree keeps the newlines between blocks, so the first child is
      // usually a whitespace text node; the marker lives in the first element.
      const paragraph = (node.children ?? []).find(
        (child) => child.type === "element",
      );
      if (!paragraph || paragraph.tagName !== "p") {
        return;
      }
      const inline = paragraph.children ?? [];
      const at = inline.findIndex(
        (child) => !(child.type === "text" && !(child.value ?? "").trim()),
      );
      const marker = at >= 0 ? inline[at] : undefined;
      if (
        !marker ||
        marker.type !== "text" ||
        typeof marker.value !== "string"
      ) {
        return;
      }
      const parsed = parseAlertMarker(marker.value);
      if (!parsed) {
        return;
      }
      const kind = ALERT_KINDS[parsed.kind];
      if (!kind) {
        // Left alone on purpose: a marker naming no kind stays the paragraph
        // it was. The processor's diagnostics never reach the build, and a
        // throw here would make the content loader drop the article's whole
        // body while the build still exits 0 - both measured - so the report
        // comes from `assertAlertMarkers()` in `src/content-layout.ts`, where
        // a throw is fatal.
        return;
      }

      const { locale, named } = localeOf(context.fileURL);
      if (!named) {
        context.report({
          message:
            "An alert needs the article's locale, and this file is not named after one; its title falls back to the default locale.",
          severity: "warning",
        });
      }

      const title = parsed.title || t(locale, kind.key);
      const tail = inline
        .slice(at + 1)
        .some(
          (child) => !(child.type === "text" && !(child.value ?? "").trim()),
        );
      if (parsed.title || !tail) {
        context.setProperty(marker, "value", title);
      } else {
        // The title is the rest of the line - emphasis the author wrote - so
        // only the marker itself goes.
        context.removeChildAt(paragraph, at);
      }
      context.setProperty(paragraph, "className", ["alert-title"]);
      // Two classes on the span: the shared wrapper from `base.scss`, and the
      // alert's own gap. `aria-hidden` keeps the glyph out of the name the
      // title already states.
      context.prependChild(paragraph, {
        type: "element",
        tagName: "span",
        properties: {
          className: ["text-icon", ALERT_ICON],
          ariaHidden: "true",
        },
        children: [{ type: "raw", value: ICONS[kind.icon] }],
      });

      context.setProperty(node, "className", [
        "alert",
        `alert-${kind.variant}`,
      ]);
      // The kind stays readable even where two kinds share a variant, and it is
      // the word a rule or a test keys on rather than a class name that has to
      // be decoded back into one.
      context.setProperty(node, "dataAlertKind", parsed.kind);
    },
  },
};

/** The id the renderer gives the notes' own heading, and what a reference points at. */
const FOOTNOTE_LABEL_ID = "footnote-label";

/** The footnote step's context, as much of it as it uses. */
interface FootnoteVisitorContext {
  /**
   * The file being rendered, as the processor was told it.
   *
   * An article file is named after its locale, so this is where the label
   * learns which language to speak; `undefined` when the caller gave no URL.
   */
  readonly fileURL: URL | undefined;
  /**
   * Puts one node in another's place.
   *
   * @param node - The node to replace.
   * @param newNode - What takes its place.
   */
  replaceNode(node: Readonly<TreeNode>, newNode: unknown): void;
  /**
   * Sets one property on one node.
   *
   * @param node - The node to change.
   * @param key - The property's name, in hast's camelCase form (`ariaLabel`).
   * @param value - The value; an array becomes a space-separated attribute.
   */
  setProperty(node: Readonly<TreeNode>, key: string, value: unknown): void;
}

/**
 * The back references inside one note, in document order.
 *
 * @param node - The note's list item.
 * @returns Its links, outermost first.
 */
function footnoteBackReferences(node: Readonly<TreeNode>): TreeNode[] {
  const found: TreeNode[] = [];
  for (const child of node.children ?? []) {
    if (child.type !== "element") {
      continue;
    }
    if (
      child.tagName === "a" &&
      "dataFootnoteBackref" in (child.properties ?? {})
    ) {
      found.push(child);
    } else {
      found.push(...footnoteBackReferences(child));
    }
  }
  return found;
}

/**
 * The mark a back reference shows in place of the renderer's `↩`.
 *
 * @returns A fresh node, because one is inserted per back reference.
 */
function footnoteBackReferenceMark(): TreeNode {
  return {
    type: "element",
    tagName: "span",
    properties: { className: ["text-icon"], ariaHidden: "true" },
    children: [{ type: "raw", value: ICONS.keyboardReturn }],
  };
}

/**
 * Speaks the renderer's two footnote strings in the article's own language.
 *
 * The notes' heading and every back reference's label are the renderer's own
 * text, and the one option that carries both - Sätteri's
 * `features.gfm.footnotes` - is read once when the processor is built, so it
 * can serve only one language per build. The file's name is the locale here,
 * exactly as it is for the alert titles.
 *
 * The reference a back reference returns to is rebuilt rather than read out of
 * the English label: the item's position among the notes answers which note,
 * and the link's position inside it answers which citation - the `n` and `n-k`
 * the renderer substitutes into its own label.
 *
 * The mark itself is redrawn for a reason of its own: `↩` is a character the
 * site's webfont does not cover, so its shape would be the platform's choice -
 * and on Android the color emoji font's. It becomes the site's own glyph, in
 * the same `1em` `currentColor` box as every other inline icon.
 */
export const markdownFootnotes = {
  name: "articles/footnotes",
  element: {
    filter: ["section"],
    /**
     * Renames the label and every back reference in one notes section.
     *
     * @param node - The section, when it is the notes' own.
     * @param context - The visitor's context.
     */
    visit(node: Readonly<TreeNode>, context: FootnoteVisitorContext): void {
      if (!("dataFootnotes" in (node.properties ?? {}))) {
        return;
      }
      const { locale } = localeOf(context.fileURL);
      let note = 0;

      for (const child of node.children ?? []) {
        if (child.type !== "element") {
          continue;
        }
        if (child.tagName === "h2") {
          const text = child.children?.[0];
          if (
            child.properties?.id === FOOTNOTE_LABEL_ID &&
            text?.type === "text"
          ) {
            context.replaceNode(text, {
              type: "text",
              value: t(locale, "text-heading-footnotes"),
            });
          }
          continue;
        }
        if (child.tagName !== "ol") {
          continue;
        }
        for (const item of child.children ?? []) {
          if (item.type !== "element" || item.tagName !== "li") {
            continue;
          }
          note += 1;
          footnoteBackReferences(item).forEach((link, index) => {
            const reference = index === 0 ? `${note}` : `${note}-${index + 1}`;
            context.setProperty(
              link,
              "ariaLabel",
              t(locale, "text-action-footnote-backref", reference),
            );
            const arrow = (link.children ?? []).find(
              (child) => child.type === "text",
            );
            if (arrow) {
              context.replaceNode(arrow, footnoteBackReferenceMark());
            }
          });
        }
      }
    },
  },
};

/**
 * The frame's class, the figure's, the bar's, the controls wrapper's, the
 * label's, the copy button's, the pin button's, and the marker the pipeline
 * uses for none.
 */
const CODE_BLOCK_FRAME = "code-block-frame";
const CODE_BLOCK_FIGURE = "code-block";
const CODE_BLOCK_BAR = "code-block-bar";
const CODE_BLOCK_LANGUAGE = "code-block-language";
const CODE_BLOCK_BUTTONS = "code-block-buttons";
const CODE_BLOCK_COPY = "code-block-copy";
const CODE_BLOCK_PIN = "code-block-pin";
const UNNAMED_LANGUAGES = ["plaintext", "text"];

/** The bar step's context, as much of it as the step uses. */
interface CodeBlockVisitorContext {
  /** The file being rendered, for the language an unnamed block speaks. */
  readonly fileURL: URL | undefined;
  /**
   * Swaps one node for a new tree that may hold the old node as a child.
   *
   * @param node - The node to replace.
   * @param newNode - The element to put in its place.
   */
  replaceNode(node: Readonly<HastElement>, newNode: unknown): void;
}

/**
 * Builds one bar control's glyph span.
 *
 * The glyphs are `raw` nodes because `src/icons.ts` holds SVG strings: the
 * raw-HTML step, which runs after this one, parses each into the elements a
 * page can compile. Each span carries `aria-hidden`, since the button's own
 * `aria-label` is its name and a swapped glyph is silent anyway.
 *
 * @param svg - The icon's SVG source.
 * @param marker - The attribute that names which state the glyph draws.
 * @returns The glyph span, with the icon's raw SVG as its child.
 */
function codeBlockGlyph(svg: string, marker: string): unknown {
  return {
    type: "element",
    tagName: "span",
    properties: { className: ["text-icon"], [marker]: "", ariaHidden: "true" },
    children: [{ type: "raw", value: svg }],
  };
}

/**
 * Builds the bar's copy button.
 *
 * `hidden` keeps the button out of a page without a script, the one page where
 * a press would copy nothing.
 *
 * @param locale - The article's locale, for the button's name and its tooltip.
 * @returns The button element, to place at the end of the bar's controls.
 */
function codeBlockCopy(locale: Locale): unknown {
  const label = t(locale, "text-action-copy-code");

  return {
    type: "element",
    tagName: "button",
    properties: {
      type: "button",
      className: [CODE_BLOCK_COPY],
      dataCopyCode: "",
      dataNeedsScript: "",
      hidden: true,
      ariaLabel: label,
      title: label,
    },
    children: [
      codeBlockGlyph(ICONS.contentCopy, "dataCopyIcon"),
      codeBlockGlyph(ICONS.check, "dataCopiedIcon"),
    ],
  };
}

/**
 * Builds the bar's pin button.
 *
 * The script shows it only while a float narrows the block, so it ships hidden
 * and without a script it stays out of the bar.
 *
 * @param locale - The article's locale, for the button's name and its tooltip.
 * @returns The button element, to place before the copy button.
 */
function codeBlockPin(locale: Locale): unknown {
  const label = t(locale, "text-action-pin-code");

  return {
    type: "element",
    tagName: "button",
    properties: {
      type: "button",
      className: [CODE_BLOCK_PIN],
      dataPinCode: "",
      dataNeedsScript: "",
      hidden: true,
      ariaPressed: "false",
      ariaLabel: label,
      title: label,
    },
    children: [
      codeBlockGlyph(ICONS.pushPin, "dataPinIcon"),
      codeBlockGlyph(ICONS.pushPinFill, "dataPinnedIcon"),
    ],
  };
}

/**
 * Wraps every fenced code block in a frame around a figure, with a figcaption
 * bar naming the language and carrying the copy and pin controls.
 *
 * The name is the fence's info string, which the processor leaves in
 * `data-language` exactly as the author wrote it - `js` stays `js` - while the
 * `language-*` class carries the grammar Prism resolved. The capitals the bar
 * shows are `text-transform` in `base.scss`, so the markup keeps the author's
 * own spelling and a reader whose browser ignores the transform still sees it.
 *
 * The frame is what reserves the block's place in the column while the figure
 * inside it overlays the float; the figure is the block formatting context that
 * narrows beside the float, and the figcaption is the bar, so the code is a
 * self-contained figure whose copied text is still only the `pre`'s. One
 * replacement builds the whole tree: `wrapNode` can only wrap a matched node,
 * not the new wrapper it just made, so the matched `pre` is placed in the new
 * figure as a reused child inside the frame.
 *
 * A fence with no info string, and an indented block, arrive as
 * `data-language="plaintext"`; neither names a language, so both take the
 * message table's label. An author's own `<pre>` is still a raw node here and is
 * parsed afterwards, which leaves their HTML exactly as written.
 */
export const markdownCodeBlocks = {
  name: "articles/code-block-bar",
  element: {
    filter: ["pre"],
    /**
     * Wraps one code block in its frame, figure and caption bar.
     *
     * @param node - The `pre`.
     * @param context - The visitor's context.
     */
    visit(node: Readonly<HastElement>, context: CodeBlockVisitorContext): void {
      const { locale } = localeOf(context.fileURL);
      const written = node.properties?.dataLanguage;
      const marker = typeof written === "string" ? written.trim() : "";
      const label =
        marker === "" || UNNAMED_LANGUAGES.includes(marker)
          ? t(locale, "text-label-code-block")
          : marker;

      const bar = {
        type: "element",
        tagName: "figcaption",
        properties: { className: [CODE_BLOCK_BAR] },
        children: [
          {
            type: "element",
            tagName: "div",
            properties: { className: [CODE_BLOCK_BUTTONS] },
            children: [codeBlockPin(locale), codeBlockCopy(locale)],
          },
          {
            type: "element",
            tagName: "span",
            properties: { className: [CODE_BLOCK_LANGUAGE] },
            children: [{ type: "text", value: label }],
          },
        ],
      };
      const figure = {
        type: "element",
        tagName: "figure",
        properties: { className: [CODE_BLOCK_FIGURE], dataCodeBlock: "" },
        children: [bar, node],
      };
      const frame = {
        type: "element",
        tagName: "div",
        properties: { className: [CODE_BLOCK_FRAME] },
        children: [figure],
      };

      context.replaceNode(node, frame);
    },
  },
};

/**
 * The line's wrapper, the span its text sits in, and the newline it ends with.
 */
const CODE_LINE = "line";
const CODE_LINE_TEXT = "line-text";
const CODE_LINE_FEED = "line-feed";

/** The line-number step's context, as much of it as the step uses. */
interface CodeLineVisitorContext {
  /**
   * The text of one element's descendants, as a reader would read it.
   *
   * @param node - The element to read.
   * @returns Its text without markup.
   */
  textContent(node: Readonly<HastElement>): string;
  /**
   * Swaps one node for another at the same position.
   *
   * @param node - The node to replace.
   * @param newNode - What takes its place.
   */
  replaceNode(node: Readonly<HastElement>, newNode: unknown): void;
}

/**
 * Splits one code block's children into the lines they draw.
 *
 * A text node breaks at each newline. An element that spans a break - a token
 * highlighting a string that runs over two lines, say - is copied once per line
 * so each line's markup stands on its own: a token's span cannot be split
 * between two grid rows, and a line that kept the whole span would take the
 * other line's text with it.
 *
 * @param children - The children of one `code` element.
 * @returns One list of children per line, in the order they are drawn.
 */
function splitCodeLines(children: readonly HastChild[]): HastChild[][] {
  const lines: HastChild[][] = [[]];

  /** Places one node, opening a new line wherever it breaks. */
  const append = (node: HastChild): void => {
    if (node.type === "text") {
      String(node.value ?? "")
        .split("\n")
        .forEach((part, index) => {
          if (index > 0) {
            lines.push([]);
          }
          if (part !== "") {
            lines[lines.length - 1].push({ type: "text", value: part });
          }
        });
      return;
    }
    if (node.type !== "element" || !Array.isArray(node.children)) {
      lines[lines.length - 1].push({ ...node });
      return;
    }
    splitCodeLines(node.children).forEach((part, index) => {
      if (index > 0) {
        lines.push([]);
      }
      if (part.length > 0) {
        lines[lines.length - 1].push({
          type: "element",
          tagName: node.tagName,
          properties: node.properties ? { ...node.properties } : {},
          children: part,
        });
      }
    });
  };

  children.forEach(append);
  return lines;
}

/**
 * Builds the wrapper one line draws in.
 *
 * The number is not in it: `syntax.css` counts the lines and draws the number
 * before the wrapper, so the digits never enter the text a reader copies, the
 * `.md` mirror of the page or an assistive technology's reading of the block.
 *
 * @param children - The line's own text and tokens.
 * @param breakAfter - Whether a newline ends the line.
 * @returns The `span` a reader sees as one line.
 */
function codeLine(children: HastChild[], breakAfter: boolean): HastChild {
  const line: HastChild[] = [
    {
      type: "element",
      tagName: "span",
      properties: { className: [CODE_LINE_TEXT] },
      children,
    },
  ];
  if (breakAfter) {
    line.push({
      type: "element",
      tagName: "span",
      properties: { className: [CODE_LINE_FEED] },
      children: [{ type: "text", value: "\n" }],
    });
  }
  return {
    type: "element",
    tagName: "span",
    properties: { className: [CODE_LINE] },
    children: line,
  };
}

/**
 * Numbers the lines of every fenced code block, in a gutter to the left of the
 * code.
 *
 * The split is the build's, because a line is a fact of the source: a page
 * without a script can still select a line and a sheet can still break one.
 * The number is the stylesheet's, counted by CSS - see the line rules in
 * `syntax.css` - which keeps it out of the text and leaves the digits a
 * decoration rather than content.
 *
 * The newline each line ends with stays in the tree as `.line-feed`, hidden by
 * that sheet. Without it the breaks would be gone from `textContent`, and the
 * copy control above the block hands out exactly that string - the lines would
 * arrive in the clipboard run together.
 *
 * A line is a grid row with the number in a fixed column and the text in the
 * other, so a line wrapped on paper continues under its own text instead of
 * over the gutter.
 */
export const markdownCodeLineNumbers = {
  name: "articles/code-line-numbers",
  element: {
    filter: ["pre"],
    /**
     * Replaces a code block's single `code` child with one wrapper per line.
     *
     * @param node - The `pre`.
     * @param context - The visitor's context.
     */
    visit(node: Readonly<HastElement>, context: CodeLineVisitorContext): void {
      const code = node.children?.find(
        (child): child is HastElement =>
          child.type === "element" && child.tagName === "code",
      );
      if (!code || !Array.isArray(code.children)) {
        return;
      }
      const text = context.textContent(node);
      if (text === "") {
        return;
      }
      const lines = splitCodeLines(code.children);
      const endsWithBreak = text.endsWith("\n");
      if (endsWithBreak && lines[lines.length - 1].length === 0) {
        // The newline a fence ends with opens no line: it is the break out of
        // the last one, which carries it as its own feed.
        lines.pop();
      }
      context.replaceNode(code, {
        type: "element",
        tagName: "code",
        properties: code.properties ? { ...code.properties } : {},
        children: lines.map((line, index) =>
          codeLine(line, endsWithBreak || index < lines.length - 1),
        ),
      });
    },
  },
};

/** The swatch class, on an inline code span whose whole text is a CSS color. */
const COLOR_CODE = "color-code";

/** The color step's context, as much of it as the step uses. */
interface ColorVisitorContext {
  /**
   * The text of one element's descendants, as a reader would read it.
   *
   * @param node - The element to read.
   * @returns Its text without markup.
   */
  textContent(node: Readonly<HastElement>): string;
  /**
   * The element one node sits in.
   *
   * @param node - The node to look up.
   * @returns Its parent, or `undefined` at the root.
   */
  parent(node: Readonly<HastElement>): Readonly<HastElement> | undefined;
  /**
   * Sets one property on one node.
   *
   * @param node - The node to change.
   * @param key - The property's name, in hast's camelCase form.
   * @param value - The value; an array becomes a space-separated attribute.
   */
  setProperty(node: Readonly<HastElement>, key: string, value: unknown): void;
}

/**
 * Draws a square beside an inline code span whose whole text is a CSS color.
 *
 * The class travels with the value as an inline custom property rather than
 * with a generated element: a pseudo-element cannot carry a style attribute,
 * and `background-color: var(--shar-color-code)` inherits the value to
 * `::after` without a node, so the span's text, its copy and the `.md` mirror
 * are untouched. A pseudo-element is also absent from the accessibility tree
 * and from a selection, which is what decoration should be.
 *
 * A fenced block's `code` is skipped - a listing's `#318700` is a literal or a
 * comment, and a swatch there would decorate a program rather than prose. What
 * a browser can paint is not this step's question: a model above the baseline
 * leaves the square empty but outlined, and the value still reads
 * (`base.scss`).
 */
export const markdownColors = {
  name: "articles/color-codes",
  element: {
    filter: ["code"],
    /**
     * Marks one color span, keeping any class it already carries.
     *
     * @param node - The `code`.
     * @param context - The visitor's context.
     */
    visit(node: Readonly<HastElement>, context: ColorVisitorContext): void {
      if (context.parent(node)?.tagName === "pre") {
        return;
      }
      const text = context.textContent(node);
      if (!isColorCode(text)) {
        return;
      }
      const classes = withClass(node, COLOR_CODE);
      if (!classes) {
        return;
      }
      context.setProperty(node, "className", classes);
      context.setProperty(node, "style", `--shar-color-code: ${text}`);
    },
  },
};

/** The link step's context, as much of the processor's as it uses. */
interface LinkVisitorContext {
  /**
   * Sets one property on an element.
   *
   * @param node - The element to change.
   * @param key - The property's name.
   * @param value - The value to give it.
   */
  setProperty(node: Readonly<HastElement>, key: string, value: unknown): void;
  /**
   * The text of one element's descendants, as a screen reader would read it.
   *
   * @param node - The element to read.
   * @returns Its text without the markup around it.
   */
  textContent(node: Readonly<HastElement>): string;
  /**
   * Appends one element as the last child of another.
   *
   * @param node - The element to extend.
   * @param child - The element to append.
   */
  appendChild(node: Readonly<HastElement>, child: HastParentElement): void;
}

/**
 * Marks every link that leaves the sub-site, and opens another site's in a new
 * tab.
 *
 * The kinds are `linkKind`'s, and each has one mark: a link inside `/articles`
 * is left exactly as written; a same-site page outside it - the hub, the
 * gallery - gets the arrow, because the reading surface ends there; another
 * site gets the arrow and `target="_blank"` with `rel="noopener"`, so the
 * article stays behind the link while the other page opens; and a `mailto:`
 * link gets the envelope, because no navigation happens at all.
 *
 * The glyph is appended *inside* the anchor: it belongs to the link's own
 * box, so it follows the last word when the link wraps, and it is
 * `aria-hidden`, because the browser already announces a link and a new
 * window. A link with no text - an image - gets no glyph; the tab, when there
 * is one, is decided by the destination and not by how the link reads.
 *
 * `markdownRawHtml` stays last: the glyph arrives as a raw node, and only that
 * step can compile it into the `svg` an MDX page accepts.
 */
export const markdownLinks = {
  name: "articles/link-indicators",
  element: {
    filter: ["a"],
    /**
     * Marks one link and, when it leaves the site, its tab.
     *
     * @param node - The matched link.
     * @param context - The visitor's context.
     */
    visit(node: Readonly<HastElement>, context: LinkVisitorContext): void {
      const href = node.properties?.href;
      if (typeof href !== "string") {
        return;
      }
      const kind = linkKind(href);
      if (kind === "external") {
        context.setProperty(node, "target", "_blank");
        context.setProperty(node, "rel", "noopener");
      }
      const glyph = LINK_GLYPHS[kind];
      if (glyph === undefined) {
        return;
      }
      if (context.textContent(node).trim() === "") {
        return;
      }
      context.appendChild(node, {
        type: "element",
        tagName: "span",
        properties: { className: [LINK_INDICATOR], ariaHidden: "true" },
        children: [{ type: "raw", value: glyph }],
      });
    },
  },
};

/** A `raw` node: HTML the renderer keeps as text instead of parsing. */
interface RawNode {
  type: string;
  value: string;
}

/** The raw-html step's context, as much of it as the step uses. */
interface RawVisitorContext {
  /**
   * Replaces one node with new content.
   *
   * @param node - The node to replace.
   * @param replacement - The nodes that take its place.
   */
  replaceNode(node: Readonly<RawNode>, replacement: readonly TreeNode[]): void;
}

/** Each distinct piece of inserted HTML, parsed once. */
const rawElements = new Map<string, readonly TreeNode[]>();

/**
 * Drops the parser's namespace prefix from one node's properties, in place.
 *
 * @param node - The node to rewrite, and whose descendants it rewrites too.
 */
function renameNamespaceKeys(node: TreeNode): void {
  const properties = node.properties;
  if (properties) {
    for (const key of Object.keys(properties)) {
      if (!key.startsWith(":")) {
        continue;
      }
      properties[key.slice(1)] = properties[key];
      delete properties[key];
    }
  }
  for (const child of node.children ?? []) {
    renameNamespaceKeys(child);
  }
}

/**
 * One icon's source as elements.
 *
 * @param html - The icon file's contents, its provenance comment and all.
 * @returns The nodes that take the raw node's place.
 */
function parseRawHtml(html: string): readonly TreeNode[] {
  const cached = rawElements.get(html);
  if (cached) {
    return cached;
  }
  const { children } = htmlToHast(html, { fragment: true }) as {
    children: readonly TreeNode[];
  };
  // The parser namespaces an attribute that belongs to XML by prefixing its key
  // with `:`, while the renderer writes an ordinary key as the attribute it
  // names: an SVG's `:xmlns` is the document's `xmlns`.
  for (const node of children) {
    renameNamespaceKeys(node);
  }
  rawElements.set(html, children);
  return children;
}

/**
 * Every raw HTML node the steps above insert, turned into elements.
 *
 * A `raw` node is how Markdown carries HTML the renderer leaves unparsed, and
 * the steps above use it for the glyphs they place. An MDX page cannot compile
 * one, because JSX has no raw node, so each is parsed by the engine the
 * processor already runs on and replaced by what it produced. The comment an
 * icon carries in its source file survives in Markdown and is dropped on an MDX
 * page, which has no comment node.
 */
export const markdownRawHtml = {
  name: "articles/raw-html",
  /**
   * Replaces one raw node with its parsed elements.
   *
   * @param node - The raw node.
   * @param context - The visitor's context.
   */
  raw(node: Readonly<RawNode>, context: RawVisitorContext): void {
    context.replaceNode(node, parseRawHtml(node.value));
  },
};

/**
 * The steps `astro.config.mjs` installs, in the order they have to run.
 *
 * `satteriHeadingIdsPlugin()` comes first for one reason: the processor pushes
 * its own copy of that plugin after every user plugin, so a step here that needs
 * a heading's `id` would otherwise find none. Its later run finds an `id`
 * already set and adopts it, so one slug stands behind both the permalinks and
 * the table of contents.
 *
 * `markdownRawHtml` comes last, because every raw node it parses is one the
 * steps before it inserted.
 */
export const markdownPlugins = [
  satteriHeadingIdsPlugin(),
  markdownHeadings,
  markdownFootnotes,
  markdownStep,
  markdownAlerts,
  markdownCodeBlocks,
  markdownCodeLineNumbers,
  markdownColors,
  markdownLinks,
  markdownRawHtml,
];

/** A heading, as `render()` reports it and the table of contents consumes. */
export interface Heading {
  depth: number;
  slug: string;
  text: string;
}

/** The shallowest heading level the table of contents lists. */
const SHALLOWEST = 2;

/** The deepest heading level the table of contents lists. */
const DEEPEST = 3;

/**
 * The table of contents for a rendered article.
 *
 * The renderer injects a heading of its own - `<h2 id="footnote-label">`, the
 * notes' label - and it is not part of the article's structure, so it is
 * dropped here rather than shown as a section. The list covers `h2` and `h3`:
 * articles start at `##` and are not numbered, so those two are the article's
 * own levels, and needing a fourth is a sign the article should be split.
 *
 * @param headings - The `headings` array `render()` hands back.
 * @returns The headings to list, in document order.
 */
export function tableOfContents(headings: readonly Heading[]): Heading[] {
  return headings.filter(
    (heading) =>
      heading.depth >= SHALLOWEST &&
      heading.depth <= DEEPEST &&
      heading.slug !== FOOTNOTE_LABEL_ID,
  );
}
