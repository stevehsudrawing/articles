// The extracted Material Symbols glyphs, imported once so every component reads
// the same set. `?raw` keeps the SVG's `currentColor` fill, which is the whole
// reason the glyphs are inlined rather than served as files.
import add from "./assets/icons/add.svg?raw";
import arrowDropDown from "./assets/icons/arrow_drop_down.svg?raw";
import arrowOutward from "./assets/icons/arrow_outward.svg?raw";
import arrowUpward from "./assets/icons/arrow_upward.svg?raw";
import check from "./assets/icons/check.svg?raw";
import checkBox from "./assets/icons/check_box.svg?raw";
import checkBoxOutlineBlank from "./assets/icons/check_box_outline_blank.svg?raw";
import chevronLeft from "./assets/icons/chevron_left.svg?raw";
import chevronRight from "./assets/icons/chevron_right.svg?raw";
import close from "./assets/icons/close.svg?raw";
import closeFullscreen from "./assets/icons/close_fullscreen.svg?raw";
import contentCopy from "./assets/icons/content_copy.svg?raw";
import contrast from "./assets/icons/contrast.svg?raw";
import darkMode from "./assets/icons/dark_mode.svg?raw";
import eventAvailable from "./assets/icons/event_available.svg?raw";
import firstPage from "./assets/icons/first_page.svg?raw";
import formatSize from "./assets/icons/format_size.svg?raw";
import info from "./assets/icons/info.svg?raw";
import keyboardArrowDown from "./assets/icons/keyboard_arrow_down.svg?raw";
import keyboardReturn from "./assets/icons/keyboard_return.svg?raw";
import language from "./assets/icons/language.svg?raw";
import lastPage from "./assets/icons/last_page.svg?raw";
import license from "./assets/icons/license.svg?raw";
import lightMode from "./assets/icons/light_mode.svg?raw";
import lightbulb from "./assets/icons/lightbulb.svg?raw";
import link2 from "./assets/icons/link_2.svg?raw";
import mail from "./assets/icons/mail.svg?raw";
import menu from "./assets/icons/menu.svg?raw";
import openInFull from "./assets/icons/open_in_full.svg?raw";
import openInNew from "./assets/icons/open_in_new.svg?raw";
import person from "./assets/icons/person.svg?raw";
import publish from "./assets/icons/publish.svg?raw";
import pushPin from "./assets/icons/push_pin.svg?raw";
import pushPinFill from "./assets/icons/push_pin-fill.svg?raw";
import remove from "./assets/icons/remove.svg?raw";
import report from "./assets/icons/report.svg?raw";
import rssFeed from "./assets/icons/rss_feed.svg?raw";
import sell from "./assets/icons/sell.svg?raw";
import serifFill from "./assets/icons/serif-fill.svg?raw";
import serif from "./assets/icons/serif.svg?raw";
import settingsFill from "./assets/icons/settings-fill.svg?raw";
import share from "./assets/icons/share.svg?raw";
import smsFailed from "./assets/icons/sms_failed.svg?raw";
import update from "./assets/icons/update.svg?raw";
import warning from "./assets/icons/warning.svg?raw";

/**
 * Strips the layout whitespace around a raw SVG glyph.
 *
 * The extracted files put the provenance comment on one line, start the root
 * `<svg>` on the next and end with a newline. Inside an inline wrapper those
 * newlines become whitespace text nodes and show as a space beside the glyph,
 * so trim the ends and the whitespace between the comment and the root element
 * while leaving the comment and the SVG body unchanged.
 *
 * @param svg - The raw contents of an icon SVG file.
 * @returns The fragment with no surrounding whitespace.
 */
function normalizeIcon(svg: string): string {
  return svg.trim().replace(/^(<!--[\s\S]*?-->)\s+(?=<svg\b)/, "$1");
}

/** The glyphs the site uses, by the name the extraction tool wrote. */
export const ICONS = {
  add: normalizeIcon(add),
  arrowDropDown: normalizeIcon(arrowDropDown),
  arrowOutward: normalizeIcon(arrowOutward),
  arrowUpward: normalizeIcon(arrowUpward),
  check: normalizeIcon(check),
  checkBox: normalizeIcon(checkBox),
  checkBoxOutlineBlank: normalizeIcon(checkBoxOutlineBlank),
  chevronLeft: normalizeIcon(chevronLeft),
  chevronRight: normalizeIcon(chevronRight),
  close: normalizeIcon(close),
  closeFullscreen: normalizeIcon(closeFullscreen),
  contentCopy: normalizeIcon(contentCopy),
  contrast: normalizeIcon(contrast),
  darkMode: normalizeIcon(darkMode),
  eventAvailable: normalizeIcon(eventAvailable),
  firstPage: normalizeIcon(firstPage),
  formatSize: normalizeIcon(formatSize),
  info: normalizeIcon(info),
  keyboardArrowDown: normalizeIcon(keyboardArrowDown),
  keyboardReturn: normalizeIcon(keyboardReturn),
  language: normalizeIcon(language),
  lastPage: normalizeIcon(lastPage),
  license: normalizeIcon(license),
  lightMode: normalizeIcon(lightMode),
  lightbulb: normalizeIcon(lightbulb),
  link2: normalizeIcon(link2),
  mail: normalizeIcon(mail),
  menu: normalizeIcon(menu),
  openInFull: normalizeIcon(openInFull),
  openInNew: normalizeIcon(openInNew),
  person: normalizeIcon(person),
  publish: normalizeIcon(publish),
  pushPin: normalizeIcon(pushPin),
  pushPinFill: normalizeIcon(pushPinFill),
  remove: normalizeIcon(remove),
  report: normalizeIcon(report),
  rssFeed: normalizeIcon(rssFeed),
  sell: normalizeIcon(sell),
  serifFill: normalizeIcon(serifFill),
  serif: normalizeIcon(serif),
  settingsFill: normalizeIcon(settingsFill),
  share: normalizeIcon(share),
  smsFailed: normalizeIcon(smsFailed),
  update: normalizeIcon(update),
  warning: normalizeIcon(warning),
} as const;

/** The name of a glyph in `ICONS`. */
export type IconName = keyof typeof ICONS;
