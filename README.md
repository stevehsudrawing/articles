# Steve Hsu (什五)'s Articles

The source of Steve Hsu (什五)'s personal blog. The site is built with Astro and
published with GitHub Pages at <https://stevehsu.link/articles>.

## 1. Browser Support

Every page is static HTML and CSS, and no page downloads a JavaScript file.

| Browser | Supported | Scroll effects | Best Experience |
| ------- | --------- | -------------- | --------------- |
| Chrome  | ≥ 120     | ≥ 116          | ≥ 135           |
| Edge    | ≥ 120     | ≥ 116          | ≥ 135           |
| Firefox | ≥ 121     | ≥ 159          | Not yet         |
| Safari  | ≥ 17.2    | ≥ 26           | Not yet         |

`Supported` is a fixed browser floor: at or above this line every non-cosmetic
ungated style applies and every baseline script stays within the syntax,
built-ins and browser APIs available there. Features above the floor are
enhancements: their absence leaves that baseline page usable. Below the floor
the page is still served and is not blocked, but its appearance and behavior are
not guaranteed.

`Scroll effects` is where the effects driven by the reader's scroll position
arrive: the reading-progress line and ring on an article, the seam under the
header, and the mark on the table of contents' current section. They are pure
CSS, gated by `@supports`, and simply absent before that version.

`Best Experience` is where every `@supports`-gated enhancement is present. It is
not a separate promise: below it, the enhancements are absent, while `Supported`
styles and scripts continue to work.

## 2. License

The site's code is source-available, not open source: its terms are in
[LICENSE.md](./LICENSE.md), and they do not permit deploying it. Each article
declares its own license in its frontmatter.
