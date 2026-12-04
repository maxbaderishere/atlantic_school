// Vite for the React front end. The app is served by FastAPI under BASE until it replaces the old
// pages (docs/PLAN_react_migration.md, phase 7); in development Vite serves it and passes the API
// and the old /static files to uvicorn on :8000.
//
// Every response must be cross-origin isolated (COOP + COEP), or the Python worker has no
// SharedArrayBuffer: no Stop and no wait(). FastAPI adds the headers in production
// (app/middleware/isolation.py); here the dev and preview servers add them.

import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export const BASE = "/next/";

const API_SERVER = process.env.MCIDE_API ?? "http://localhost:8000";

const ISOLATION_HEADERS = {
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Embedder-Policy": "require-corp",
};

const proxy = Object.fromEntries(
  ["/api", "/static", "/docs", "/openapi.json"].map((path) => [path, API_SERVER]),
);

export default defineConfig({
  base: BASE,
  plugins: [react()],
  server: { headers: ISOLATION_HEADERS, proxy },
  preview: { headers: ISOLATION_HEADERS, proxy },
  build: { outDir: "dist", sourcemap: true },
  worker: { format: "es" },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./tests/setup.ts"],
    include: ["tests/**/*.test.{ts,tsx}", "src/**/*.test.{ts,tsx}"],
  },
});
