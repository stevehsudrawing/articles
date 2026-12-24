/**
 * Wires the article's sticky tools: reading size and typeface, the comfortable
 * width, the share and copy actions, and disclosure panels.
 *
 * The bar is rendered once per article. Its controls that require script ship
 * hidden and are revealed only after the handlers are registered.
 */

import {
  DEFAULT_READING_SCALE,
  READING_SCALES,
  readingScalePercent,
} from "../reading";

const bar = document.querySelector(".article-tools");
const root = document.documentElement;

if (bar instanceof HTMLElement) {
  const steps = [...READING_SCALES];
  const fallback = Math.max(steps.indexOf(DEFAULT_READING_SCALE), 0);
  const elements = <T extends HTMLElement>(selector: string): T[] =>
    [...bar.querySelectorAll(selector)].filter(
      (item): item is T => item instanceof HTMLElement,
    );
  const first = (selector: string): HTMLElement | null => {
    const item = bar.querySelector(selector);
    return item instanceof HTMLElement ? item : null;
  };

  const status = first("[data-reading-status]");
  const readingSliders = [
    ...bar.querySelectorAll("[data-reading-slider]"),
  ].filter(
    (slider): slider is HTMLInputElement => slider instanceof HTMLInputElement,
  );
  const readingLabels = elements("[data-reading-label]");
  const stepControls = elements("[data-reading-step]");
  const disclosureToggles = elements("[data-disclosure-toggle]");
  const sizeToggle = first(".article-tools-size");
  const viewToggle = first("[data-view-toggle]");
  const scroller = first(".article-tools-scroll");

  // The Share row ships disabled, because the Web Share API exists on some
  // platforms only. Enabling it before the reveal keeps a browser without the
  // API from ever painting the row as usable; the dropup and Copy URL stay
  // available either way.
  if (typeof navigator.share === "function") {
    for (const link of elements("[data-share-link]")) {
      link.classList.remove("disabled");
      link.removeAttribute("aria-disabled");
    }
  }

  for (const control of elements("[data-needs-script]")) {
    control.hidden = false;
  }

  // The bar's bottom is the layout's bottom in the dock and comfort views, so
  // the bar starts to lift when the layout's end enters the viewport. A
  // zero-height sentinel after the bar tracks that edge.
  const sentinel = document.createElement("span");
  sentinel.setAttribute("aria-hidden", "true");
  sentinel.style.cssText = "display: block; block-size: 0";
  bar.after(sentinel);

  const lifted = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      if (entry) bar.toggleAttribute("data-lifted", entry.isIntersecting);
    },
    { threshold: 0 },
  );
  lifted.observe(sentinel);

  // The current step is read back from the document, so the controls and a
  // later script share one source of truth.
  const current = (): number => {
    const index = steps.findIndex(
      (step) => String(step) === root.dataset.readingScale,
    );
    return index === -1 ? fallback : index;
  };

  /**
   * Applies one reading scale to the document and updates every control.
   *
   * @param index - The selected index in the reading scale table.
   * @param announce - Whether to write the change to the shared live region.
   */
  const apply = (index: number, announce: boolean): void => {
    const scale = steps[index];
    if (scale === undefined) return;
    const value = String(scale);
    const percent = `${Math.round(readingScalePercent(scale))}%`;
    root.dataset.readingScale = value;
    root.style.setProperty("--shar-reading-scale", value);

    for (const control of stepControls) {
      const direction = Number(control.dataset.readingStep);
      const done = direction < 0 ? index === 0 : index === steps.length - 1;
      control.setAttribute("aria-disabled", String(done));
    }

    for (const slider of readingSliders) {
      slider.value = String(index);
      slider.setAttribute("aria-valuetext", percent);
    }

    for (const label of readingLabels) {
      label.dataset.current = String(
        Number(label.dataset.readingLabel) === index,
      );
    }

    // The range already announces its own value through `aria-valuetext`;
    // writing the shared live region on every slider input would say the same
    // change twice. Only the step buttons pass `true`.
    if (announce && status) status.textContent = percent;
  };

  /**
   * Resolves a disclosure trigger's controlled panel.
   *
   * @param toggle - The trigger carrying `aria-controls`.
   * @returns The trigger and its panel, when that panel exists.
   */
  const disclosureParts = (
    toggle: HTMLElement,
  ): { toggle: HTMLElement; panel: HTMLElement | null } => {
    const panelId = toggle.getAttribute("aria-controls");
    const panel = panelId ? document.getElementById(panelId) : null;
    return { toggle, panel: panel instanceof HTMLElement ? panel : null };
  };

  /**
   * Opens or closes one disclosure panel.
   *
   * @param toggle - The trigger to update.
   * @param open - Whether the panel should be open.
   */
  const setDisclosure = (toggle: HTMLElement, open: boolean): void => {
    const { panel } = disclosureParts(toggle);
    if (!panel) return;
    panel.toggleAttribute("data-open", open);
    panel.inert = !open;
    toggle.setAttribute("aria-expanded", String(open));

    // The size panel's geometry is the comfortable bar's own, whose width
    // follows the reading scale. Freeze that cap while the panel is open so
    // trying a size does not move the bar or the panel; closing releases it.
    if (toggle === sizeToggle) {
      if (open && root.dataset.readingView === "comfort") {
        bar.dataset.readingSizeFrozen = "";
        bar.style.setProperty(
          "--shar-article-tools-frozen-scale",
          root.dataset.readingScale ?? "1",
        );
      } else {
        delete bar.dataset.readingSizeFrozen;
        bar.style.removeProperty("--shar-article-tools-frozen-scale");
      }
    }
  };

  /**
   * Switches between the comfortable and docked article views.
   *
   * @param comfort - Whether to use the comfortable view.
   */
  const setView = (comfort: boolean): void => {
    for (const toggle of disclosureToggles) setDisclosure(toggle, false);

    if (comfort) {
      root.dataset.readingView = "comfort";
    } else {
      delete root.dataset.readingView;
    }

    if (viewToggle) viewToggle.setAttribute("aria-pressed", String(comfort));
  };

  // The view toggle is hidden below `md` while the comfortable view can still
  // differ at some reading sizes, so the same breakpoint that hides the button
  // clears the view.
  const narrow = matchMedia("(max-width: 767.98px)");

  narrow.addEventListener("change", () => {
    if (narrow.matches && root.dataset.readingView === "comfort") {
      setView(false);
    }
  });

  /**
   * Closes the disclosure that owns a panel.
   *
   * @param panel - The panel to close.
   */
  const closeDisclosurePanel = (panel: HTMLElement): void => {
    const toggle = disclosureToggles.find(
      (candidate) => disclosureParts(candidate).panel === panel,
    );
    if (toggle) setDisclosure(toggle, false);
  };

  // The panels are outside the scroll container so it cannot clip them. The
  // open state lives on the trigger button's `aria-expanded` and the panel's
  // `data-open`: `pointerdown` closes a disclosure hit outside both, while
  // `click` toggles it.
  document.addEventListener("pointerdown", (event) => {
    const target = event.target instanceof Node ? event.target : null;
    if (!target) return;
    for (const toggle of disclosureToggles) {
      if (toggle.getAttribute("aria-expanded") !== "true") continue;
      const { panel } = disclosureParts(toggle);
      if (!toggle.contains(target) && !panel?.contains(target)) {
        setDisclosure(toggle, false);
      }
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    let closed = false;
    for (const toggle of disclosureToggles) {
      if (toggle.getAttribute("aria-expanded") !== "true") continue;
      const { panel } = disclosureParts(toggle);
      const hadFocus =
        toggle.contains(document.activeElement) ||
        Boolean(panel?.contains(document.activeElement));
      setDisclosure(toggle, false);
      if (hadFocus) toggle.focus();
      closed = true;
    }
    if (closed) event.preventDefault();
  });

  // The link controls' confirmation window: long enough to be noticed, short
  // enough that the glyph is a check rather than a second state.
  const COPIED_MS = 1500;
  const shareToggles = elements(".article-tools-share");
  const linkStatus = first("[data-link-status]");
  let copiedTimer = 0;

  /**
   * Shows one confirmation on the share trigger and its live region.
   *
   * @param message - The localized status message.
   */
  const confirmLink = (message: string): void => {
    clearTimeout(copiedTimer);
    for (const toggle of shareToggles) {
      toggle.dataset.copied = "";
    }
    if (linkStatus) linkStatus.textContent = message;

    copiedTimer = window.setTimeout(() => {
      for (const toggle of shareToggles) {
        delete toggle.dataset.copied;
      }
      if (linkStatus) linkStatus.textContent = "";
    }, COPIED_MS);
  };

  /**
   * Copies the current address and confirms only a successful write.
   *
   * @param menu - The share menu containing the Copy URL action.
   */
  const copyUrl = async (menu: HTMLElement): Promise<void> => {
    try {
      await navigator.clipboard.writeText(location.href);
    } catch {
      return;
    }

    closeDisclosurePanel(menu);
    confirmLink(linkStatus?.dataset.copyMessage ?? "");
  };

  /**
   * Opens the system share sheet from the toolbar and confirms acceptance.
   *
   * @param menu - The share menu carrying the share text.
   */
  const share = async (menu: HTMLElement): Promise<void> => {
    closeDisclosurePanel(menu);

    try {
      await navigator.share({
        title: document.title,
        text: menu.dataset.shareText ?? "",
        url: location.href,
      });
    } catch {
      return;
    }

    confirmLink(linkStatus?.dataset.shareMessage ?? "");
  };

  const faceToggles = elements("[data-face-toggle]");

  /**
   * Applies the reading typeface and updates its pressed state.
   *
   * @param serif - Whether to use the serif face.
   */
  const setFace = (serif: boolean): void => {
    if (serif) {
      root.dataset.readingFace = "serif";
    } else {
      delete root.dataset.readingFace;
    }

    for (const toggle of faceToggles) {
      toggle.setAttribute("aria-pressed", String(serif));
    }
  };

  // Keyboard focus can reach a control clipped by the horizontal scroller.
  // Move only the scroller so the focused control and its focus ring become
  // fully visible without moving the page.
  bar.addEventListener("focusin", (event) => {
    const control =
      event.target instanceof Element
        ? event.target.closest("button, a")
        : null;
    if (!scroller || !control || !scroller.contains(control)) return;
    const viewport = scroller.getBoundingClientRect();
    const target = control.getBoundingClientRect();
    if (target.left < viewport.left) {
      scroller.scrollLeft += target.left - viewport.left;
    } else if (target.right > viewport.right) {
      scroller.scrollLeft += target.right - viewport.right;
    }
  });

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const toggleButton = target.closest("[data-disclosure-toggle]");
    if (toggleButton instanceof HTMLElement) {
      const open = toggleButton.getAttribute("aria-expanded") !== "true";
      if (open) {
        for (const other of disclosureToggles) {
          if (other !== toggleButton) setDisclosure(other, false);
        }
      }
      setDisclosure(toggleButton, open);
      return;
    }

    const copyButton = target.closest("[data-copy-url]");
    if (copyButton) {
      const menu = copyButton.closest("[data-share-menu]");
      if (menu instanceof HTMLElement) void copyUrl(menu);
      return;
    }

    const shareButton = target.closest("[data-share-link]");
    if (shareButton) {
      // `.dropdown-item.disabled` stops a pointer, not a keyboard activation,
      // so the row is guarded here as well.
      if (shareButton.getAttribute("aria-disabled") === "true") return;
      const menu = shareButton.closest("[data-share-menu]");
      if (menu instanceof HTMLElement) void share(menu);
      return;
    }

    if (target.closest("[data-face-toggle]")) {
      setFace(root.dataset.readingFace !== "serif");
      return;
    }

    if (target.closest("[data-view-toggle]")) {
      setView(root.dataset.readingView !== "comfort");
      return;
    }

    const control = target.closest("[data-reading-step]");
    if (!control) return;

    // `pointer-events: none` stops a pointer, not a keyboard activation, so the
    // range is guarded here as well.
    const next = current() + Number(control.getAttribute("data-reading-step"));
    if (next < 0 || next >= steps.length) return;
    apply(next, true);
  });

  document.addEventListener("input", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const slider = target.closest("[data-reading-slider]");
    if (!(slider instanceof HTMLInputElement)) return;
    apply(Number(slider.value), false);
  });
}
