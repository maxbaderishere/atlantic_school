// In development Vite serves the app under BASE and forwards API requests and Python assets
// under /static to uvicorn on :8000.
//
// Every response must be cross-origin isolated (COOP + COEP), or the Python worker has no
// SharedArrayBuffer: no Stop and no wait(). FastAPI adds the headers in production
// (app/core/isolation.py); here the dev and preview servers add them.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import react from "@vitejs/plugin-react";
import type { Plugin, PreviewServer } from "vite";
import { defineConfig } from "vitest/config";

export const BASE = "/next/";

const BLOCKLY_MEDIA = path.resolve(import.meta.dirname, "node_modules/blockly/media");
const BLOCKLY_MEDIA_DIR = "blockly-media";

const MEDIA_TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".gif": "image/gif",
  ".mp3": "audio/mpeg",
  ".cur": "image/x-icon",
};

// Blockly loads its sprites, sounds and cursors by URL (media + "sprites.svg"). They come from the
// npm package, not a CDN: the build copies them under BASE + "blockly-media/" without hashes, and the
// dev server serves them from node_modules. Files of our own origin need no CORP header under COEP.
function blocklyMedia(): Plugin {
  return {
    name: "blockly-media",
    configureServer(server) {
      server.middlewares.use(`${BASE}${BLOCKLY_MEDIA_DIR}/`, (req, res, next) => {
        const name = path.basename(decodeURIComponent((req.url ?? "").split("?")[0] ?? ""));
        const type = MEDIA_TYPES[path.extname(name)];
        if (!readdirSync(BLOCKLY_MEDIA).includes(name) || type === undefined) {
          next();
          return;
        }
        for (const [header, value] of Object.entries(ISOLATION_HEADERS)) res.setHeader(header, value);
        res.setHeader("Content-Type", type);
        res.end(readFileSync(path.join(BLOCKLY_MEDIA, name)));
      });
    },
    generateBundle() {
      for (const name of readdirSync(BLOCKLY_MEDIA)) {
        this.emitFile({
          type: "asset",
          fileName: `${BLOCKLY_MEDIA_DIR}/${name}`,
          source: readFileSync(path.join(BLOCKLY_MEDIA, name)),
        });
      }
    },
  };
}

// The site opens with the landing page at /, outside BASE (web/Caddyfile and web_router.py do the same)
function landingAtRoot(): Plugin {
  return {
    name: "landing-at-root",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === "/" || req.url?.startsWith("/?")) req.url = `${BASE}landing.html`;
        next();
      });
    },
  };
}

const API_SERVER = process.env.MCIDE_API ?? "http://localhost:8000";

const ISOLATION_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

const PYODIDE_URL = /PYODIDE_URL = "([^"]+)"/.exec(
  readFileSync(path.resolve(import.meta.dirname, "src/core/config.ts"), "utf8"),
)![1]!;

// The student's Python reaches only the game commands, the mc package and Pyodide: the policy of the
// worker's script, as in web/Caddyfile and web_router.py (tests/test_worker_csp.py)
function pythonWorkerPolicy(): Plugin {
  const addPolicy = (server: Pick<PreviewServer, "middlewares">) => {
    server.middlewares.use((req, res, next) => {
      if (/\/py-worker[^/]*\.(ts|js)(\?|$)/.test(req.url ?? "")) {
        const host = req.headers.host ?? "";
        res.setHeader(
          "Content-Security-Policy",
          `default-src 'none'; script-src 'self' ${PYODIDE_URL} 'wasm-unsafe-eval'; connect-src ${host}/api/execute ${host}/api/events ${host}/static/mc.zip ${PYODIDE_URL}; worker-src 'none'`,
        );
      }
      next();
    });
  };
  return { name: "python-worker-policy", configureServer: addPolicy, configurePreviewServer: addPolicy };
}

const proxy = Object.fromEntries(
  ["/api", "/static", "/docs", "/openapi.json"].map((path) => [path, API_SERVER]),
);

export default defineConfig({
  base: BASE,
  plugins: [react(), blocklyMedia(), landingAtRoot(), pythonWorkerPolicy()],
  server: { headers: ISOLATION_HEADERS, proxy },
  preview: { headers: ISOLATION_HEADERS, proxy },
  build: {
    outDir: "dist",
    sourcemap: true,
    // A lesson picture inlined as a data: URL is an unsafe address for Markdown, which would show
    // the text instead of the picture: files of src/lessons are never inlined.
    assetsInlineLimit: (file) => (file.includes("/src/lessons/") ? false : undefined),
    // Libraries go in chunks of their own: the app's code changes often, they do not (browser cache).
    // Blockly is only in the chunk of the lazy /blocks route. Astryx and Blockly are each one piece
    // bigger than Vite's 500 kB default, hence the limit; the app's own chunks stay far below it.
    // Monaco is only in the chunk of the lazy /ide route; it is one piece of about 4016 kB, hence 4100.
    chunkSizeWarningLimit: 4100,
    rolldownOptions: {
      // The app and the landing page: two pages that share the libraries' chunks
      input: {
        app: path.resolve(import.meta.dirname, "index.html"),
        landing: path.resolve(import.meta.dirname, "landing.html"),
      },
      output: {
        codeSplitting: {
          groups: [
            { name: "react", test: /node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/ },
            // Markdown is needed only by the editor pages (lesson text). Without
            // includeDependenciesRecursively: false the group pulls in the Astryx code it shares with
            // every page, and index.html preloads it everywhere; now it is about 100 kB, editors only.
            {
              name: "astryx-markdown",
              test: /node_modules[\\/]@astryxdesign[\\/]core[\\/]dist[\\/]Markdown[\\/]/,
              includeDependenciesRecursively: false,
            },
            { name: "astryx", test: /node_modules[\\/]@astryxdesign[\\/]/ },
            { name: "blockly", test: /node_modules[\\/]blockly[\\/]/ },
            { name: "monaco", test: /node_modules[\\/]monaco-editor[\\/]/ },
            // FullCalendar (v7 brings Preact and the Temporal polyfill) is only in the chunk of the
            // schedule tab of the teacher panel
            {
              name: "fullcalendar",
              test: /node_modules[\\/](@fullcalendar|@full-ui|preact|temporal-polyfill)[\\/]/,
            },
          ],
        },
      },
    },
  },
  worker: { format: "es" },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}", "src/**/*.test.{ts,tsx}"],
    // A cold start of jsdom, Astryx and Blockly under load can take longer than the default 5 s;
    // the tests themselves take well under a second.
    testTimeout: 15_000,
  },
});
