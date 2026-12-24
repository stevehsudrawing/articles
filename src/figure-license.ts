import type { LicenseEntry } from "./content.config";
import { figureLicenseKind, type FigureLicense } from "./figure";
import { defaultLocale, getLocale, type Locale } from "./i18n/locales";
import { licenseEntry, licenseUrl, licenseValue } from "./licenses";

/** A figure's license, resolved to what the credit panel renders. */
export interface ResolvedFigureLicense {
  /** The label and the URL the panel shows. */
  entry: LicenseEntry;
  /** The label's `lang`, when the text fell back to another locale. */
  lang?: string;
  /** The rights holder, when it is not the article's author. */
  holder?: string;
  /** Text the label does not say, rendered under its row. */
  note?: string;
}

/**
 * Resolves a figure's license to the one shape the credit panel renders.
 *
 * `id` resolves the vocabulary in the reader's locale and `label` passes the
 * literal entry through. `document` names a published license document by slug: the reader's
 * locale is read first and the default locale's text is used when that locale
 * has no file, exactly as the license catalog does. The label is always the
 * title of the text that will be linked, and the URL is that text's own locale,
 * so a reader who follows the link lands in the language the label shows.
 *
 * @param license - The authored license.
 * @param locale - The reader's locale, derived from the page's URL.
 * @param figure - A name for the figure, used in the errors.
 * @returns The entry, the fallback's `lang`, and the holder and note.
 * @throws When the license has no source or several, or a document has no file
 *   in the reader's locale or the default one.
 */
export async function resolveFigureLicense(
  license: FigureLicense,
  locale: Locale,
  figure = "The figure",
): Promise<ResolvedFigureLicense> {
  // The union promises one source, but an MDX file is not type-checked here, so
  // the guard is the only thing that catches a value with none or several.
  figureLicenseKind(license, figure);

  const base = { holder: license.holder, note: license.note };

  if (license.id !== undefined) {
    return { entry: licenseValue(locale, license.id), ...base };
  }

  if (license.label !== undefined) {
    return { entry: { label: license.label, url: license.url }, ...base };
  }

  if (license.document !== undefined) {
    let documentLocale: Locale = locale;
    let document = await licenseEntry(locale, license.document);
    if (!document) {
      documentLocale = defaultLocale;
      document = await licenseEntry(defaultLocale, license.document);
    }
    if (!document) {
      throw new Error(
        `${figure}: no license document "${license.document}" in ${locale} or ${defaultLocale}.`,
      );
    }
    return {
      entry: {
        label: document.data.title,
        url: licenseUrl(documentLocale, license.document),
      },
      ...(documentLocale === locale
        ? {}
        : { lang: getLocale(documentLocale).tag }),
      ...base,
    };
  }

  // Unreachable: the guard has already thrown for every value that gets here.
  throw new Error(`${figure}: a license needs an id, a document or a label.`);
}
