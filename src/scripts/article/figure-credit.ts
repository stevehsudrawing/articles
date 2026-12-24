/**
 * Initializes figure-credit disclosures: native details still open and close
 * from their summaries, while script adds Escape, outside-click and print
 * behavior.
 */

/** Returns the current article's figure-credit disclosures. */
function creditPanels(): HTMLDetailsElement[] {
  return [...document.querySelectorAll(".article-body .figure-credit")].filter(
    (panel): panel is HTMLDetailsElement => panel instanceof HTMLDetailsElement,
  );
}

/**
 * Registers closing gestures and temporary print expansion for credits.
 */
export function initFigureCredits(): void {
  let openedForPrint: HTMLDetailsElement[] = [];

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Node ? event.target : null;
    if (!target) return;
    for (const panel of creditPanels()) {
      if (panel.open && !panel.contains(target)) panel.open = false;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    let closed = false;
    for (const panel of creditPanels()) {
      if (!panel.open) continue;
      panel.open = false;
      closed = true;
    }
    // The lightbox's own Esc closes the dialog; when the press only closed the
    // panel, cancel the default so the dialog stays open.
    if (closed) event.preventDefault();
  });

  window.addEventListener("beforeprint", () => {
    openedForPrint = [];
    for (const panel of creditPanels()) {
      if (panel.open) continue;
      panel.open = true;
      openedForPrint.push(panel);
    }
  });

  window.addEventListener("afterprint", () => {
    for (const panel of openedForPrint) panel.open = false;
    openedForPrint = [];
  });
}
