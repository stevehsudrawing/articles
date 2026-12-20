import {
  createSatteriMarkdownProcessor,
  type SatteriProcessorOptions,
} from "@astrojs/markdown-satteri";
import { describe, expect, it } from "vitest";
import { parseAlertMarker } from "../src/alerts";
import { ICONS } from "../src/icons";
import {
  markdownAlerts,
  markdownCodeBlocks,
  markdownCodeLineNumbers,
  markdownColors,
  markdownFootnotes,
  markdownHeadings,
  markdownLinks,
  markdownPlugins,
  markdownRawHtml,
  markdownStep,
  tableOfContents,
} from "../src/markdown";

/** An element of the shape the visitor is handed. */
interface Element {
  type: string;
  tagName: string;
  properties?: Record<string, unknown>;
}

/** What the visitor set, in call order. */
type Patch = { key: string; value: unknown };

/** What the visitor inserted, in call order. */
interface Insertion {
  type: string;
  tagName: string;
  properties: Record<string, unknown>;
  children: { type: string; value: string }[];
}

/**
 * Runs the visitor over one element, the way the processor does.
 *
 * @param tagName - The element's tag.
 * @param properties - The properties it already carries.
 * @returns The element, the patches the visitor applied and what it inserted.
 */
function run(tagName: string, properties: Record<string, unknown> = {}) {
  const element: Element = { type: "element", tagName, properties };
  const patches: Patch[] = [];
  const insertions: Insertion[] = [];

  markdownStep.element.visit(element, {
    insertBefore: (_node, newNode) => {
      insertions.push(newNode as Insertion);
    },
    setProperty: (_node, key, value) => {
      patches.push({ key, value });
    },
  });

  return { element, patches, insertions };
}

describe("markdownStep", () => {
  it("filters for the tags it changes", () => {
    expect(markdownStep.element.filter).toEqual(["table", "input", "pre"]);
    expect(markdownStep.name).toBe("articles/renderer-step");
  });

  it("adds Bootstrap's table class", () => {
    const { patches } = run("table");

    expect(patches).toEqual([{ key: "className", value: ["table"] }]);
  });

  it("keeps a class the table already carries", () => {
    const { patches } = run("table", { className: ["table-striped"] });

    expect(patches).toEqual([
      { key: "className", value: ["table-striped", "table"] },
    ]);
  });

  it("does not add the class twice", () => {
    const { patches } = run("table", { className: ["table", "table-sm"] });

    expect(patches).toEqual([]);
  });

  it("draws a checked task item's box filled", () => {
    const { patches, insertions } = run("input", {
      type: "checkbox",
      checked: true,
      disabled: true,
    });

    expect(insertions).toEqual([
      {
        type: "element",
        tagName: "span",
        properties: {
          className: ["task-checkbox", "is-checked"],
          ariaHidden: "true",
        },
        children: [{ type: "raw", value: ICONS.checkBox }],
      },
    ]);
    expect(patches).toEqual([
      { key: "className", value: ["task-checkbox-input"] },
    ]);
  });

  it("draws an unchecked task item's box as an outline", () => {
    const { patches, insertions } = run("input", {
      type: "checkbox",
      disabled: true,
    });

    expect(insertions).toEqual([
      {
        type: "element",
        tagName: "span",
        properties: { className: ["task-checkbox"], ariaHidden: "true" },
        children: [{ type: "raw", value: ICONS.checkBoxOutlineBlank }],
      },
    ]);
    expect(patches).toEqual([
      { key: "className", value: ["task-checkbox-input"] },
    ]);
  });

  it("keeps a class the checkbox's input already carries", () => {
    const { patches } = run("input", {
      type: "checkbox",
      className: ["gfm-checkbox"],
    });

    expect(patches).toEqual([
      { key: "className", value: ["gfm-checkbox", "task-checkbox-input"] },
    ]);
  });

  it("leaves another kind of input alone", () => {
    const text = run("input", { type: "text" });
    const bare = run("input");

    expect(text.patches).toEqual([]);
    expect(text.insertions).toEqual([]);
    expect(bare.patches).toEqual([]);
    expect(bare.insertions).toEqual([]);
  });

  it("makes a code block focusable", () => {
    const { patches } = run("pre", { className: ["language-yaml"] });

    expect(patches).toEqual([{ key: "tabIndex", value: 0 }]);
  });
});

/** A heading, wrapped the way the processor hands one to the visitor. */
interface Wrapped {
  node: unknown;
  parent: {
    tagName: string;
    properties: Record<string, unknown>;
    children: {
      properties: Record<string, unknown>;
      children: {
        properties?: Record<string, unknown>;
        children: { value: string }[];
      }[];
    }[];
  };
}

/**
 * Runs the heading step over one heading, the way the processor does.
 *
 * @param properties - What the heading already carries.
 * @param text - The text the context reports for it.
 * @param file - The document's URL, which names the locale.
 * @returns The heading, and what the step asked to wrap.
 */
function runHeading(
  properties: Record<string, unknown>,
  text = "1. 它要验证什么",
  file = "file:///content/2026-10-11-seed/zh-hans.mdx",
) {
  const element: Element = { type: "element", tagName: "h2", properties };
  const wrapped: Wrapped[] = [];

  markdownHeadings.element.visit(element, {
    fileURL: new URL(file),
    textContent: () => text,
    wrapNode: (node, parent) => {
      wrapped.push({ node, parent } as Wrapped);
    },
  });

  return { element, wrapped };
}

describe("markdownHeadings", () => {
  it("filters for the headings an article body can carry", () => {
    expect(markdownHeadings.element.filter).toEqual([
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
    ]);
    expect(markdownHeadings.name).toBe("articles/heading-anchors");
  });

  it("wraps the heading and puts the anchor after it", () => {
    const { element, wrapped } = runHeading({ id: "1-它要验证什么" });

    expect(wrapped).toHaveLength(1);
    expect(wrapped[0].node).toBe(element);
    expect(wrapped[0].parent.tagName).toBe("div");
    expect(wrapped[0].parent.properties.className).toEqual([
      "heading-with-anchor",
    ]);
    expect(wrapped[0].parent.children).toHaveLength(1);
  });

  it("points the anchor at the heading's own id", () => {
    const { wrapped } = runHeading({ id: "1-它要验证什么" });
    const anchor = wrapped[0].parent.children[0];

    expect(anchor.properties.className).toEqual(["heading-anchor"]);
    expect(anchor.properties.href).toBe("#1-它要验证什么");
  });

  it("names the link after the heading, in the file's locale", () => {
    const zh = runHeading({ id: "a" });
    const en = runHeading({ id: "a" }, "1. What it checks", "file:///x/en.mdx");

    expect(zh.wrapped[0].parent.children[0].properties.ariaLabel).toBe(
      "「1. 它要验证什么」的章节链接",
    );
    expect(en.wrapped[0].parent.children[0].properties.ariaLabel).toBe(
      'Section link: "1. What it checks"',
    );
  });

  it("keeps the glyph out of the link's name", () => {
    const { wrapped } = runHeading({ id: "a" });
    const glyph = wrapped[0].parent.children[0].children[0];

    expect(glyph.properties?.ariaHidden).toBe("true");
    expect(glyph.children[0].value).toContain("<svg");
  });

  it("leaves the renderer's footnote label alone", () => {
    const { wrapped } = runHeading({
      id: "footnote-label",
      className: ["sr-only"],
    });

    expect(wrapped).toEqual([]);
  });

  it("leaves a heading with no id alone", () => {
    expect(runHeading({}).wrapped).toEqual([]);
  });
});

/** A node the footnote step reads, for the fixtures below. */
interface FixtureNode {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: FixtureNode[];
}

/**
 * One notes section as the renderer writes it: a label, two notes, and the
 * first one cited twice.
 *
 * @returns A fresh tree for each call.
 */
function notesSection(): FixtureNode {
  const backref = (href: string, label: string): FixtureNode => ({
    type: "element",
    tagName: "a",
    properties: {
      href,
      dataFootnoteBackref: "",
      ariaLabel: label,
      className: ["data-footnote-backref"],
    },
    children: [{ type: "text", value: "↩" }],
  });
  const note = (id: string, ...links: FixtureNode[]): FixtureNode => ({
    type: "element",
    tagName: "li",
    properties: { id },
    children: [
      {
        type: "element",
        tagName: "p",
        properties: {},
        children: [{ type: "text", value: "The note. " }, ...links],
      },
    ],
  });

  return {
    type: "element",
    tagName: "section",
    properties: { dataFootnotes: "", className: ["footnotes"] },
    children: [
      {
        type: "element",
        tagName: "h2",
        properties: { className: ["sr-only"], id: "footnote-label" },
        children: [{ type: "text", value: "Footnotes" }],
      },
      {
        type: "element",
        tagName: "ol",
        properties: {},
        children: [
          note(
            "user-content-fn-a",
            backref("#user-content-fnref-a", "Back to reference 1"),
            backref("#user-content-fnref-a-2", "Back to reference 1-2"),
          ),
          note(
            "user-content-fn-b",
            backref("#user-content-fnref-b", "Back to reference 2"),
          ),
        ],
      },
    ],
  };
}

/**
 * Runs the footnote step over one section, the way the processor does.
 *
 * @param section - The tree to hand it.
 * @param file - The document's URL, which names the locale.
 * @returns What the step asked to replace and to set.
 */
function runFootnotes(
  section: FixtureNode,
  file = "file:///content/2026-10-11-seed/zh-hans.mdx",
) {
  const replaced: { node: unknown; newNode: unknown }[] = [];
  const patches: { node: unknown; key: string; value: unknown }[] = [];

  markdownFootnotes.element.visit(section, {
    fileURL: new URL(file),
    replaceNode: (node, newNode) => {
      replaced.push({ node, newNode });
    },
    setProperty: (node, key, value) => {
      patches.push({ node, key, value });
    },
  });

  return { replaced, patches };
}

describe("markdownFootnotes", () => {
  it("filters for the section the notes live in", () => {
    expect(markdownFootnotes.element.filter).toEqual(["section"]);
    expect(markdownFootnotes.name).toBe("articles/footnotes");
  });

  it("replaces the renderer's label with the file's own word", () => {
    const { replaced } = runFootnotes(notesSection());
    const labels = replaced.filter(
      (entry) => (entry.node as FixtureNode).value === "Footnotes",
    );

    expect(labels).toHaveLength(1);
    expect(labels[0].newNode).toEqual({ type: "text", value: "脚注" });
  });

  it("redraws every back reference's mark", () => {
    const { replaced } = runFootnotes(notesSection());
    const marks = replaced.filter(
      (entry) => (entry.node as FixtureNode).value === "↩",
    );

    expect(marks).toHaveLength(3);
    for (const mark of marks) {
      expect(mark.newNode).toEqual({
        type: "element",
        tagName: "span",
        properties: { className: ["text-icon"], ariaHidden: "true" },
        children: [{ type: "raw", value: ICONS.keyboardReturn }],
      });
    }
  });

  it("names each back reference after the citation it returns to", () => {
    const { patches } = runFootnotes(notesSection());

    expect(patches.map((patch) => patch.value)).toEqual([
      "返回引用 1",
      "返回引用 1-2",
      "返回引用 2",
    ]);
    expect(patches.every((patch) => patch.key === "ariaLabel")).toBe(true);
  });

  it("speaks the other locales too", () => {
    const hant = runFootnotes(notesSection(), "file:///x/zh-hant.mdx");
    const en = runFootnotes(notesSection(), "file:///x/en.mdx");

    expect(hant.replaced[0].newNode).toEqual({ type: "text", value: "腳注" });
    expect(hant.patches[0].value).toBe("返回引用 1");
    expect(en.replaced[0].newNode).toEqual({
      type: "text",
      value: "Footnotes",
    });
    expect(en.patches[2].value).toBe("Back to reference 2");
  });

  it("leaves a section that is not the notes' alone", () => {
    const section = notesSection();
    section.properties = {};

    expect(runFootnotes(section)).toEqual({ replaced: [], patches: [] });
  });

  it("replaces the label even when the section lists no note", () => {
    const section = notesSection();
    section.children = (section.children ?? []).slice(0, 1);

    const { replaced, patches } = runFootnotes(section);

    expect(replaced).toHaveLength(1);
    expect(patches).toEqual([]);
  });
});

/** A node the step inserts, as the visitor hands it over. */
interface InsertedNode {
  type: string;
  tagName: string;
  properties?: Record<string, unknown>;
  children?: unknown[];
}

/**
 * Runs the bar step over one code block, the way the processor does.
 *
 * @param properties - The `pre`'s properties, `data-language` included.
 * @param file - The article file, whose name names the locale.
 * @returns The frame the step put in the `pre`'s place.
 */
function runCodeBlock(
  properties: Record<string, unknown>,
  file = "file:///content/2026-10-11-seed/zh-hans.mdx",
) {
  const element = {
    type: "element",
    tagName: "pre",
    properties,
    children: [
      {
        type: "element",
        tagName: "code",
        properties: {},
        children: [{ type: "text", value: "loader: glob" }],
      },
    ],
  } as Parameters<typeof markdownCodeBlocks.element.visit>[0];
  let replaced: InsertedNode | undefined;

  markdownCodeBlocks.element.visit(element, {
    fileURL: new URL(file),
    replaceNode: (_node, newNode) => {
      replaced = newNode as InsertedNode;
    },
  });

  if (!replaced) throw new Error("markdownCodeBlocks did not replace the pre");

  return replaced;
}

/**
 * Reads the figure out of a frame.
 *
 * @param frame - The frame node.
 * @returns The figure node.
 */
function figureOf(frame: InsertedNode): InsertedNode {
  return (frame.children as InsertedNode[])[0];
}

/**
 * Reads the bar out of a frame.
 *
 * @param frame - The frame node.
 * @returns The figcaption bar.
 */
function barOf(frame: InsertedNode): InsertedNode {
  return (figureOf(frame).children as InsertedNode[])[0];
}

/**
 * Reads the controls wrapper out of a frame's bar.
 *
 * @param frame - The frame node.
 * @returns The buttons wrapper node.
 */
function buttonsOf(frame: InsertedNode): InsertedNode {
  return (barOf(frame).children as InsertedNode[])[0];
}

/**
 * Reads the label out of a frame's bar.
 *
 * @param frame - The frame node.
 * @returns The label's text.
 */
function labelOf(frame: InsertedNode): string {
  const [, span] = barOf(frame).children as InsertedNode[];
  const [text] = span.children as { type: string; value: string }[];

  return text.value;
}

describe("markdownCodeBlocks", () => {
  it("filters for the code blocks it decorates", () => {
    expect(markdownCodeBlocks.element.filter).toEqual(["pre"]);
    expect(markdownCodeBlocks.name).toBe("articles/code-block-bar");
  });

  it("wraps the pre and its bar in one figure, keeping the pre's code", () => {
    const frame = runCodeBlock({ dataLanguage: "JavaScript" });
    const figure = figureOf(frame);
    const [bar, pre] = figure.children as InsertedNode[];
    const [buttons, label] = bar.children as InsertedNode[];
    const [code] = pre.children as InsertedNode[];

    expect(frame).toMatchObject({
      type: "element",
      tagName: "div",
      properties: { className: ["code-block-frame"] },
    });
    expect(figure).toMatchObject({
      type: "element",
      tagName: "figure",
      properties: { className: ["code-block"], dataCodeBlock: "" },
    });
    expect(bar).toMatchObject({
      type: "element",
      tagName: "figcaption",
      properties: { className: ["code-block-bar"] },
    });
    expect(bar.children).toHaveLength(2);
    expect(buttons).toMatchObject({
      type: "element",
      tagName: "div",
      properties: { className: ["code-block-buttons"] },
    });
    expect(pre.tagName).toBe("pre");
    expect(code.tagName).toBe("code");
    expect(label).toEqual({
      type: "element",
      tagName: "span",
      properties: { className: ["code-block-language"] },
      children: [{ type: "text", value: "JavaScript" }],
    });
  });

  it("puts the pin before the copy in the controls wrapper", () => {
    const buttons = buttonsOf(runCodeBlock({ dataLanguage: "yaml" }));
    const [pin, copy] = buttons.children as InsertedNode[];

    expect(buttons.children).toHaveLength(2);
    expect(pin.properties?.className).toEqual(["code-block-pin"]);
    expect(copy.properties?.className).toEqual(["code-block-copy"]);
  });

  it("puts a copy button in the bar, hidden and named", () => {
    const buttons = buttonsOf(runCodeBlock({ dataLanguage: "yaml" }));
    const [, button] = buttons.children as InsertedNode[];

    expect(button).toEqual({
      type: "element",
      tagName: "button",
      properties: {
        type: "button",
        className: ["code-block-copy"],
        dataCopyCode: "",
        dataNeedsScript: "",
        hidden: true,
        ariaLabel: "复制代码",
        title: "复制代码",
      },
      children: [
        {
          type: "element",
          tagName: "span",
          properties: {
            className: ["text-icon"],
            dataCopyIcon: "",
            ariaHidden: "true",
          },
          children: [{ type: "raw", value: ICONS.contentCopy }],
        },
        {
          type: "element",
          tagName: "span",
          properties: {
            className: ["text-icon"],
            dataCopiedIcon: "",
            ariaHidden: "true",
          },
          children: [{ type: "raw", value: ICONS.check }],
        },
      ],
    });
  });

  it("puts a pin button in the bar, hidden and named", () => {
    const buttons = buttonsOf(runCodeBlock({ dataLanguage: "yaml" }));
    const [button] = buttons.children as InsertedNode[];

    expect(button).toEqual({
      type: "element",
      tagName: "button",
      properties: {
        type: "button",
        className: ["code-block-pin"],
        dataPinCode: "",
        dataNeedsScript: "",
        hidden: true,
        ariaPressed: "false",
        ariaLabel: "固定代码块",
        title: "固定代码块",
      },
      children: [
        {
          type: "element",
          tagName: "span",
          properties: {
            className: ["text-icon"],
            dataPinIcon: "",
            ariaHidden: "true",
          },
          children: [{ type: "raw", value: ICONS.pushPin }],
        },
        {
          type: "element",
          tagName: "span",
          properties: {
            className: ["text-icon"],
            dataPinnedIcon: "",
            ariaHidden: "true",
          },
          children: [{ type: "raw", value: ICONS.pushPinFill }],
        },
      ],
    });
  });

  it("names the copy button in the article's locale", () => {
    const buttons = buttonsOf(
      runCodeBlock({}, "file:///content/2026-10-11-seed/en.mdx"),
    );
    const [, button] = buttons.children as InsertedNode[];

    expect(button.properties?.ariaLabel).toBe("Copy code");
    expect(button.properties?.title).toBe("Copy code");
  });

  it("names the pin button in the article's locale", () => {
    const en = buttonsOf(
      runCodeBlock({}, "file:///content/2026-10-11-seed/en.mdx"),
    );
    const zhHant = buttonsOf(
      runCodeBlock({}, "file:///content/2026-10-11-seed/zh-hant.mdx"),
    );
    const [enButton] = en.children as InsertedNode[];
    const [zhHantButton] = zhHant.children as InsertedNode[];

    expect(enButton.properties?.ariaLabel).toBe("Pin code block");
    expect(enButton.properties?.title).toBe("Pin code block");
    expect(zhHantButton.properties?.ariaLabel).toBe("釘選程式碼區塊");
    expect(zhHantButton.properties?.title).toBe("釘選程式碼區塊");
  });

  it("falls back to the label when no language was written", () => {
    expect(labelOf(runCodeBlock({}))).toBe("代码块");
    expect(labelOf(runCodeBlock({ dataLanguage: "  " }))).toBe("代码块");
    expect(labelOf(runCodeBlock({ dataLanguage: "plaintext" }))).toBe("代码块");
  });

  it("speaks the label in the article's locale", () => {
    const frame = runCodeBlock({}, "file:///content/2026-10-11-seed/en.mdx");

    expect(labelOf(frame)).toBe("Code block");
  });
});

/** A node of a code block, as the line step leaves it. */
interface LineNode {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  value?: string;
  children?: LineNode[];
}

/** A `pre` the line step is handed, as the test builds it. */
type CodeBlock = Parameters<typeof markdownCodeLineNumbers.element.visit>[0];

/**
 * Runs the line-number step over one code block, the way the processor does.
 *
 * @param children - The `code`'s children, as Prism left them.
 * @param text - The block's text, which the step reads to find its last break.
 * @returns The `code` element the step put in its place, or `undefined`.
 */
function runCodeLines(children: unknown[], text: string) {
  const code = {
    type: "element",
    tagName: "code",
    properties: { className: ["language-js"] },
    children,
  };
  const pre = {
    type: "element",
    tagName: "pre",
    properties: { dataLanguage: "js" },
    children: [code],
  } as CodeBlock;
  let replaced: unknown;

  markdownCodeLineNumbers.element.visit(pre, {
    textContent: () => text,
    replaceNode: (_node, newNode) => {
      replaced = newNode;
    },
  });

  return replaced as LineNode | undefined;
}

/**
 * Reads a node's text, the way `textContent` does.
 *
 * @param node - The node to read.
 * @returns Its text, with the markup dropped.
 */
function textOf(node: LineNode): string {
  if (node.type === "text") {
    return node.value ?? "";
  }
  return (node.children ?? []).map(textOf).join("");
}

describe("markdownCodeLineNumbers", () => {
  it("filters for the code blocks it numbers", () => {
    expect(markdownCodeLineNumbers.element.filter).toEqual(["pre"]);
    expect(markdownCodeLineNumbers.name).toBe("articles/code-line-numbers");
  });

  it("wraps each line, with the newline it ends with kept as text", () => {
    const text = "const a = 1;\nconst b = 2;\n";
    const code = runCodeLines([{ type: "text", value: text }], text);
    const lines = code?.children as LineNode[];

    expect(code?.properties).toEqual({ className: ["language-js"] });
    expect(lines).toHaveLength(2);
    expect(lines[0]).toEqual({
      type: "element",
      tagName: "span",
      properties: { className: ["line"] },
      children: [
        {
          type: "element",
          tagName: "span",
          properties: { className: ["line-text"] },
          children: [{ type: "text", value: "const a = 1;" }],
        },
        {
          type: "element",
          tagName: "span",
          properties: { className: ["line-feed"] },
          children: [{ type: "text", value: "\n" }],
        },
      ],
    });
    // The character stays in the text, so a copy of the block reads the source
    // back exactly; the sheet is what keeps it off the page.
    expect(textOf(code as LineNode)).toBe(text);
  });

  it("numbers a blank line inside the block", () => {
    const text = "a\n\nb\n";
    const lines = runCodeLines([{ type: "text", value: text }], text)
      ?.children as LineNode[];

    expect(lines).toHaveLength(3);
    expect(textOf(lines[1])).toBe("\n");
  });

  it("copies a token that spans a break onto both lines", () => {
    const text = "/* a\nb */\n";
    const code = runCodeLines(
      [
        {
          type: "element",
          tagName: "span",
          properties: { className: ["token", "comment"] },
          children: [{ type: "text", value: "/* a\nb */" }],
        },
        { type: "text", value: "\n" },
      ],
      text,
    );
    const lines = code?.children as LineNode[];

    expect(lines).toHaveLength(2);
    expect(lines[0].children?.[0]).toEqual({
      type: "element",
      tagName: "span",
      properties: { className: ["line-text"] },
      children: [
        {
          type: "element",
          tagName: "span",
          properties: { className: ["token", "comment"] },
          children: [{ type: "text", value: "/* a" }],
        },
      ],
    });
    expect(textOf(lines[0])).toBe("/* a\n");
    expect(textOf(lines[1])).toBe("b */\n");
    expect(textOf(code as LineNode)).toBe(text);
  });

  it("leaves a block with no text alone", () => {
    expect(runCodeLines([], "")).toBeUndefined();
  });
});

/**
 * Runs the color step over one inline code span, the way the processor does.
 *
 * @param text - The span's text.
 * @param options - The span's parent, and the classes it already carries.
 * @returns The properties the step set, in order.
 */
function runColor(
  text: string,
  options: { parentTag?: string; carry?: string[] } = {},
) {
  const element: Element = {
    type: "element",
    tagName: "code",
    properties: options.carry ? { className: options.carry } : {},
  };
  const parent: Element = {
    type: "element",
    tagName: options.parentTag ?? "p",
    properties: {},
  };
  const patches: [string, unknown][] = [];

  markdownColors.element.visit(element, {
    textContent: () => text,
    parent: () => parent,
    setProperty: (_node, key, value) => {
      patches.push([key, value]);
    },
  });

  return patches;
}

describe("markdownColors", () => {
  it("filters for the inline code it decorates", () => {
    expect(markdownColors.element.filter).toEqual(["code"]);
    expect(markdownColors.name).toBe("articles/color-codes");
  });

  it("adds the class and carries the value verbatim", () => {
    expect(runColor("#318700")).toEqual([
      ["className", ["color-code"]],
      ["style", "--shar-color-code: #318700"],
    ]);
  });

  it("keeps a class the span already carries", () => {
    expect(runColor("rgb(49, 135, 0)", { carry: ["language-css"] })).toEqual([
      ["className", ["language-css", "color-code"]],
      ["style", "--shar-color-code: rgb(49, 135, 0)"],
    ]);
  });

  it("leaves a fenced block's code alone", () => {
    expect(runColor("#318700", { parentTag: "pre" })).toEqual([]);
  });

  it("leaves a span that is not a color alone", () => {
    expect(runColor("npm run build")).toEqual([]);
    expect(runColor("olive")).toEqual([]);
    expect(runColor(" #318700")).toEqual([]);
  });
});

/**
 * Runs the link step over one anchor, the way the processor does.
 *
 * @param href - The link's `href`, or a value the step has to refuse.
 * @param text - The text the anchor reads.
 * @returns The properties the step set, and the glyphs it appended.
 */
function runLink(href: unknown, text = "example") {
  const element: Element = {
    type: "element",
    tagName: "a",
    properties: { href },
  };
  const patches: Patch[] = [];
  const appended: Insertion[] = [];

  markdownLinks.element.visit(element, {
    textContent: () => text,
    appendChild: (_node, child) => {
      appended.push(child as Insertion);
    },
    setProperty: (_node, key, value) => {
      patches.push({ key, value });
    },
  });

  return { patches, appended };
}

describe("markdownLinks", () => {
  it("filters for the anchors it marks", () => {
    expect(markdownLinks.element.filter).toEqual(["a"]);
    expect(markdownLinks.name).toBe("articles/link-indicators");
  });

  it("opens another site's link in a new tab and marks it", () => {
    const { patches, appended } = runLink("https://www.deviantart.com/name");

    expect(patches).toEqual([
      { key: "target", value: "_blank" },
      { key: "rel", value: "noopener" },
    ]);
    expect(appended).toEqual([
      {
        type: "element",
        tagName: "span",
        properties: { className: ["link-indicator"], ariaHidden: "true" },
        children: [{ type: "raw", value: ICONS.arrowOutward }],
      },
    ]);
  });

  it("marks the same site's page outside the sub-site without a tab", () => {
    const { patches, appended } = runLink("https://stevehsu.link");

    expect(patches).toEqual([]);
    expect(appended).toHaveLength(1);
  });

  it("gives a mailto link the envelope and no tab", () => {
    const { patches, appended } = runLink("mailto:stevehsudrawing@outlook.com");

    expect(patches).toEqual([]);
    expect(appended).toEqual([
      {
        type: "element",
        tagName: "span",
        properties: { className: ["link-indicator"], ariaHidden: "true" },
        children: [{ type: "raw", value: ICONS.mail }],
      },
    ]);
  });

  it("leaves a link inside the sub-site and an anchor alone", () => {
    expect(runLink("/articles/2026-01-01-foo/")).toEqual({
      patches: [],
      appended: [],
    });
    expect(runLink("#tools")).toEqual({ patches: [], appended: [] });
    expect(runLink("relative/path")).toEqual({ patches: [], appended: [] });
  });

  it("leaves a scheme it does not navigate with alone", () => {
    expect(runLink("tel:+1")).toEqual({ patches: [], appended: [] });
  });

  it("keeps the tab for an image-only link and drops the glyph", () => {
    const { patches, appended } = runLink("https://example.com/a", "");

    expect(patches).toEqual([
      { key: "target", value: "_blank" },
      { key: "rel", value: "noopener" },
    ]);
    expect(appended).toEqual([]);
  });

  it("ignores a node without an href", () => {
    expect(runLink(undefined)).toEqual({ patches: [], appended: [] });
  });
});

describe("the rendered pipeline", () => {
  /**
   * Renders one body through the site's steps.
   *
   * @param source - The Markdown to render.
   * @param locale - The locale whose messages the render resolves.
   * @returns The rendered HTML.
   */
  async function render(source: string, locale: string) {
    const processor = await createSatteriMarkdownProcessor({
      // The site highlights with Prism and leaves the colors to a sheet; the
      // processor's default, Shiki, writes them into the markup as a style
      // attribute and wraps every line in a span of its own.
      syntaxHighlight: "prism",
      // Each step declares the part of the visitor context it reads, which is
      // narrower than the processor's own contract, so the list is cast where it
      // crosses into that contract.
      hastPlugins:
        markdownPlugins as unknown as SatteriProcessorOptions["hastPlugins"],
    });
    const { code } = await processor.render(source, {
      fileURL: new URL(`file:///content/post/${locale}.mdx`),
    });

    return code;
  }

  it("localizes a footnote's label and its back reference", async () => {
    const source = "正文[^a]与再次引用[^a]。\n\n[^a]: 注释。\n";
    const zh = await render(source, "zh-hans");
    const en = await render(source, "en");

    expect(zh).toContain('id="footnote-label">脚注</h2>');
    expect(zh).toContain('aria-label="返回引用 1"');
    expect(zh).toContain('aria-label="返回引用 1-2"');
    expect(zh).not.toContain("Back to reference");
    expect(zh).not.toContain("↩");
    expect(zh).toContain(
      'aria-hidden="true"><!-- Material Symbols: keyboard_return -->',
    );
    expect(en).toContain('id="footnote-label">Footnotes</h2>');
    expect(en).not.toContain("返回引用");
  });

  it("puts the controls, label and code in one figure inside a frame", async () => {
    const html = await render("```yaml\nloader: glob\n```\n", "zh-hans");
    const captionEnd = html.indexOf("</figcaption>");

    expect(html).toContain('<div class="code-block-frame">');
    expect(html).toContain('<figure class="code-block" data-code-block');
    expect(html).toContain('<figcaption class="code-block-bar">');
    const buttons = html.indexOf('<div class="code-block-buttons">');
    const pin = html.indexOf('class="code-block-pin"');
    const copy = html.indexOf('class="code-block-copy"');
    const label = html.indexOf('<span class="code-block-language">');

    expect(buttons).toBeGreaterThan(-1);
    expect(pin).toBeGreaterThan(buttons);
    expect(copy).toBeGreaterThan(pin);
    expect(label).toBeGreaterThan(copy);
    expect(html).toContain('<span class="code-block-language">yaml</span>');
    expect(html).toContain('class="code-block-copy"');
    expect(html).toContain("data-copy-code");
    expect(html).toContain('aria-label="复制代码"');
    expect(html).toContain('class="code-block-pin"');
    expect(html).toContain("data-pin-code");
    expect(html).toContain('aria-pressed="false"');
    expect(html).toContain('aria-label="固定代码块"');
    // Each button's two glyphs arrive as `raw` nodes and leave as elements:
    // the four `<svg>` tags are what proves the step ran before the parse.
    expect((html.match(/<svg\b/g) ?? []).length).toBe(4);
    expect(captionEnd).toBeGreaterThan(-1);
    expect(html.slice(captionEnd + "</figcaption>".length).trimStart()).toMatch(
      /^<pre\b/,
    );
    expect(html.trimEnd().endsWith("</pre></figure></div>")).toBe(true);
  });

  it("splits a fenced block into numbered lines, keeping its text whole", async () => {
    const html = await render("```js\nconst a = 1;\nconst b = 2;\n```\n", "en");

    expect((html.match(/<span class="line">/g) ?? []).length).toBe(2);
    expect((html.match(/<span class="line-text">/g) ?? []).length).toBe(2);
    // One feed between the two lines: the break out of a line stays a text
    // node of its own, so the block's text is the source's. The highlighter
    // drops the fence's final break, so the last line ends without one.
    expect(
      (html.match(/<span class="line-feed">\n<\/span>/g) ?? []).length,
    ).toBe(1);
  });

  it("draws a task item's box as a glyph and keeps the input", async () => {
    const html = await render("- [x] done\n- [ ] todo\n", "en");

    expect(html).toContain(
      '<span class="task-checkbox is-checked" aria-hidden="true">' +
        "<!-- Material Symbols: check_box (FILL=1) -->",
    );
    expect(html).toContain(
      '<span class="task-checkbox" aria-hidden="true">' +
        "<!-- Material Symbols: check_box_outline_blank -->",
    );
    // The input stays for the state a screen reader reads, and the class makes
    // it take no room in the flow.
    expect((html.match(/class="task-checkbox-input"/g) ?? []).length).toBe(2);
    expect(html).toContain('<input type="checkbox" checked disabled');
  });

  it("gives an inline code span that is a color the swatch class", async () => {
    const html = await render(
      "- `#318700` and `rgb(49, 135, 0)`\n\n| a |\n| - |\n| `#fff` |\n",
      "en",
    );

    expect(html).toContain(
      '<code class="color-code" style="--shar-color-code: #318700">#318700</code>',
    );
    expect(html).toContain(
      'style="--shar-color-code: rgb(49, 135, 0)">rgb(49, 135, 0)</code>',
    );
    expect(html).toContain(
      '<code class="color-code" style="--shar-color-code: #fff">#fff</code>',
    );
  });

  it("leaves a fenced block's code, and a word, undecorated", async () => {
    const html = await render(
      "```css\n#318700\n```\n\nA `olive` word.\n",
      "en",
    );

    expect(html).not.toContain("color-code");
    expect(html).toContain("<code>olive</code>");
  });

  it("marks a link that leaves the sub-site and opens it in a new tab", async () => {
    const html = await render(
      "[out](https://www.deviantart.com/name) and [hub](https://stevehsu.link)",
      "en",
    );

    expect(html).toContain(
      '<a href="https://www.deviantart.com/name" target="_blank" rel="noopener">',
    );
    const indicator = html.match(
      /<span class="link-indicator" aria-hidden="true">[\s\S]*?<\/span>/,
    )?.[0];
    expect(indicator).toMatch(
      /^<span class="link-indicator" aria-hidden="true"><!-- Material Symbols: arrow_outward --><svg\b/,
    );
    expect(indicator).toMatch(/<\/svg><\/span>$/);
    expect(html).toContain('<a href="https://stevehsu.link">');
  });

  it("gives a mailto link the envelope instead of a tab", async () => {
    const html = await render(
      "[mail](mailto:stevehsudrawing@outlook.com)",
      "en",
    );

    expect(html).toContain('<a href="mailto:stevehsudrawing@outlook.com">');
    expect(html).toContain(
      'aria-hidden="true"><!-- Material Symbols: mail -->',
    );
    expect(html).not.toContain("arrow_outward");
  });

  it("leaves a link inside the sub-site and an anchor alone", async () => {
    const html = await render("[post](/articles/foo/) and [top](#tools)", "en");

    expect(html).toContain('<a href="/articles/foo/">post</a>');
    expect(html).toContain('<a href="#tools">top</a>');
    expect(html).not.toContain("link-indicator");
    expect(html).not.toContain('target="_blank"');
  });

  it("keeps an image-only link's tab and drops its glyph", async () => {
    const html = await render(
      "[![alt](/articles/images/a.webp)](https://example.com/a)",
      "en",
    );

    expect(html).toContain('target="_blank" rel="noopener"');
    expect(html).not.toContain("link-indicator");
  });
});

describe("markdownPlugins", () => {
  it("runs the heading ids before the permalinks that point at them", () => {
    expect(markdownPlugins).toHaveLength(10);
    expect(typeof markdownPlugins[0]).toBe("function");
    expect(markdownPlugins[1]).toBe(markdownHeadings);
    expect(markdownPlugins[2]).toBe(markdownFootnotes);
    expect(markdownPlugins[3]).toBe(markdownStep);
    expect(markdownPlugins[4]).toBe(markdownAlerts);
    expect(markdownPlugins[5]).toBe(markdownCodeBlocks);
    expect(markdownPlugins[6]).toBe(markdownCodeLineNumbers);
    expect(markdownPlugins[7]).toBe(markdownColors);
    expect(markdownPlugins[8]).toBe(markdownLinks);
  });

  it("leaves the raw-html parse last, after every step that inserts one", () => {
    expect(markdownPlugins.at(-1)).toBe(markdownRawHtml);
  });
});

describe("parseAlertMarker", () => {
  it("reads a bare marker", () => {
    expect(parseAlertMarker("[!NOTE]")).toEqual({ kind: "note", title: "" });
  });

  it("reads the title written after the marker", () => {
    expect(parseAlertMarker("[!TIP] 先看文档")).toEqual({
      kind: "tip",
      title: "先看文档",
    });
  });

  it("matches the kind without regard to case, as GitHub does", () => {
    expect(parseAlertMarker("[!warning]")).toEqual({
      kind: "warning",
      title: "",
    });
  });

  it("ignores the whitespace around the line", () => {
    expect(parseAlertMarker("  [!CAUTION]  ")).toEqual({
      kind: "caution",
      title: "",
    });
  });

  it("reports a kind that is not one of the five as a marker", () => {
    expect(parseAlertMarker("[!NOTEA]")).toEqual({ kind: "notea", title: "" });
  });

  it("leaves a bracketed word inside a sentence alone", () => {
    expect(parseAlertMarker("见 [!NOTE]")).toBeNull();
  });

  it("needs a closing bracket", () => {
    expect(parseAlertMarker("[!NOTE")).toBeNull();
  });

  it("needs whitespace before the title", () => {
    expect(parseAlertMarker("[!NOTE]标题")).toBeNull();
  });
});

describe("tableOfContents", () => {
  const headings = [
    { depth: 1, slug: "title", text: "Title" },
    { depth: 2, slug: "引言", text: "引言" },
    { depth: 3, slug: "一份清单", text: "一份清单" },
    { depth: 2, slug: "footnote-label", text: "Footnotes" },
    { depth: 4, slug: "too-deep", text: "Too deep" },
  ];

  it("lists h2 and h3 only", () => {
    expect(tableOfContents(headings).map((heading) => heading.slug)).toEqual([
      "引言",
      "一份清单",
    ]);
  });

  it("drops the renderer's footnote label", () => {
    const slugs = tableOfContents(headings).map((heading) => heading.slug);

    expect(slugs).not.toContain("footnote-label");
  });

  it("returns nothing for an article without headings", () => {
    expect(tableOfContents([])).toEqual([]);
  });
});

describe("markdownRawHtml", () => {
  /**
   * Runs the raw-html visitor over one piece of HTML.
   *
   * @param value - The HTML the raw node carries.
   * @returns The nodes the visitor replaced it with.
   */
  function parse(value: string) {
    let nodes: ReturnType<typeof markdownRawNodes> = [];
    markdownRawHtml.raw(
      { type: "raw", value },
      {
        replaceNode: (_node, replacement) => {
          nodes = markdownRawNodes(replacement);
        },
      },
    );
    return nodes;
  }

  /**
   * Types the replacement the visitor handed the context.
   *
   * @param nodes - The replacement, as the context receives it.
   * @returns The same nodes, with the fields the assertions read.
   */
  function markdownRawNodes(nodes: readonly unknown[]) {
    return nodes as readonly {
      type: string;
      tagName?: string;
      properties?: Record<string, unknown>;
    }[];
  }

  it("parses the icon's markup into elements", () => {
    const nodes = parse(ICONS.keyboardReturn);
    const svg = nodes.find((node) => node.tagName === "svg");

    expect(nodes.map((node) => node.type)).toContain("element");
    expect(svg?.properties?.xmlns).toBe("http://www.w3.org/2000/svg");
    expect(svg?.properties?.viewBox).toBe("0 0 24 24");
  });

  it("exposes every icon without surrounding whitespace", () => {
    for (const svg of Object.values(ICONS)) {
      expect(svg).toMatch(/^(?:<!--[\s\S]*?-->)?<svg\b/);
      expect(svg).not.toMatch(/-->\s+<svg\b/);
      expect(svg.endsWith("</svg>")).toBe(true);
    }
  });

  it("parses an icon into its comment and element without text nodes", () => {
    expect(parse(ICONS.arrowOutward).map((node) => node.type)).toEqual([
      "comment",
      "element",
    ]);
  });

  it("writes the parser's namespaced key as the attribute it names", () => {
    const properties = parse(ICONS.link2).find(
      (node) => node.tagName === "svg",
    )?.properties;

    expect(Object.keys(properties ?? {})).not.toContain(":xmlns");
  });

  it("parses a piece of HTML once, however often it appears", () => {
    expect(parse(ICONS.link2)).toBe(parse(ICONS.link2));
  });
});
