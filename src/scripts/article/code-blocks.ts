/**
 * Initializes the article's code-block controls: copy, overflow measurement and
 * the hover, keyboard and pinned expansion states.
 */

/** The measured and interactive state of one framed code block. */
interface CodeBlock {
  frame: HTMLElement;
  figure: HTMLElement;
  pre: HTMLElement;
  pin: HTMLButtonElement;
  narrowed: boolean;
  pinned: boolean;
  hovered: boolean;
  keyboard: boolean;
}

/** Updates the attributes and pin visibility of one code block. */
function renderCodeBlock(block: CodeBlock): void {
  const expanded =
    block.narrowed && (block.pinned || block.keyboard || block.hovered);

  block.frame.toggleAttribute("data-code-block-overlay", block.narrowed);
  block.frame.toggleAttribute(
    "data-code-block-pinned",
    block.narrowed && block.pinned,
  );
  block.frame.toggleAttribute("data-code-block-expanded", expanded);
  block.pin.hidden = !block.narrowed;
  block.pin.setAttribute("aria-pressed", String(block.pinned));
}

/**
 * Registers the code-block controls and observers for the current article.
 */
export function initCodeBlocks(): void {
  for (const control of document.querySelectorAll(
    ".article-body [data-needs-script]",
  )) {
    if (control instanceof HTMLElement) control.hidden = false;
  }

  // The code block's copy control. The bar is the figure's figcaption, so the
  // payload is the `pre` in the same figure and nothing else: the label and the
  // buttons stay behind.
  const COPIED_MS = 1500;
  const codeCopyButtons = [
    ...document.querySelectorAll("[data-copy-code]"),
  ].filter((button): button is HTMLElement => button instanceof HTMLElement);
  const statusElement = document.querySelector("[data-code-copy-status]");
  const codeCopyStatus =
    statusElement instanceof HTMLElement ? statusElement : null;
  let codeCopiedTimer = 0;

  /** Copies the text of the code block owning a button. */
  const copyCode = async (button: HTMLElement): Promise<void> => {
    const pre = button.closest("[data-code-block]")?.querySelector("pre");
    if (!(pre instanceof Element)) return;

    if (codeCopyStatus) codeCopyStatus.textContent = "";

    try {
      await navigator.clipboard.writeText(pre.textContent ?? "");
    } catch {
      return;
    }

    // One checked block at a time, so the check follows the last press rather
    // than marking every block the reader has copied.
    for (const other of codeCopyButtons) delete other.dataset.copied;
    button.dataset.copied = "";
    if (codeCopyStatus) {
      codeCopyStatus.textContent = codeCopyStatus.dataset.codeCopyMessage ?? "";
    }

    clearTimeout(codeCopiedTimer);
    codeCopiedTimer = window.setTimeout(() => {
      delete button.dataset.copied;
      if (codeCopyStatus) codeCopyStatus.textContent = "";
    }, COPIED_MS);
  };

  const codeBlocks = new Map<HTMLElement, CodeBlock>();
  const article = document.querySelector(".article-body");
  const codeBlockArticle = article instanceof HTMLElement ? article : null;
  const codeBlockFrames = codeBlockArticle
    ? [...codeBlockArticle.querySelectorAll(".code-block-frame")].filter(
        (frame): frame is HTMLElement => frame instanceof HTMLElement,
      )
    : [];
  let measureRequest = 0;

  const measureCodeBlocks = (): void => {
    measureRequest = 0;
    if (!codeBlockArticle || codeBlockFrames.length === 0) return;

    for (const frame of codeBlockFrames) {
      frame.setAttribute("data-code-block-measuring", "");
    }

    const articleStyle = getComputedStyle(codeBlockArticle);
    const fullWidth =
      codeBlockArticle.getBoundingClientRect().width -
      parseFloat(articleStyle.paddingLeft) -
      parseFloat(articleStyle.paddingRight) -
      parseFloat(articleStyle.borderLeftWidth) -
      parseFloat(articleStyle.borderRightWidth);
    const sizes = codeBlockFrames.map((frame) => {
      const figure = frame.querySelector(".code-block");
      if (!(figure instanceof HTMLElement)) return null;
      const rect = figure.getBoundingClientRect();
      return { width: rect.width, height: rect.height };
    });

    codeBlockFrames.forEach((frame, index) => {
      frame.removeAttribute("data-code-block-measuring");
      const block = codeBlocks.get(frame);
      const size = sizes[index];
      if (!block || !size) return;

      block.narrowed = size.width < fullWidth - 0.5;
      if (block.narrowed) {
        frame.style.setProperty("--shar-code-block-narrow", `${size.width}px`);
        frame.style.setProperty("--shar-code-block-full", `${fullWidth}px`);
        frame.style.setProperty("--shar-code-block-height", `${size.height}px`);
      } else {
        block.pinned = false;
        frame.style.removeProperty("--shar-code-block-narrow");
        frame.style.removeProperty("--shar-code-block-full");
        frame.style.removeProperty("--shar-code-block-height");
      }
      renderCodeBlock(block);
    });
  };

  const scheduleCodeBlockMeasure = (): void => {
    if (measureRequest) return;
    measureRequest = requestAnimationFrame(measureCodeBlocks);
  };

  for (const frame of codeBlockFrames) {
    const figure = frame.querySelector(".code-block");
    const pre = frame.querySelector("pre");
    const pin = frame.querySelector("[data-pin-code]");
    if (
      !(figure instanceof HTMLElement) ||
      !(pre instanceof HTMLElement) ||
      !(pin instanceof HTMLButtonElement)
    ) {
      continue;
    }

    const block: CodeBlock = {
      frame,
      figure,
      pre,
      pin,
      narrowed: false,
      pinned: false,
      hovered: false,
      keyboard: false,
    };
    codeBlocks.set(frame, block);

    figure.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || !block.narrowed) return;
      block.hovered = true;
      renderCodeBlock(block);
    });

    figure.addEventListener("pointerleave", (event) => {
      if (event.pointerType !== "mouse") return;
      block.hovered = false;
      renderCodeBlock(block);
    });

    figure.addEventListener("focusin", (event) => {
      block.keyboard =
        event.target instanceof Element &&
        event.target.matches(":focus-visible");
      renderCodeBlock(block);
    });

    figure.addEventListener("focusout", (event) => {
      if (
        event.relatedTarget instanceof Node &&
        figure.contains(event.relatedTarget)
      ) {
        return;
      }
      block.keyboard = false;
      renderCodeBlock(block);
    });
  }

  if (codeBlockArticle && codeBlockFrames.length > 0) {
    measureCodeBlocks();

    new ResizeObserver(scheduleCodeBlockMeasure).observe(codeBlockArticle);
    new MutationObserver(scheduleCodeBlockMeasure).observe(
      document.documentElement,
      {
        attributes: true,
        attributeFilter: [
          "data-reading-view",
          "data-reading-scale",
          "data-reading-face",
        ],
      },
    );
    window.addEventListener("resize", scheduleCodeBlockMeasure);
    window.addEventListener("orientationchange", scheduleCodeBlockMeasure);
    if (document.fonts) {
      void document.fonts.ready.then(scheduleCodeBlockMeasure);
      document.fonts.addEventListener("loadingdone", scheduleCodeBlockMeasure);
    }
  }

  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const codeButton = target.closest("[data-copy-code]");
    if (codeButton instanceof HTMLElement) {
      void copyCode(codeButton);
      return;
    }

    const pinButton = target.closest("[data-pin-code]");
    if (pinButton) {
      const frame = pinButton.closest(".code-block-frame");
      const block =
        frame instanceof HTMLElement ? codeBlocks.get(frame) : undefined;
      if (block?.narrowed) {
        block.pinned = !block.pinned;
        renderCodeBlock(block);
      }
    }
  });
}
