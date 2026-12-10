/**
 * An article figure's placement and credit contract.
 *
 * A figure is placed by two independent props: `float` decides whether the
 * following prose wraps beside it, and `align` decides the side. Both the class
 * list and the one pair that cannot be drawn live here, so the component states
 * no placement rule of its own and a test can reach every case.
 *
 * The sides and the float are refinements of the wide standard view: the class
 * list is emitted whatever the viewport, and `base.scss` draws those classes
 * only from `lg` up while the page is in the standard view. Below `lg`, and in
 * the comfortable view at any width, every figure is the same centered,
 * unfloated block.
 *
 * The credit and license types live here too: the component turns authored
 * props into one panel, and a test can reach both the shape and the
 * "exactly one source" guard.
 */

import type { LicenseEntry, LicenseId } from "./content.config";

/** The base class an article figure's `<figure>` carries. */
export const FIGURE_CLASS = "article-figure";

/** The side an article figure sits on, or the side it floats to. */
export type FigureAlign = "left" | "center" | "right";

/** An article figure's two independent placement props. */
export interface FigurePlacement {
  /**
   * Whether the following prose wraps beside the figure, from `lg` up in the
   * standard view. A float needs a side.
   */
  float?: boolean;
  /**
   * The side the figure sits on, or floats to: centered by default, and
   * effective only from `lg` up in the standard view.
   */
  align?: FigureAlign;
}

/**
 * The class list an article figure's `<figure>` carries.
 *
 * `float` decides whether the following prose wraps beside the figure and
 * `align` decides the side, so the two are independent: unfloated, the figure
 * is a block in the column placed by its margins; floated, it takes the side
 * and the text flows past it. Both props refine the wide standard view only:
 * below `lg` and in the comfortable view the figure is centered and unfloated
 * whatever they say.
 *
 * @param placement - The figure's two placement props.
 * @returns The base class first, then the align modifier, then `--float`.
 * @throws Error when `float` meets an `align` of `"center"`, which is also the
 *   default: text cannot wrap a centered float.
 */
export function figurePlacement({
  float = false,
  align = "center",
}: FigurePlacement): string[] {
  if (float && align === "center") {
    throw new Error(
      'An article figure cannot float and center at once: align defaults to "center", and text cannot wrap a centered float. Use align="left" or align="right" with float.',
    );
  }

  return [
    FIGURE_CLASS,
    `${FIGURE_CLASS}--${align}`,
    ...(float ? [`${FIGURE_CLASS}--float`] : []),
  ];
}

/** A named destination a figure's credit links to. */
export interface FigureLink {
  /** The text the page shows. */
  label: string;
  /** Where it goes; without it the label is plain text. */
  url?: string;
}

/** A figure's source and anything the credit has to add. */
export interface FigureCredit {
  /** The picture's creator, when it is not the article's author. */
  author?: string;
  /** The page or collection the picture came from. */
  source?: FigureLink;
  /** Anything further the credit says, in the article's language. */
  note?: string;
}

/** The fields every license source shares. */
interface FigureLicenseBase {
  /** The rights holder, when it is not the article's author. */
  holder?: string;
  /** Text the label does not say, rendered under its row. */
  note?: string;
}

/**
 * A figure's license, as the author writes it: exactly one source.
 *
 * `id` reads the vocabulary's row, `document` names a license document this
 * site publishes by slug, and `label`/`url` is a literal entry for a license
 * that is neither. Every branch declares the keys it does not use `?: never`,
 * because TypeScript's excess-property check on a union consults every branch:
 * a key left out of one branch would otherwise leak in through another.
 *
 * The component narrows the branches with `!== undefined` checks; the guard is
 * for values that reached it from MDX, which the props type does not check.
 */
export type FigureLicense = FigureLicenseBase &
  (
    | { id: LicenseId; document?: never; label?: never }
    | { document: string; id?: never; label?: never }
    | (LicenseEntry & { id?: never; document?: never })
  );

/** Which of a license's three sources was written. */
export type FigureLicenseKind = "id" | "document" | "label";

/** The three source keys, in the order the error names them. */
const FIGURE_LICENSE_KINDS = ["id", "document", "label"] as const;

/**
 * Reads which source a figure's license used.
 *
 * @param license - The authored license.
 * @param figure - A name for the figure, used in the error.
 * @returns The one source that is set.
 * @throws When zero or more than one source is set.
 */
export function figureLicenseKind(
  license: FigureLicense,
  figure = "The figure",
): FigureLicenseKind {
  const present = FIGURE_LICENSE_KINDS.filter(
    (key) => license[key] !== undefined,
  );
  if (present.length !== 1) {
    throw new Error(
      `${figure} needs exactly one license source: id, document or label; received ${present.length === 0 ? "none" : present.join(" and ")}.`,
    );
  }
  return present[0];
}
