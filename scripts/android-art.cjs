/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script, run by hand */
// Draws the Android app's pictures from the same code as the website and the app: the launcher, widget and
// notification icons (vectors) and the lock screen's night garden (two small PNGs that LockGarden.java enlarges).
// Usage: PW=<playwright-core path> npm run art:android
const { chromium } = require(process.env.PW);
const { buildSync } = require("esbuild");
const fs = require("fs");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const RES = path.join(ROOT, "mobile/android/app/src/main/res");
const bundle = (code, o) => buildSync({ stdin: { contents: code, resolveDir: ROOT, loader: "ts" }, bundle: true, write: false, jsx: "automatic", ...o }).outputFiles[0].text;

const logo = { exports: {} };
new Function("module", "require", bundle('export { SPROUT_PATHS, SPROUT_ON_DARK } from "./src/components/pixel/logo"', { format: "cjs", platform: "node" }))(logo, require);
const { SPROUT_PATHS: P, SPROUT_ON_DARK: INK } = logo.exports;
// Android writes "x,y"; rows overlap a hair so no seam shows between them.
const rows = (d) => [...d.matchAll(/M(\d+) (\d+)h(\d+)v1/g)].map(([, x, y, w]) => `M${x},${y}h${w}v1.02h-${w}z`).join("");
const vector = (note, dp, view, move, inks) => `<?xml version="1.0" encoding="utf-8"?>
<!-- ${note} Drawn by scripts/android-art.cjs. -->
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="${dp}dp"
    android:height="${dp}dp"
    android:viewportWidth="${view}"
    android:viewportHeight="${view}">
    <group android:translateX="${move[0]}" android:translateY="${move[1]}">
${Object.entries(inks).map(([k, c]) => `        <path android:fillColor="${c}" android:pathData="${rows(P[k])}" />`).join("\n")}
    </group>
</vector>
`;
const save = (f, s) => fs.writeFileSync(path.join(RES, f), s);
save("drawable/ic_launcher_sprout.xml", vector("Keizoku's pixel sprout, the app icon everywhere, inside the adaptive-icon safe zone (3dp a pixel). Also the Android 12+ splash icon.", 108, 36, [10, 10], INK));
save("drawable/widget_sprout.xml", vector("The pixel sprout cropped tight, for the widget and the lock screen.", 24, 16, [0, 0], INK));
save("drawable/ic_stat_keizoku.xml", vector("Status-bar icon for reminders: the sprout in plain white (Android tints it), without the soil.", 24, 16, [0, 1], { stem: "#FFFFFF", small: "#FFFFFF", big: "#FFFFFF" }));

const page = bundle(`
import { FAIR, pixelGarden } from "./src/components/landing/pixel-garden";
import { Painter } from "./src/components/pixel/kit";
const W = 150, H = 340;
const draw = (glow) => {
  const c = document.createElement("canvas"), p = new Painter(c);
  p.resize(W, H);
  const s = pixelGarden({ ...FAIR, sun: 0, night: 1, grow: 0.2, glow }, { floor: 0.71, moon: 0.26 });
  s.layout(p); s.paint(p, 2); p.show();
  return c;
};
const dark = draw(0), lit = draw(1), ctx = lit.getContext("2d");
const a = dark.getContext("2d").getImageData(0, 0, W, H).data, b = ctx.getImageData(0, 0, W, H);
for (let i = 0; i < a.length; i += 4) if (a[i] === b.data[i] && a[i + 1] === b.data[i + 1] && a[i + 2] === b.data[i + 2]) b.data[i + 3] = 0;
ctx.putImageData(b, 0, 0);
window.art = { lock_night: dark.toDataURL(), lock_roots: lit.toDataURL() };
`, { format: "iife" });
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage();
  await p.addScriptTag({ content: page });
  fs.mkdirSync(path.join(RES, "drawable-nodpi"), { recursive: true });
  for (const [name, url] of Object.entries(await p.evaluate(() => window.art))) fs.writeFileSync(path.join(RES, `drawable-nodpi/${name}.png`), Buffer.from(url.split(",")[1], "base64"));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
