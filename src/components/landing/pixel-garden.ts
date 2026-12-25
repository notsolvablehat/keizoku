import { BIRD, INKS, MOON, SKY, SUN } from "../pixel/palette";
import { all, clamp, dither, hash, hex, LIME, mix, SOIL, type Painter, type RGB, type Scene } from "../pixel/kit";

/**
 * The four-days scene, painted pixel by pixel on a small canvas that CSS scales up. Nothing is an image: the
 * sky, weather and plant are drawn from the numbers in `Weather`, which the scroll animation moves (motion.ts).
 */
export type Weather = {
  /** 1 high in the sky, 0 below the hills. */
  sun: number;
  /** The storm clouds: 1 still off to the right, 0 overhead, -1 gone to the left. */
  clouds: number;
  storm: number;
  rain: number;
  night: number;
  dawn: number;
  /** The plant growing up as the section arrives. Its own number, so a fast scroll can't mix it up with `grow`. */
  rise: number;
  /** How tall the plant stands: 1 full, about 0.2 tiny, 0 nothing above the soil. */
  grow: number;
  /** Leaves let go one after another, 0 to 1. */
  shed: number;
  wilt: number;
  /** Life shown in the roots. */
  glow: number;
  bird: number;
};
export const FAIR: Weather = { sun: 1, clouds: 1, storm: 0, rain: 0, night: 0, dawn: 0, rise: 1, grow: 1, shed: 0, wilt: 0, glow: 0, bird: 0 };

export { SKY };
const HILL_FAR = hex("#8fcbb0");
const HILL_MID = hex("#5fae7c");
const HILL_NEAR = hex("#3f8f55");
const CLOUD = all("#4c5a5e", "#637274", "#7f8e8d", "#a3b0ac");
const FAIR_CLOUD = all("#c9e6df", "#e7f4ea", "#ffffff");
const SNAIL = ["......oo...", ".....osso..", "....osbbso.", "....osbsso.", "e.e.osssso.", ".bb..ooo...", ".bbbbbbbbb."];


/** `floor` is where the grass starts on tall screens, `moon` how high the moon stands there (shares of the height). */
export function pixelGarden(w: Weather, { floor = 0.79, moon = 0.42 } = {}): Scene {
  let W = 0, H = 0, G = 0, px = 0, tall = 0, narrow = false;
  let roots: { x: number; y: number; d: number; thick: boolean }[] = [];
  let put: Painter["put"], lit: Painter["lit"], disc: Painter["disc"], sprite: Painter["sprite"];

  /** Five roots wander down and out from the plant, with thinner ones splitting off. */
  const plantRoots = () => {
    roots = [];
    const grow = (x: number, y: number, dir: number, steps: number, d: number, seed: number, thick: boolean) => {
      for (let i = 0; i < steps; i++) {
        x += dir * (0.45 + 0.75 * hash(seed, i));
        y += 0.2 + 0.75 * hash(seed + 9, i >> 2);
        if (y > H - 3) return;
        roots.push({ x, y, d: d + i, thick: thick && i < steps * 0.45 });
        if (thick && i > 5 && i % 11 === 0) grow(x, y, dir * (hash(seed, i + 50) > 0.45 ? 1 : -0.7), steps * 0.42, d + i, seed + i * 3.7, false);
      }
    };
    const reach = Math.min(W * 0.28, (H - G) * 1.25);
    [[-1, 1], [1, 0.95], [-0.55, 0.85], [0.5, 0.9], [0.08, 0.7]].forEach(([dir, k], i) => grow(px, ground(px) + 1, dir, reach * k, 0, i * 17 + 3, true));
  };

  const mound = (x: number) => 6 * Math.exp(-(((x - px) / 15) ** 2));
  const ground = (x: number) => Math.round(G + 2.5 * Math.sin(x / 31 + 1) + 1.5 * Math.sin(x / 13) - mound(x));

  function heavens(w: Weather, t: number) {
    if (w.night > 0.05) {
      for (let i = 0; i < W * 0.45; i++) {
        const twinkle = hash(i, Math.floor(t * 1.4 + hash(i) * 9)) > 0.2 ? 1 : 0.35;
        const x = hash(i, 1) * W, y = hash(i, 2) * G * 0.85;
        put(x, y, MOON[0], w.night * twinkle * (0.35 + 0.65 * hash(i, 3)));
        if (i % 13 === 0) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y + b, MOON[0], w.night * twinkle * 0.35);
      }
    }
    const r = narrow ? 17 : 22;
    const hx = W * (narrow ? 0.76 : 0.88), hy = H * (narrow ? 0.4 : 0.2);
    if (w.sun > 0) disc(Math.round(hx + (1 - w.sun) * W * 0.06), Math.round(hy + (1 - w.sun) * (G + r - hy)), r, SUN, 14);
    if (w.dawn > 0) disc(px, Math.round(G + r + 4 - w.dawn * (r + (narrow ? 32 : 40))), r + 6, SUN, 18);
    if (w.night > 0) {
      const mx = Math.round(W * (narrow ? 0.74 : 0.87)), my = Math.round(-20 + w.night * (20 + H * (narrow ? moon : 0.19)));
      for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) {
        if (Math.hypot(x, y) > 12 || Math.hypot(x - 6, y + 4) < 10) continue;
        put(mx + x, my + y, MOON[hash(x >> 1, y >> 1) > 0.82 ? 2 : Math.hypot(x, y) > 10.4 ? 1 : 0]);
      }
    }
  }

  function cloud(cx: number, cy: number, s: number, inks: RGB[], seed: number, alpha = 1) {
    const puffs = [[-1.5, 0.25, 0.62], [-0.75, -0.2, 0.85], [0.15, -0.5, 1], [0.95, -0.1, 0.8], [1.6, 0.28, 0.55]];
    const x0 = Math.floor(cx - 2.4 * s), x1 = cx + 2.4 * s, floor = cy + s * 0.62;
    for (let y = Math.floor(cy - 1.7 * s); y < floor; y++) for (let x = x0; x < x1; x++) {
      if (x < 0 || x >= W) continue;
      let depth = -1, up = 0;
      for (const [a, b, r] of puffs) {
        const dx = (x - cx) / s - a, dy = (y - cy) / s - b * (0.85 + 0.3 * hash(seed, a));
        const inside = r - Math.hypot(dx, dy);
        if (inside > depth) { depth = inside; up = -dy / r; }
      }
      if (depth < 0) continue;
      const shade = clamp(0.5 + up * 0.55 + (dither(x, y) - 0.5) * 0.3 - (y > floor - s * 0.22 ? 0.35 : 0));
      put(x, y, inks[Math.min(inks.length - 1, Math.floor(shade * inks.length))], alpha);
    }
  }

  function clouds(w: Weather, t: number) {
    const fair = 1 - Math.max(w.storm, w.night);
    const soft = FAIR_CLOUD.map((c) => mix(c, hex("#ffe3cf"), w.dawn * 0.7));
    const show = Math.max(fair, w.dawn);
    if (show > 0.05) for (let i = 0; i < 3; i++) {
      const x = ((hash(i, 7) * 1.5 * W + t * (1.2 + i * 0.5)) % (W * 1.5)) - W * 0.25;
      cloud(Math.round(x), Math.round(G * (0.5 + i * 0.13)), 6 + 3 * hash(i, 4), soft, i, show * 0.85);
    }
    if (Math.abs(w.clouds) < 1) {
      const inks = CLOUD.map((c) => mix(c, hex("#26323c"), w.night * 0.6));
      const n = narrow ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const spread = narrow ? i / (n - 1) : 0.64 + (0.42 * i) / (n - 1);
        const x = W * spread + w.clouds * W * (1.15 + 0.35 * hash(i, 5)) + 2 * Math.sin(t * 0.5 + i);
        cloud(Math.round(x), Math.round(H * (narrow ? 0.37 : 0.13) + 9 * hash(i, 6)), (narrow ? 13 : 17) + 7 * hash(i, 8), inks, i);
      }
    }
  }

  function land(w: Weather, p: Painter) {
    const haze = mix(mix(SKY.day[4], SKY.storm[4], w.storm), SKY.night[4], w.night);
    p.hills(G, 20, 6, 46, 2, mix(lit(HILL_FAR), haze, 0.35), false);
    p.hills(G, 10, 4, 33, 5, mix(lit(HILL_MID), haze, 0.12), true);
    p.hills(G, 3, 2, 24, 1, lit(HILL_NEAR), false);
    // A little fence, back from the plant.
    const wood = lit(hex("#c69a66")), dark = lit(hex("#8c6340"));
    const from = narrow ? 0 : px + 34, to = narrow ? px - 26 : W;
    for (let x = from; x < to; x++) {
      const y = ground(x), k = (x - from) % 13;
      put(x, y - 9, wood); put(x, y - 8, dark); put(x, y - 4, wood); put(x, y - 3, dark);
      if (k < 3) for (let h = 0; h < 13 - (k === 1 ? 0 : 1); h++) put(x, y - h, k === 2 ? dark : wood);
    }
  }

  function drawRoots(w: Weather, t: number) {
    const root = lit(hex("#c9a27a"), 0.6);
    for (const r of roots) {
      const pulse = w.glow * (0.55 + 0.45 * Math.sin(r.d / 6 - t * 3));
      const c = mix(mix(root, SOIL[2], clamp(r.d / 130) * 0.6), LIME, clamp(pulse));
      put(r.x, r.y, c);
      if (r.thick) put(r.x, r.y + 1, mix(c, SOIL[3], 0.35));
      if (w.glow > 0.05) for (const [a, b] of [[1, 0], [-1, 0], [0, -1], [0, 2]]) put(r.x + a, r.y + b, LIME, pulse * 0.16);
    }
  }

  function rain(w: Weather, t: number) {
    if (w.rain < 0.02) return;
    const n = Math.floor(((W * G) / 260) * w.rain), wet = hex("#b9d3d6");
    for (let i = 0; i < n; i++) {
      const y = (hash(i, 61) * G + t * (150 + 60 * hash(i, 62))) % G;
      const x = (hash(i, 63) * W * 1.3 - y * 0.22 + W) % W;
      const near = hash(i, 64) > 0.6;
      for (let k = 0; k < (near ? 4 : 2); k++) put(x + (k > 1 ? 1 : 0), y - k, wet, near ? 0.6 : 0.3);
    }
    const beat = Math.floor(t * 12);
    for (let i = 0; i < W * 0.14 * w.rain; i++) {
      const x = Math.floor(hash(i, Math.floor(beat / 2)) * W), y = ground(x) - 1, up = beat & 1;
      put(x - 1 - up, y - up, wet, 0.8); put(x + 1 + up, y - up, wet, 0.8);
    }
  }

  function visitors(w: Weather, t: number) {
    const calm = 1 - Math.max(w.storm, w.night);
    if (calm > 0.5 && w.dawn < 0.1) {
      const x = Math.round(px - 26 - ((t * 1.1) % 60));
      sprite(SNAIL, x, ground(x + 5) - 7, INKS);
    }
    if (w.night > 0.4) for (let i = 0; i < 7; i++) {
      const x = px + (hash(i, 71) - 0.5) * W * (narrow ? 0.9 : 0.5) + 9 * Math.sin(t * 0.6 + i * 2), y = G - 8 - hash(i, 72) * 42 + 5 * Math.sin(t * 0.9 + i);
      const on = clamp(Math.sin(t * 1.6 + i * 1.9) + 0.4) * w.night;
      put(x, y, LIME, on);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y + b, LIME, on * 0.35);
    }
    if (w.bird > 0) {
      const post = narrow ? px - 39 : px + 34 + 26;
      const hop = w.bird >= 1 && Math.floor(t * 1.3) % 4 === 0 ? 1 : 0;
      const y = ground(post) - 19 - hop - Math.round((1 - w.bird) ** 2 * 60);
      sprite(BIRD, Math.round(post - 3 + (1 - w.bird) * W * 0.3), y, INKS);
    }
  }

  return {
    size: (width) => (width < 700 ? 3 : Math.max(4, Math.round(width / 360))),
    state: w,
    layout(p) {
      ({ W, H, put, lit, disc, sprite } = p);
      narrow = W < H;
      G = Math.round(H * (narrow ? floor : 0.74));
      px = Math.round(W * (narrow ? 0.5 : 0.73));
      tall = Math.round(Math.min(H * (narrow ? 0.32 : 0.5), 125));
      plantRoots();
    },
    paint(p, t) {
      p.light = mix(mix(mix([1, 1, 1], [0.66, 0.74, 0.76], w.storm), [0.36, 0.46, 0.6], w.night), [1, 0.96, 0.9], w.dawn);
      p.sky(SKY.day.map((c, i) => mix(mix(mix(c, SKY.storm[i], w.storm), SKY.night[i], w.night), SKY.dawn[i], w.dawn)), G);
      heavens(w, t);
      land(w, p);
      clouds(w, t);
      p.soil(G, ground, (x) => mound(x) > 2.2, t, w.storm);
      drawRoots(w, t);
      p.sapling({ ...w, grow: w.grow * w.rise, x: px, foot: ground(px) + 1, tall }, t, ground);
      rain(w, t);
      visitors(w, t);
    },
  };
}
