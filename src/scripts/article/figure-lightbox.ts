/**
 * Initializes the article's native figure dialog. `showModal()` supplies the
 * top layer, backdrop and Escape handling; script opens the dialog from its
 * trigger, follows the lazy image's resolved source and handles the stage click.
 */

/**
 * Registers the dialog behavior for every figure in the current article.
 */
export function initFigureLightbox(): void {
  for (const trigger of document.querySelectorAll(".figure-lightbox-trigger")) {
    const dialog = trigger
      .closest(".article-figure")
      ?.querySelector("dialog.figure-lightbox");
    if (!(dialog instanceof HTMLDialogElement)) continue;

    const stage = dialog.querySelector(".figure-lightbox-stage");
    const image = stage?.querySelector("img");
    const openLink = dialog.querySelector(".figure-lightbox-open");
    const closeButton = dialog.querySelector("[data-figure-lightbox-close]");
    if (!(image instanceof HTMLImageElement)) continue;

    // The stage's image is lazy, so `currentSrc` is empty until it starts; the
    // open link follows it on `load` as well as on open.
    const useImage = (): void => {
      if (openLink instanceof HTMLAnchorElement) {
        openLink.href = image.currentSrc || image.src;
      }
    };

    const showDialog = (): void => {
      // A second press while the modal is open would throw.
      if (dialog.open) return;
      dialog.showModal();
      useImage();
    };

    const closeDialog = (): void => {
      dialog.close();
    };

    trigger.addEventListener("click", showDialog);
    image.addEventListener("load", useImage);
    if (closeButton) closeButton.addEventListener("click", closeDialog);
    if (stage) {
      stage.addEventListener("click", (event) => {
        if (event.target === stage) closeDialog();
      });
    }
  }
}
