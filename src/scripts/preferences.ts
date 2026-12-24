/**
 * Browser-safe preference contracts shared by the site's client entries.
 *
 * Storage formats and document event names live here so the theme and comments
 * controls read and write one vocabulary. The module imports neither site
 * configuration nor localized markup.
 */

/** The theme choices a reader can store. */
export type ThemeChoice = "auto" | "light" | "dark";

/** The concrete theme applied to the document. */
export type ResolvedTheme = "light" | "dark";

/** The detail carried by a comments preference change event. */
export interface CommentsPreferenceChangeDetail {
  enabled: boolean;
}

/** The localStorage key of the reader's theme choice. */
export const THEME_PREFERENCE_KEY = "theme";

/** The localStorage key of the reader's comments preference. */
export const COMMENTS_PREFERENCE_KEY = "sharComments";

/** The document event that keeps comments controls in step. */
export const COMMENTS_PREFERENCE_EVENT = "shar:comments-change";

/**
 * Checks whether an arbitrary value is one of the stored theme choices.
 *
 * @param value - The value to inspect.
 * @returns Whether the value is a theme choice.
 */
export function isThemeChoice(value: unknown): value is ThemeChoice {
  return value === "auto" || value === "light" || value === "dark";
}

/**
 * Parses a stored theme value, treating absent and unknown values as auto.
 *
 * @param stored - The raw stored value.
 * @returns The theme choice represented by the value.
 */
export function parseThemeChoice(stored: string | null): ThemeChoice {
  return stored === "light" || stored === "dark" ? stored : "auto";
}

/**
 * Resolves a theme choice against the current system color scheme.
 *
 * @param choice - The reader's stored choice.
 * @param systemDark - Whether the system currently prefers dark colors.
 * @returns The concrete theme to apply.
 */
export function resolveTheme(
  choice: ThemeChoice,
  systemDark: boolean,
): ResolvedTheme {
  return choice === "auto" ? (systemDark ? "dark" : "light") : choice;
}

/**
 * Parses the stored comments preference.
 *
 * @param stored - The raw stored value.
 * @returns Whether comments were explicitly enabled.
 */
export function parseCommentsPreference(stored: string | null): boolean {
  return stored === "true";
}

/**
 * Reads the comments preference, treating unavailable storage as disabled.
 *
 * @returns Whether comments are enabled.
 */
export function readCommentsPreference(): boolean {
  try {
    return parseCommentsPreference(
      localStorage.getItem(COMMENTS_PREFERENCE_KEY),
    );
  } catch {
    return false;
  }
}

/**
 * Persists the comments preference when storage is available.
 *
 * @param enabled - Whether comments are enabled.
 */
export function writeCommentsPreference(enabled: boolean): void {
  try {
    localStorage.setItem(COMMENTS_PREFERENCE_KEY, String(enabled));
  } catch {
    // The in-page event still keeps controls in step without persistent storage.
  }
}

/**
 * Reads a boolean detail from a comments preference event.
 *
 * @param event - The event dispatched on the document.
 * @returns The explicit enabled value, or undefined for an unrecognized detail.
 */
export function readCommentsPreferenceChange(
  event: Event,
): boolean | undefined {
  if (!(event instanceof CustomEvent)) return undefined;
  const detail: unknown = event.detail;
  if (typeof detail !== "object" || detail === null || !("enabled" in detail)) {
    return undefined;
  }
  const enabled = detail.enabled;
  return typeof enabled === "boolean" ? enabled : undefined;
}

/**
 * Announces a comments preference change to every client on the page.
 *
 * @param enabled - Whether comments are enabled.
 */
export function announceCommentsPreference(enabled: boolean): void {
  const detail: CommentsPreferenceChangeDetail = { enabled };
  document.dispatchEvent(
    new CustomEvent<CommentsPreferenceChangeDetail>(COMMENTS_PREFERENCE_EVENT, {
      detail,
    }),
  );
}
