/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script, run by hand */
// Draws the Play Store images from store/raw (capture.cjs). PW=<playwright-core path> node store/tools/compose.cjs
const { chromium } = require(process.env.PW);
const fs = require("fs");
const path = require("path");
const STORE = path.join(__dirname, "..");
const b64 = (f) => fs.readFileSync(f).toString("base64");
const shot = (n) => `data:image/png;base64,${b64(`${STORE}/raw/${n}.png`)}`;
const FONT = b64(path.join(STORE, "../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2"));
const BASE = `@font-face{font-family:Geist;src:url(data:font/woff2;base64,${FONT});font-weight:100 900}*{margin:0;box-sizing:border-box}body{font-family:Geist;overflow:hidden;-webkit-font-smoothing:antialiased}`;

const LIGHT = { ink: "#F6F6F2", sub: "#C9D3DB" };
const DARK = { ink: "#141414", sub: "#2A2F24" };
const INK = { lime: DARK, day: DARK, dawn: DARK, night: LIGHT };
// The website's pixel brushes, bundled so the pages below can paint with them.
const KIT = require("esbuild").buildSync({ entryPoints: [path.join(__dirname, "poster.ts")], bundle: true, format: "iife", globalName: "kit", write: false }).outputFiles[0].text;
const LOGO = {}; new Function("module", "require", require("esbuild").buildSync({ entryPoints: [path.join(__dirname, "../../src/components/pixel/logo.tsx")], bundle: true, format: "cjs", jsx: "automatic", platform: "node", write: false }).outputFiles[0].text)(LOGO, require);
const KIT_SPROUT = Object.entries(LOGO.exports.SPROUT_PATHS).map(([k, d]) => `<path d="${d}" fill="${LOGO.exports.SPROUT_ON_DARK[k]}"/>`).join("");
const back = (theme, w, h, px, plants) => `<canvas style="position:absolute;left:0;top:0;width:${w}px;height:${h}px;image-rendering:pixelated"></canvas><script>${KIT};kit.poster(document.querySelector("canvas"),${JSON.stringify(theme)},${w},${h},${px},${JSON.stringify(plants)})</script>`;

const POSTERS = [
  { raw: "today", theme: "lime", title: "Keep the chain,<br>even on bad days", sub: "A small list, and a garden that grows as you go" },
  { raw: "welcome", web: "habits", theme: "day", title: "Every habit has<br>a tiny version", sub: "Too tired for 30 minutes? Two pages count" },
  { raw: "goals", theme: "dawn", title: "Grow towards<br>a date", sub: "Link habits to a goal, and grow a leaf a week" },
  { raw: "quotas", theme: "night", title: "A month of hours<br>for Instagram", sub: "Used them all? Locked until the 1st" },
  { raw: "history", theme: "lime", title: "See every day<br>you kept", sub: "Your streak, your best, your last 16 weeks" },
  { raw: "week", theme: "day", title: "Miss once,<br>never twice", sub: "Your whole week on one page" },
];

/** Phones and tablets: words on top, the device standing in the garden. */
const tall = (p, size, w, h) => {
  const t = INK[p.theme];
  const k = w / 1080;
  const dw = size === "phone" ? 770 : 860;
  return `<style>${BASE}body{color:${t.ink};width:${w}px;height:${h}px;position:relative;text-align:center}
h1{position:absolute;inset:${112 * k}px 0 auto;font-size:${100 * k}px;line-height:1;font-weight:700;letter-spacing:-.05em}
p{position:absolute;inset:${336 * k}px 0 auto;font-size:${37 * k}px;color:${t.sub};letter-spacing:-.01em}
.d{position:absolute;left:50%;top:${440 * k}px;width:${dw * k}px;transform:translateX(-50%);border:${17 * k}px solid #2E2E2A;border-radius:${(size === "phone" ? 84 : 56) * k}px;overflow:hidden;background:#141414;box-shadow:0 ${30 * k}px ${80 * k}px rgb(20 20 20/.35)}
.d img{display:block;width:100%}</style>
${back(p.theme, w, h, 6 * k, [{ at: 0.09, tall: 62, grow: 0.95 }, { at: 0.93, tall: 74, grow: 1 }])}
<h1>${p.title}</h1><p>${p.sub}</p><div class="d"><img src="${shot(`${size}-${p.raw}`)}"></div>`;
};

const wide = (p) => {
  const t = INK[p.theme];
  return `<style>${BASE}body{color:${t.ink};width:1920px;height:1080px;position:relative}
.x{position:absolute;left:110px;top:170px;width:640px}h1{font-size:76px;line-height:1;font-weight:700;letter-spacing:-.05em}p{margin-top:28px;font-size:34px;line-height:1.35;color:${t.sub}}
.w{position:absolute;left:800px;top:135px;width:1010px;border-radius:26px;overflow:hidden;border:3px solid #2E2E2A;background:#2E2E2A;box-shadow:0 30px 90px rgb(20 20 20/.4)}
.w i{display:inline-block;width:14px;height:14px;margin:16px 0 13px 16px;border-radius:9px;background:#6A6A5F}.w img{display:block;width:100%}</style>
${back(p.theme, 1920, 1080, 6, [{ at: 0.1, tall: 56, grow: 1 }, { at: 0.2, tall: 60, grow: 0.2 }, { at: 0.3, tall: 40, grow: 0.95 }])}
<div class="x"><h1>${p.title}</h1><p>${p.sub}</p></div><div class="w"><i></i><i></i><i></i><img src="${shot(`desktop-${p.web ?? p.raw}`)}"></div>`;
};

const feature = `<style>${BASE}body{width:1024px;height:500px;position:relative;color:#141414}
.b{position:absolute;left:52px;top:36px;font-size:32px;font-weight:700;letter-spacing:-.03em}h1{position:absolute;left:48px;top:84px;font-size:88px;line-height:.93;font-weight:700;letter-spacing:-.055em}</style>
<canvas style="position:absolute;inset:0;width:1024px;height:500px;image-rendering:pixelated"></canvas><script>${KIT};kit.feature(document.querySelector("canvas"))</script>
<div class="b">Keizoku</div><h1>Bad days<br>grow too.</h1>`;
// Google rounds the corners itself, so the square goes to the edges.
const icon = `<style>${BASE}</style><svg width="512" height="512" viewBox="-4 -4 24 24" shape-rendering="crispEdges" style="display:block"><path d="M-4-4h24v24h-24z" fill="#141414"/>${KIT_SPROUT}</svg>`;

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  const render = async (html, width, height, file) => {
    await page.setViewportSize({ width, height });
    await page.setContent(`<!doctype html><body>${html}`);
    await page.evaluate(() => document.fonts.ready);
    fs.mkdirSync(path.dirname(`${STORE}/${file}`), { recursive: true });
    await page.screenshot({ path: `${STORE}/${file}` });
  };
  for (const [i, p] of POSTERS.entries()) {
    await render(tall(p, "phone", 1080, 1920), 1080, 1920, `phone/phone-${i + 1}.png`);
    await render(tall(p, "tablet", 1242, 2208), 1242, 2208, `tablet/tablet-${i + 1}.png`);
    await render(wide(p), 1920, 1080, `desktop/desktop-${i + 1}.png`);
  }
  await render(feature, 1024, 500, "feature-graphic-1024x500.png");
  await render(icon, 512, 512, "icon-512.png");
  // One sheet with everything, for a quick look.
  const im = (f, w) => `<img width="${w}" src="data:image/png;base64,${b64(`${STORE}/${f}`)}">`;
  const row = (n, w) => POSTERS.map((_, i) => im(`${n}/${n}-${i + 1}.png`, w)).join("");
  await render(`<style>body{margin:0;background:#888;display:flex;flex-wrap:wrap;gap:6px}</style>${row("phone", 294)}${row("tablet", 294)}${row("desktop", 594)}${im("feature-graphic-1024x500.png", 900)}${im("icon-512.png", 300)}`, 1800, 2260, "raw/sheet.png");
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
