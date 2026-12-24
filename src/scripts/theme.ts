/**
 * Applies the reader's theme choice and keeps the document's theme-dependent
 * chrome in step.
 *
 * Bootstrap ships no automatic dark mode, so `auto` is resolved against the
 * system preference here. `data-theme-choice` records the choice for the
 * header's labels, while `data-bs-theme` is the concrete theme the page renders.
 */

import {
  isThemeChoice,
  parseThemeChoice,
  resolveTheme,
  THEME_PREFERENCE_KEY,
} from "./preferences";

const systemDark = matchMedia("(prefers-color-scheme: dark)");
const root = document.documentElement;

/**
 * Applies the stored choice to the document, favicons and option buttons.
 */
function applyTheme(): void {
  const choice = parseThemeChoice(localStorage.getItem(THEME_PREFERENCE_KEY));
  const resolved = resolveTheme(choice, systemDark.matches);
  root.dataset.bsTheme = resolved;
  root.dataset.themeChoice = choice;

  // The icon pairs are split by `media`, which follows the system rather than
  // a stored choice; pointing each icon at the resolved side makes the tab agree
  // with the page while the media attributes remain for the scriptless case.
  for (const icon of document.querySelectorAll('link[rel="icon"]')) {
    const href = icon.getAttribute("href");
    if (!href) continue;
    icon.setAttribute(
      "href",
      href.replace(/-(light|dark)(?=\.[a-z]+$)/, `-${resolved}`),
    );
  }

  for (const item of document.querySelectorAll("button[data-theme-option]")) {
    const selected = item.getAttribute("data-theme-option") === choice;
    item.classList.toggle("active", selected);
    if (selected) {
      item.setAttribute("aria-current", "true");
    } else {
      item.removeAttribute("aria-current");
    }
  }
}

applyTheme();
document.addEventListener("DOMContentLoaded", applyTheme);
systemDark.addEventListener("change", applyTheme);
document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const chosen = target?.closest("button[data-theme-option]");
  if (!(chosen instanceof HTMLButtonElement)) return;

  const choice = chosen.dataset.themeOption;
  if (!isThemeChoice(choice)) return;
  localStorage.setItem(THEME_PREFERENCE_KEY, choice);
  const details = chosen.closest("details");
  if (details instanceof HTMLDetailsElement) details.open = false;
  applyTheme();
});
