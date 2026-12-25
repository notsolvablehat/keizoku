/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script, run by hand */
// Photographs the app's screens from the LOCAL dev server, with the local demo account (npm run db:seed).
//   PW=<playwright-core path> KZ_EMAIL=… KZ_PASSWORD=… node store/tools/capture.cjs
const { chromium } = require(process.env.PW);
const OUT = __dirname + "/../raw";
const BASE = "http://localhost:3000";
const SIZES = {
  phone: { viewport: { width: 372, height: 716 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
  tablet: { viewport: { width: 620, height: 960 }, deviceScaleFactor: 2, hasTouch: true },
  desktop: { viewport: { width: 760, height: 560 }, deviceScaleFactor: 2 },
};
const PAGES = ["today", "habits", "history", "week", "quotas", "goals"];

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  const first = await browser.newContext();
  const res = await first.request.post(BASE + "/api/auth/sign-in/email", { headers: { origin: BASE }, data: { email: process.env.KZ_EMAIL, password: process.env.KZ_PASSWORD } });
  if (!res.ok()) throw new Error("Sign-in failed: " + res.status());
  const state = await first.storageState();
  const goalId = process.env.KZ_GOAL;
  const only = process.argv[2]?.split(",") ?? Object.keys(SIZES);
  await Promise.all(only.map(async (size) => {
    const ctx = await browser.newContext({ ...SIZES[size], storageState: state, colorScheme: "dark", reducedMotion: "reduce" });
    const page = await ctx.newPage();
    // The same friendly headline and a morning sky every time.
    await page.addInitScript(() => { Math.random = () => 0.12; Date.prototype.getHours = () => 10; });
    for (const name of PAGES) {
      await page.goto(`${BASE}/${name === "goals" ? "goals?id=" + goalId : name}`);
      await page.addStyleTag({ content: "nextjs-portal, .keizoku-toasts { display: none !important }" });
      await page.locator("h1").first().waitFor({ timeout: 20000 });
      await page.waitForTimeout(2000);
      // The website explains that counting happens on the phone; the app doesn't show that note.
      if (name === "quotas") await page.evaluate(() => [...document.querySelectorAll("*")].filter((e) => e.textContent.trim().startsWith("Counted on your phone")).at(0)?.remove());
      await page.screenshot({ path: `${OUT}/${size}-${name}.png` });
    }
  }));
  await browser.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
