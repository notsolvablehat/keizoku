/* eslint-disable @typescript-eslint/no-require-imports -- plain Node script, run by hand */
// The app's second welcome slide (a rainy day, a tiny sprout), from `npm run mobile:dev`. PW=… node store/tools/capture-welcome.cjs
const { chromium } = require(process.env.PW);
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  await Promise.all([["phone", 372, 716, 3], ["tablet", 620, 960, 2]].map(async ([n, width, height, deviceScaleFactor]) => {
    const p = await (await b.newContext({ viewport: { width, height }, deviceScaleFactor, colorScheme: "dark", reducedMotion: "reduce" })).newPage();
    await p.goto(process.env.KZ_APP ?? "http://localhost:5173/");
    await p.waitForTimeout(4500);
    await p.getByRole("button", { name: "Next" }).click();
    await p.waitForTimeout(2500);
    await p.screenshot({ path: `${__dirname}/../raw/${n}-welcome.png` });
  }));
  await b.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
