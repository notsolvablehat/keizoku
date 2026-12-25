import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";
/**
 * Only Keizoku's own files may run or load. Inline scripts stay allowed because Next.js writes its page data
 * that way on prerendered pages; everything from another site is blocked. Development needs eval and websockets.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]
    : []),
];

/** The Android app (https://localhost in its WebView) calls the API with a bearer token. */
const appCors = [
  { key: "Access-Control-Allow-Origin", value: "https://localhost" },
  { key: "Access-Control-Allow-Methods", value: "GET, POST, OPTIONS" },
  { key: "Access-Control-Allow-Headers", value: "Authorization, Content-Type" },
  { key: "Access-Control-Expose-Headers", value: "set-auth-token" },
  { key: "Access-Control-Max-Age", value: "600" },
  { key: "Vary", value: "Origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        // Tailwind only processes global CSS; uiarc's CSS modules use :global() selectors the Tailwind loader can't parse.
        condition: { not: { path: /\.module\.css$/ } },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/api/:path*", headers: appCors },
      // The app checks for live updates from its WebView (https://localhost); the zips are fetched natively.
      { source: "/app-updates/latest.json", headers: [{ key: "Access-Control-Allow-Origin", value: "https://localhost" }, { key: "Vary", value: "Origin" }, { key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;
