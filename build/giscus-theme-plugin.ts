import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as sass from "sass";
import { BASE } from "../site.config.mjs";

/**
 * One giscus theme stylesheet: its entry source and the file emitted in
 * `dist/`.
 */
interface ThemeFile {
  /** The entry stylesheet under `src/styles/giscus/`. */
  entry: string;
  /** The emitted file, relative to `dist/`. */
  file: string;
}

/** The project root, `dev/articles/`. */
const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** The giscus theme source directory. */
const SOURCE_DIR = resolve(ROOT, "src/styles/giscus");

/** The two themes and where each one is emitted. */
const THEMES: readonly ThemeFile[] = [
  { entry: resolve(SOURCE_DIR, "light.scss"), file: "giscus/light.css" },
  { entry: resolve(SOURCE_DIR, "dark.scss"), file: "giscus/dark.css" },
];

/** Every stylesheet whose change requires a theme recompile in dev. */
const WATCHED = [
  ...THEMES.map((theme) => theme.entry),
  resolve(SOURCE_DIR, "_tokens.scss"),
  resolve(SOURCE_DIR, "_loading.scss"),
  resolve(ROOT, "src/styles/_palette.scss"),
  resolve(ROOT, "src/styles/_roles.scss"),
  resolve(ROOT, "src/styles/_syntax.scss"),
  resolve(ROOT, "src/styles/_font-stacks.scss"),
];

/** The URL paths the browser requests, with and without the site's base. */
const URL_FILES: ReadonlyMap<string, string> = new Map(
  THEMES.flatMap((theme) => [
    [`${BASE}/${theme.file}`, theme.file] as const,
    [`/${theme.file}`, theme.file] as const,
  ]),
);

/**
 * The structural slice of Rollup's plugin context the plugin uses.
 */
interface EmitContext {
  /** Emits one asset into the bundle. */
  emitFile(asset: { type: "asset"; fileName: string; source: string }): void;
}

/**
 * The structural slice of Vite's dev server the plugin uses.
 */
interface DevServer {
  /** The watched files, with their change event. */
  watcher: {
    /** Adds files to the watcher. */
    add(paths: string[]): void;
    /** Subscribes to a change event. */
    on(event: "change", listener: (file: string) => void): void;
  };
  /** The dev server's middleware stack. */
  middlewares: {
    /** Registers one middleware. */
    use(
      handler: (
        req: { method?: string; url?: string },
        res: {
          /** Sets one response header. */
          setHeader(name: string, value: string): void;
          /** Ends the response. */
          end(body?: string): void;
        },
        next: (error?: unknown) => void,
      ) => void,
    ): void;
  };
  /** The server's hot-update channel. */
  ws: {
    /** Sends one message to connected clients. */
    send(message: { type: "full-reload" }): void;
  };
}

/**
 * The structural slice of a Vite plugin the factory provides.
 */
interface Plugin {
  /** The plugin's unique name. */
  name: string;
  /** Emits the compiled theme stylesheets. */
  generateBundle(this: EmitContext): void;
  /** Serves the theme stylesheets in dev and watches their sources. */
  configureServer(server: DevServer): void;
}

/**
 * Compiles one theme entry to CSS with the site's Sass settings.
 *
 * @param entry - The absolute entry stylesheet path.
 * @returns The compiled CSS.
 */
function compileTheme(entry: string): string {
  return sass.compile(entry, {
    style: "compressed",
    loadPaths: [resolve(ROOT, "node_modules")],
    silenceDeprecations: [
      "import",
      "global-builtin",
      "color-functions",
      "if-function",
    ],
  }).css;
}

/**
 * The theme file a request path names, if any.
 *
 * @param pathname - The request URL path, without its query string.
 * @returns The emitted file name, or `undefined` for another path.
 */
function themeFileFor(pathname: string): string | undefined {
  return URL_FILES.get(pathname);
}

/**
 * Builds the plugin that compiles and serves the two giscus themes.
 *
 * The stylesheets are emitted at `dist/giscus/`, outside the `_astro/`
 * directory `scripts/purge-css.mjs` rewrites, and served from the same URLs in
 * dev with CORS and no caching. The iframe is a separate origin, so both
 * headers are needed for its stylesheet request to succeed.
 *
 * @returns The Vite plugin.
 */
export function giscusThemePlugin(): Plugin {
  return {
    name: "giscus-theme-plugin",
    generateBundle() {
      for (const theme of THEMES) {
        this.emitFile({
          type: "asset",
          fileName: theme.file,
          source: compileTheme(theme.entry),
        });
      }
    },
    configureServer(server) {
      server.watcher.add(WATCHED);
      server.watcher.on("change", (file) => {
        if (WATCHED.includes(file)) server.ws.send({ type: "full-reload" });
      });
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split("?")[0] ?? "";
        const file = themeFileFor(pathname);
        if (!file) return next();
        if (req.method !== "GET" && req.method !== "HEAD") return next();

        const theme = THEMES.find((candidate) => candidate.file === file);
        if (!theme) return next();

        let css: string;
        try {
          css = compileTheme(theme.entry);
        } catch (error) {
          next(error);
          return;
        }

        res.setHeader("Content-Type", "text/css; charset=utf-8");
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cache-Control", "no-store");
        res.end(req.method === "HEAD" ? undefined : css);
      });
    },
  };
}
