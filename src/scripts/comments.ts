/**
 * Initializes the article comments opt-in: applies the stored preference,
 * creates the giscus client only after consent and synchronizes the widget's
 * theme with the page without loading giscus before that choice.
 */

import {
  announceCommentsPreference,
  COMMENTS_PREFERENCE_EVENT,
  readCommentsPreference,
  readCommentsPreferenceChange,
  writeCommentsPreference,
} from "./preferences";

const section = document.querySelector("[data-article-comments]");

if (section instanceof HTMLElement) {
  const gate = section.querySelector("[data-comments-gate]");
  const container = section.querySelector(".giscus");
  const enable = section.querySelector("[data-comments-enable]");

  if (
    gate instanceof HTMLElement &&
    container instanceof HTMLElement &&
    enable instanceof HTMLButtonElement
  ) {
    const theme = (): string | undefined =>
      document.documentElement.dataset.bsTheme === "dark"
        ? section.dataset.themeDark
        : section.dataset.themeLight;

    const bound = new WeakSet<HTMLIFrameElement>();
    const loaded = new WeakSet<HTMLIFrameElement>();
    const frames = (): HTMLIFrameElement[] =>
      [...container.querySelectorAll("iframe.giscus-frame")].filter(
        (frame): frame is HTMLIFrameElement =>
          frame instanceof HTMLIFrameElement,
      );

    const postTheme = (): void => {
      for (const frame of frames()) {
        if (!loaded.has(frame)) continue;
        frame.contentWindow?.postMessage(
          { giscus: { setConfig: { theme: theme() } } },
          "https://giscus.app",
        );
      }
    };

    const syncTheme = (): void => {
      for (const frame of frames()) {
        if (bound.has(frame)) continue;
        bound.add(frame);
        frame.addEventListener("load", () => {
          loaded.add(frame);
          postTheme();
        });
      }
      postTheme();
    };

    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-bs-theme"],
    });
    observer.observe(container, { childList: true, subtree: true });

    let client: HTMLScriptElement | null = null;

    const createClient = (): void => {
      const script = document.createElement("script");
      client = script;
      script.src = "https://giscus.app/client.js";
      script.async = true;
      script.crossOrigin = "anonymous";
      Object.assign(script.dataset, {
        repo: section.dataset.repo,
        repoId: section.dataset.repoId,
        category: section.dataset.category,
        categoryId: section.dataset.categoryId,
        mapping: "specific",
        term: section.dataset.term,
        strict: "1",
        reactionsEnabled: "1",
        emitMetadata: "0",
        inputPosition: "top",
        theme: theme(),
        lang: section.dataset.lang,
        loading: "lazy",
      });
      container.append(script);
    };

    const setEnabled = (enabled: boolean): void => {
      gate.hidden = enabled;
      container.hidden = !enabled;
      if (enabled) {
        if (!client) createClient();
      } else {
        // The client script lives in the container, so the iframe and the
        // script leave together; the old reference must go too.
        container.replaceChildren();
        client = null;
      }
    };

    document.addEventListener(COMMENTS_PREFERENCE_EVENT, (event) => {
      setEnabled(
        readCommentsPreferenceChange(event) ?? readCommentsPreference(),
      );
    });

    enable.addEventListener("click", () => {
      writeCommentsPreference(true);
      setEnabled(true);
      announceCommentsPreference(true);
    });

    setEnabled(readCommentsPreference());
    section.hidden = false;
    const tocItem = document.querySelector("[data-toc-comments]");
    if (tocItem instanceof HTMLElement) tocItem.hidden = false;
  }
}
