// The build's one answer to "is this text a CSS color?".
//
// The question is the specification's, not a pattern's: `<color>` includes the
// legacy comma syntax, `none` in place of a channel, `calc()` inside a
// function and the `color()` profiles, and a pattern would be a second copy of
// that grammar to keep in step. The grammar itself lives in the `@csstools/*`
// packages the PostCSS color plugins run on; they are build-only, and nothing
// here reaches the client bundle.

import { color, SyntaxFlag } from "@csstools/css-color-parser";
import {
  parseComponentValue,
  type ComponentValue,
} from "@csstools/css-parser-algorithms";
import { tokenize } from "@csstools/css-tokenizer";

/**
 * The forms a legal `<color>` can take that never get a square.
 *
 * Every notation the grammar reports is a legal CSS color notation, so the
 * refusal cannot be a list of notations: what the site declines is a *form*,
 * and the grammar names each form with a flag.
 *
 * - `NamedColor`, `ColorKeyword` - `olive`, `transparent`, `currentColor`: a
 *   word in prose is text before it is a value, and a reader of the source
 *   should see code.
 * - `ColorMix`, `ColorMixVariadic` - `color-mix()` names a recipe of colors,
 *   not a color.
 * - `RelativeColorSyntax`, `RelativeAlphaSyntax` - the value is computed from
 *   another color, so the text does not name the color it draws.
 * - `ContrastColor` - no browser has shipped `contrast-color()`.
 * - `Experimental` - the grammar marks the syntax unstable.
 * - `HasVariableAlpha` - a value is read from a `var()`, so the text names no
 *   color.
 */
const REFUSED_FLAGS: readonly SyntaxFlag[] = [
  SyntaxFlag.NamedColor,
  SyntaxFlag.ColorKeyword,
  SyntaxFlag.ColorMix,
  SyntaxFlag.ColorMixVariadic,
  SyntaxFlag.RelativeColorSyntax,
  SyntaxFlag.RelativeAlphaSyntax,
  SyntaxFlag.ContrastColor,
  SyntaxFlag.Experimental,
  SyntaxFlag.HasVariableAlpha,
];

/**
 * Parses one component value, treating a syntax error as no value at all.
 *
 * @param text - The text to parse.
 * @returns The component value, or `undefined` when the text is not one.
 */
function componentValueOf(text: string): ComponentValue | undefined {
  try {
    return parseComponentValue(tokenize({ css: text }));
  } catch {
    // The tokenizer throws on an unterminated string or a bad escape, and a
    // code span can hold any text at all.
    return undefined;
  }
}

/**
 * Whether a code span's entire text is one CSS color this site draws.
 *
 * Whitespace is decided before the grammar is asked: a span padded with spaces
 * is text that happens to contain a color, which is GitHub's own rule and what
 * keeps the square's value identical to what the author wrote.
 *
 * @param text - The span's text, exactly as written.
 * @returns `true` when the text is one `<color>` and no refused form.
 */
export function isColorCode(text: string): boolean {
  if (text !== text.trim()) {
    return false;
  }
  const node = componentValueOf(text);
  if (!node) {
    return false;
  }
  const data = color(node);
  if (!data) {
    return false;
  }
  return !REFUSED_FLAGS.some((flag) => data.syntaxFlags.has(flag));
}
