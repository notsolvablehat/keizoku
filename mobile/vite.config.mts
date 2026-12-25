import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const here = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** The newest live-update bundle released on the website (public/app-updates/latest.json); 0 before the first. */
function latestBundle(): number {
  try {
    return Number(JSON.parse(readFileSync(here("../public/app-updates/latest.json"), "utf8")).bundle) || 0;
  } catch {
    return 0;
  }
}

/**
 * Builds the Android app's web bundle from Keizoku's own screens (src/). A few modules are swapped for
 * app versions: the transport (bearer token to the server), the auth client, and Next.js-only imports.
 */
export default defineConfig(({ mode }) => ({
  root: here("."),
  publicDir: here("../public"),
  plugins: [
    react(),
    tailwindcss(),
    {
      // Only the app's own files run, and it can only talk to Keizoku's server. Inline scripts stay allowed:
      // the theme check in index.html, and Capacitor's bridge on older WebViews.
      name: "keizoku-csp",
      apply: "build",
      transformIndexHtml: () => [
        {
          tag: "meta",
          injectTo: "head-prepend",
          attrs: {
            "http-equiv": "Content-Security-Policy",
            content: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:",
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self' data:",
              "worker-src 'self' blob:",
              `connect-src 'self' data: blob: ${process.env.VITE_SERVER_URL ?? "http://10.0.2.2:3000"}`,
              "object-src 'none'",
              "base-uri 'none'",
              "form-action 'none'",
            ].join("; "),
          },
        },
      ],
    },
  ],
  resolve: {
    alias: [
      { find: /^@\/data\/source$/, replacement: here("./src/data/source.ts") },
      { find: /^@\/data\/app-extras$/, replacement: here("./src/data/app-extras.tsx") },
      { find: /^@\/data\/feel$/, replacement: here("./src/haptics.ts") },
      { find: /^@\/data\/device$/, replacement: here("./src/data/device.ts") },
      { find: /^@\/lib\/auth-client$/, replacement: here("./src/auth-client.ts") },
      { find: /^next\/link$/, replacement: here("./src/shims/link.tsx") },
      { find: /^next\/navigation$/, replacement: here("./src/shims/navigation.ts") },
      { find: /^server-only$/, replacement: here("./src/shims/server-only.ts") },
      { find: /^@\//, replacement: `${here("../src")}/` },
    ],
  },
  define: {
    "process.env.NODE_ENV": JSON.stringify(mode === "production" ? "production" : "development"),
    "process.env": "{}",
    // Which live-update bundle this build is (mobile/src/updates.tsx): the release script sets it, and an
    // Android build takes the latest released one, so a fresh install doesn't download what it already has.
    "import.meta.env.VITE_APP_BUNDLE": JSON.stringify(process.env.APP_BUNDLE ?? String(latestBundle())),
  },
  // PGlite ships its own WebAssembly and data files; Vite must not pre-bundle it.
  optimizeDeps: { exclude: ["@electric-sql/pglite"] },
  build: { outDir: here("./dist"), emptyOutDir: true, target: "es2022", chunkSizeWarningLimit: 4000 },
  server: { port: 5173, strictPort: true },
}));
