import type { SchemaContext } from "astro/content/config";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { defineCollection } from "astro:content";
import {
  assertAlertMarkers,
  assertContentLayout,
  EXTENSION,
  isArticleFolder,
  isDocumentSlug,
} from "./content-layout";
import { localeIdentities, type Locale } from "./i18n/locales";

/**
 * A license resolved to the display values a reader sees. An article's byline
 * and a figure's credit panel both render from this one shape; a literal
 * figure license also passes its own text and destination in it.
 */
export interface LicenseEntry {
  /** The name the page shows. */
  label: string;
  /** Its full name or additional notes. */
  title?: string;
  /** Where it goes; a license with nothing to link to omits it. */
  url?: string;
}

/**
 * The message keys that define one row of the license vocabulary. The visible
 * label, full title and, where there is one, destination are localized copy.
 */
export interface LicenseDefinition {
  /** The message key for the short label shown in bylines and credits. */
  labelKey: string;
  /** The message key for the full title shown as the label's explanation. */
  titleKey: string;
  /** The message key for the localized destination; absent for no destination. */
  urlKey?: string;
}

/**
 * The license vocabulary: the only values `license` accepts, in schema order.
 * IDs are stable across languages; each row only names the messages that hold
 * its label, full title and optional destination in a reader's locale.
 *
 * `All-Rights-Reserved` has no `urlKey`, because there is nothing to link to
 * when reuse is not granted; the article page renders its label as plain text.
 */
export const LICENSES = {
  "All-Rights-Reserved": {
    labelKey: "text-license-label-all-rights-reserved",
    titleKey: "text-license-title-all-rights-reserved",
  },
  "CC0-1.0": {
    labelKey: "text-license-label-cc0-1-0",
    titleKey: "text-license-title-cc0-1-0",
    urlKey: "url-license-cc0-1-0",
  },
  "CC-BY-4.0": {
    labelKey: "text-license-label-cc-by-4-0",
    titleKey: "text-license-title-cc-by-4-0",
    urlKey: "url-license-cc-by-4-0",
  },
  "CC-BY-SA-4.0": {
    labelKey: "text-license-label-cc-by-sa-4-0",
    titleKey: "text-license-title-cc-by-sa-4-0",
    urlKey: "url-license-cc-by-sa-4-0",
  },
  "CC-BY-ND-4.0": {
    labelKey: "text-license-label-cc-by-nd-4-0",
    titleKey: "text-license-title-cc-by-nd-4-0",
    urlKey: "url-license-cc-by-nd-4-0",
  },
  "CC-BY-NC-4.0": {
    labelKey: "text-license-label-cc-by-nc-4-0",
    titleKey: "text-license-title-cc-by-nc-4-0",
    urlKey: "url-license-cc-by-nc-4-0",
  },
  "CC-BY-NC-SA-4.0": {
    labelKey: "text-license-label-cc-by-nc-sa-4-0",
    titleKey: "text-license-title-cc-by-nc-sa-4-0",
    urlKey: "url-license-cc-by-nc-sa-4-0",
  },
  "CC-BY-NC-ND-4.0": {
    labelKey: "text-license-label-cc-by-nc-nd-4-0",
    titleKey: "text-license-title-cc-by-nc-nd-4-0",
    urlKey: "url-license-cc-by-nc-nd-4-0",
  },
} as const satisfies Record<string, LicenseDefinition>;

/** One value of the vocabulary. */
export type LicenseId = keyof typeof LICENSES;

/** The ids, in table order, for the schema's enum. */
const LICENSE_IDS = Object.keys(LICENSES) as [LicenseId, ...LicenseId[]];

/** `YYYY-MM-DD`, the only shape a frontmatter date may take. */
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * A license's version: digits and dots, so `1.0` and `1.1.0` are both valid. A
 * document that never carried a version leaves the field out.
 */
const VERSION = /^\d+(\.\d+)*$/;

/** A tag: lowercase and hyphenated, so it can be a message-key fragment too. */
const TAG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * The one tag slug a route already owns.
 *
 * The tag index and the tag pages paginate under a literal `page` segment, so a
 * tag named `page` would want `/tags/page/`, which is where `tags/page/1/`
 * lives. Reserving it keeps one URL meaning one page; `webpage` says the same
 * thing without a route behind it.
 */
const RESERVED_TAG = "page";

/** The message a date without quotes gets, wherever it is written. */
const QUOTED_DATE = 'Write the date in quotes, as "YYYY-MM-DD".';

/**
 * The message a declared cover without a description gets.
 *
 * A cover is artwork, and it is the only source of what `og:image:alt` says, so
 * the field is required rather than falling back to the article's title - which
 * names the article instead of the picture.
 */
const COVER_ALT_REQUIRED =
  "A cover needs an alt: describe what the picture shows, in this file's language.";

/** How long a cover's alt may be: a label rather than a caption. */
const COVER_ALT_MAX = 120;

/**
 * Rejects a frontmatter date that YAML parsed as a `Date` object.
 *
 * `date: 2026-10-11` is not the string `2026-10-11` but a date, which cannot be
 * compared with the folder name and can render as the previous day in a
 * negative-offset timezone.
 *
 * @param field - The field's name, as the author writes it.
 * @param value - The field's value, straight from the frontmatter.
 * @param entry - The entry's path, relative to the locale folder.
 * @throws If the value is a `Date`, which means the quotes are missing.
 */
function assertQuotedDate(field: string, value: unknown, entry: string): void {
  if (value instanceof Date) {
    const date = value.toISOString().slice(0, 10);
    throw new Error(
      `Quote the ${field} in ${entry}: an unquoted YAML date is a Date object, not a string. Write ${field}: "${date}".`,
    );
  }
}

/**
 * Builds one locale collection's `generateId`, which derives an entry's `id`
 * from its path and checks what the path states.
 *
 * The id is the article folder's name, because that folder name is the slug,
 * so every locale of one article derives the same id from the same folder. The
 * folder also states the article's date, so this is the one place that can
 * compare it with the frontmatter's: the callback receives the entry path and
 * the unvalidated frontmatter, while a schema sees only the data. The
 * parameter's type restates the loader's own, which the loader does not export.
 *
 * @param locale - The identity of the collection this callback serves.
 * @returns The loader's `generateId` callback.
 * @throws If the entry is not `<slug>/<locale>.mdx`, if the folder name is not
 * `<YYYY-MM-DD>-<id>`, if a date is unquoted, or if the two dates disagree.
 */
export function articleId(locale: Locale) {
  return ({
    entry,
    data,
  }: {
    entry: string;
    base: URL;
    data: Record<string, unknown>;
  }): string => {
    const segments = entry.split("/");
    const file = segments.pop();
    const folder = segments.pop();

    if (!file || !folder || segments.length > 0) {
      throw new Error(
        `An article is one folder plus one file: ${entry} must be src/content/articles/<YYYY-MM-DD>-<id>/${locale}${EXTENSION}.`,
      );
    }

    if (file === "index.md" || file === "index.mdx") {
      throw new Error(
        `An article is one file per locale: rename ${entry} to ${folder}/${locale}${EXTENSION}.`,
      );
    }

    if (file !== `${locale}${EXTENSION}`) {
      throw new Error(
        `The ${locale} file of "${folder}" must be named ${locale}${EXTENSION}, not ${file}: ${entry}.`,
      );
    }

    if (!isArticleFolder(folder)) {
      throw new Error(
        `Article folder must be named <YYYY-MM-DD>-<id>, for example 2026-10-11-hello-world: "${folder}" in ${entry}.`,
      );
    }

    assertQuotedDate("date", data.date, entry);
    assertQuotedDate("updated", data.updated, entry);

    const folderDate = folder.slice(0, 10);

    if (typeof data.date === "string" && data.date !== folderDate) {
      throw new Error(
        `Folder date ${folderDate} and frontmatter date ${data.date} disagree in ${entry}. Make them the same day.`,
      );
    }

    return folder;
  };
}

/** One kind of legal document, whose collection and messages share a name. */
type LegalKind = "license" | "policy";

/**
 * Derives a legal document's id from its path: `<slug>/<locale>`.
 *
 * The folder is the slug and the file name is the locale, so both are in the
 * id and the collection's readers can answer "this locale's documents" and
 * "this document's locales" from the id alone - no `lang` field to keep in
 * step and no second look at the path. The guard in `content-layout.ts` fails
 * the build first, but these checks run inside the loader, where a wrong id
 * would otherwise be a URL.
 *
 * @param kind - The document kind, which the messages and the example name.
 * @returns The loader's `generateId` function.
 */
function documentId(kind: LegalKind) {
  const noun = kind === "license" ? "license" : "policy";
  const label = kind === "license" ? "License" : "Policy";
  const folderName = kind === "license" ? "licenses" : "policies";
  const example =
    kind === "license" ? "restricted-artworks" : "shar-comment-terms";
  return ({
    entry,
  }: {
    entry: string;
    base: URL;
    data: Record<string, unknown>;
  }): string => {
    const segments = entry.split("/");
    const file = segments.pop();
    const folder = segments.pop();

    if (!file || !folder || segments.length > 0) {
      throw new Error(
        `A ${noun} is one folder plus one file: ${entry} must be src/content/${folderName}/<slug>/<locale>${EXTENSION}.`,
      );
    }

    const locale = file.endsWith(EXTENSION)
      ? file.slice(0, -EXTENSION.length)
      : file;

    if (
      file !== `${locale}${EXTENSION}` ||
      !localeIdentities.some((identity) => identity === locale)
    ) {
      throw new Error(
        `A ${noun}'s file is named after a locale, one of ${localeIdentities.join(", ")}: ${entry} must be src/content/${folderName}/${folder}/<locale>${EXTENSION}.`,
      );
    }

    if (!isDocumentSlug(folder)) {
      throw new Error(
        `${label} folder must be a lowercase hyphenated slug, for example ${example}: "${folder}" in ${entry}.`,
      );
    }

    return `${folder}/${locale}`;
  };
}

/**
 * Builds the schema every locale's articles are validated against.
 *
 * The fields are identical in every locale; the only difference is the `lang`
 * the factory injects, so an article's language is the file it lives in rather
 * than a field an author can get wrong.
 *
 * @param locale - The identity of the locale whose file the collection reads.
 * @returns The function Astro calls with its schema context.
 */
export function articleSchema(locale: Locale) {
  return ({ image }: SchemaContext) =>
    z
      .object({
        title: z
          .string()
          .min(1, "An article needs a title: it is rendered as the H1."),
        description: z
          .string()
          .min(
            1,
            "An article needs a description: it is the lede and the card's text.",
          ),
        date: z.string().regex(DATE, QUOTED_DATE),
        license: z.enum(LICENSE_IDS, "Use one of the license values."),
        author: z.string().min(1).optional(),
        updated: z.string().regex(DATE, QUOTED_DATE).optional(),
        tags: z
          .array(
            z
              .string()
              .regex(
                TAG,
                "A tag is lowercase and hyphenated, like seed-article.",
              )
              .refine(
                (tag) => tag !== RESERVED_TAG,
                `"${RESERVED_TAG}" is a reserved tag: it names the pagination segment, so use "webpage" for that idea.`,
              ),
          )
          .optional(),
        draft: z.boolean().default(false),
        cover: z
          .object({
            light: image(),
            dark: image().optional(),
            // One description for the artwork, which both halves show, so a
            // dark twin never has to describe itself twice.
            alt: z
              .string({ error: COVER_ALT_REQUIRED })
              .min(1, COVER_ALT_REQUIRED)
              .max(
                COVER_ALT_MAX,
                `Keep a cover's alt under ${COVER_ALT_MAX} characters: it is a label, not a caption.`,
              ),
          })
          .optional(),
        licenseUrl: z
          .url("Write licenseUrl as a full URL, including its scheme.")
          .optional(),
      })
      .transform((data) => ({ ...data, lang: locale }));
}

/**
 * Builds the schema every legal document of one kind is validated against.
 *
 * One collection per kind serves every locale, because a document's language
 * is its file name; `sourceLocale` names the language the text was written
 * in, which the file name cannot tell. There is no `date`: a document is not a
 * dated post, and `effectiveDate` is the field that carries that meaning.
 * There is no `draft` either - a published file is a published document, and
 * an unpublished one would put a row in front of a page that does not exist.
 *
 * @param kind - The document kind, which the messages name.
 * @returns The function Astro calls with its schema context.
 */
function documentSchema(kind: LegalKind) {
  const noun = kind === "license" ? "license" : "policy";
  return () =>
    z.object({
      title: z.string().min(1, `A ${noun} needs a title: it is the page's H1.`),
      description: z
        .string()
        .min(1, `A ${noun} needs a description: it is the lede.`),
      version: z
        .string()
        .regex(VERSION, 'Write the version as digits and dots, as "1.0".')
        .optional(),
      effectiveDate: z.string().regex(DATE, QUOTED_DATE),
      sourceLocale: z
        .string()
        .refine(
          (value) => (localeIdentities as readonly string[]).includes(value),
          "Write a locale identity from src/i18n/locales.ts.",
        ),
    });
}

/**
 * The layout the loaders below assume, checked where it cannot be skipped.
 *
 * This runs at module scope because Astro evaluates a page's frontmatter once
 * per rendered route: a route with no paths to render never runs it, which is
 * exactly the state a mistyped file name produces. Measured - with the only
 * article renamed to `zh-Hans.mdx`, a check in the article route let the build
 * finish and the site was simply one article shorter.
 */
assertContentLayout();
assertAlertMarkers();

/**
 * One collection per article locale, named after its identity: every collection
 * reads the same `src/content/articles/`, and each matches only that locale's
 * file, so a collection name, a file name and a `lang` value are one string.
 */
const articleCollections = Object.fromEntries(
  localeIdentities.map((locale) => [
    locale,
    defineCollection({
      loader: glob({
        pattern: `**/${locale}${EXTENSION}`,
        base: "./src/content/articles",
        generateId: articleId(locale),
      }),
      schema: articleSchema(locale),
    }),
  ]),
);

/**
 * The licenses collection: one loader for every document and every locale.
 *
 * A route renders one locale's page, so it already knows which file it wants
 * and the collection needs no per-locale copy; `generateId` writes the slug and
 * the locale into the id, which is what the readers filter on.
 */
const licenseCollection = defineCollection({
  loader: glob({
    pattern: `**/*${EXTENSION}`,
    base: "./src/content/licenses",
    generateId: documentId("license"),
  }),
  schema: documentSchema("license"),
});

/**
 * The policies collection: the same shape as the licenses, in its own
 * directory, with the comments terms of use as its first document.
 */
const policyCollection = defineCollection({
  loader: glob({
    pattern: `**/*${EXTENSION}`,
    base: "./src/content/policies",
    generateId: documentId("policy"),
  }),
  schema: documentSchema("policy"),
});

/**
 * The collections the site reads, one map per kind.
 *
 * Merged with `Object.assign` rather than a spread: a spread of the article
 * map erases the key types Astro reads to type every entry, while an
 * intersection keeps both.
 */
export const collections = Object.assign({}, articleCollections, {
  licenses: licenseCollection,
  policies: policyCollection,
});
