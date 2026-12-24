/**
 * Wires the header's menus and preference controls after the markup is parsed.
 *
 * Native disclosures already open and close from their summaries. This entry
 * adds outside-click, scrim and Escape closing, keeps both rendered copies of
 * the comments switches synchronized, and writes the locale before following
 * the main site link.
 */

import {
  announceCommentsPreference,
  COMMENTS_PREFERENCE_EVENT,
  readCommentsPreference,
  readCommentsPreferenceChange,
  writeCommentsPreference,
} from "./preferences";

const commentsGroup = document.querySelector("[data-comments-group]");
if (commentsGroup instanceof HTMLElement) {
  const toggles = [
    ...document.querySelectorAll("[data-comments-toggle]"),
  ].filter(
    (toggle): toggle is HTMLInputElement => toggle instanceof HTMLInputElement,
  );

  const setAll = (enabled: boolean): void => {
    for (const toggle of toggles) toggle.checked = enabled;
  };

  setAll(readCommentsPreference());

  for (const toggle of toggles) {
    toggle.addEventListener("change", () => {
      const enabled = toggle.checked;
      writeCommentsPreference(enabled);
      setAll(enabled);
      announceCommentsPreference(enabled);
    });
  }

  document.addEventListener(COMMENTS_PREFERENCE_EVENT, (event) => {
    setAll(readCommentsPreferenceChange(event) ?? readCommentsPreference());
  });
}

// These controls cannot act without script, so their groups ship hidden and
// are revealed only after the handlers above are ready.
for (const group of document.querySelectorAll(
  "[data-theme-group], [data-comments-group]",
)) {
  if (group instanceof HTMLElement) group.hidden = false;
}

const openMenus = (): HTMLDetailsElement[] =>
  [...document.querySelectorAll("details.site-menu[open]")].filter(
    (menu): menu is HTMLDetailsElement => menu instanceof HTMLDetailsElement,
  );

// `name` already makes current browsers' menus exclusive; this applies the same
// rule where the attribute is unavailable.
for (const menu of document.querySelectorAll("details.site-menu")) {
  if (!(menu instanceof HTMLDetailsElement)) continue;
  menu.addEventListener("toggle", () => {
    if (!menu.open) return;
    for (const other of openMenus()) {
      if (other !== menu) other.open = false;
    }
  });
}

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const menu of openMenus()) {
    menu.open = false;
    const summary = menu.querySelector("summary");
    if (summary instanceof HTMLElement) summary.focus();
  }
});

// A click inside a menu belongs to it, except on the scrim behind a narrow
// panel. Any click outside an open menu closes that menu.
document.addEventListener("click", (event) => {
  const target = event.target instanceof Node ? event.target : null;
  if (!target) return;
  for (const menu of openMenus()) {
    if (menu.contains(target)) {
      if (
        !(target instanceof Element) ||
        !target.closest("[data-menu-scrim]")
      ) {
        continue;
      }
    }
    menu.open = false;
  }
});

// Following the hub link records this locale's tag in the shared `lang` key.
for (const link of document.querySelectorAll("[data-main-site]")) {
  if (!(link instanceof HTMLAnchorElement)) continue;
  link.addEventListener("click", () => {
    const language = link.dataset.lang;
    if (language) localStorage.setItem("lang", language);
  });
}
