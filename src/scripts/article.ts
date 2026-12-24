/**
 * Entry point for article pages. The code-block, figure-credit and lightbox
 * behaviors observe independent markup and register their own listeners.
 */

import { initCodeBlocks } from "./article/code-blocks";
import { initFigureCredits } from "./article/figure-credit";
import { initFigureLightbox } from "./article/figure-lightbox";

initCodeBlocks();
initFigureCredits();
initFigureLightbox();
