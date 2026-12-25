import { all, clamp, hash, hex, LIME, mix, smooth, type Painter, type RGB, type Scene } from "./kit";
import { BIRD, INKS, MOON, SKY, SUN } from "./palette";

/** The app's own garden pictures. Each is drawn from a few numbers, which PixelScene moves smoothly. */

export const TINY = 0.3;
export type Garden = {
  night: number;
  dawn: number;
  rain: number;
  /** Everything done: a bigger glow, and the bird comes to look. */
  joy: number;
  /** How far each plant has grown: g0, g1… 1 is full, TINY the tiny version, 0 bare soil. */
  [plant: `g${number}`]: number;
};

/** The sky at an hour of the day (18.5 is half past six in the evening). */
export const skyAt = (hour: number) => ({
  night: 1 - smooth(5, 6.5, hour) * (1 - smooth(18.3, 19.8, hour)),
  dawn: smooth(4.8, 6, hour) * (1 - smooth(7, 8.5, hour)) + smooth(16.5, 17.8, hour) * (1 - smooth(18.8, 20, hour)),
});
export const hourNow = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };

export type Plot = {
  n: number;
  /** How deep the earth is, in drawn pixels. */
  soil?: number;
  /** The tallest a plant gets, as a share of the sky. */
  reach?: number;
  /** Plants and earth only, on nothing (the home-screen widget). */
  bare?: boolean;
  size?: number;
};

export const gardenScene = ({ n, soil = 15, reach = 0.66, bare = false, size }: Plot) => (s: Garden): Scene => ({
  size: (width) => size ?? (width > 640 ? 4 : 3),
  state: s,
  still: 1,
  paint(p, t) {
    const { W, H, put } = p, G = H - soil, gap = W / Math.max(1, n);
    const spots = Array.from({ length: n }, (_, i) => Math.round(gap * (i + 0.5) + (n > 1 ? (hash(i, 3) - 0.5) * gap * 0.16 : 0)));
    const wide = clamp(gap * 0.22, 2, 13), high = n > 2 ? 2.5 : 4;
    const rise = (x: number) => spots.reduce((sum, c) => sum + high * Math.exp(-(((x - c) / wide) ** 2)), 0);
    const ground = (x: number) => Math.round(G + Math.sin(x / 17) - Math.min(high, rise(x)));
    p.clear();
    p.light = bare ? [1, 1, 1] : mix(mix(mix([1, 1, 1], [0.72, 0.8, 0.82], s.rain), [1, 0.95, 0.88], s.dawn), [0.6, 0.7, 0.82], s.night);
    if (!bare) heavens(p, s, t, G);
    p.soil(G, ground, (x) => rise(x) > high * 0.45, t, s.rain * 0.5, 0);
    const tall = Math.min(G * reach, gap * 1.9, 74);
    spots.forEach((x, i) => p.sapling({ x, foot: ground(x) + 1, tall: Math.max(14, tall * (n > 1 ? 0.84 + 0.16 * hash(i, 9) : 1)), grow: s[`g${i}`] ?? 0, rain: s.rain, storm: s.rain * 0.3, phase: i * 1.3 }, t));
    if (bare) return;
    if (s.rain > 0.02) for (let i = 0; i < (W * G * s.rain) / 210; i++) {
      const y = (hash(i, 61) * G + t * (90 + 40 * hash(i, 62))) % G, x = (hash(i, 63) * W * 1.3 - y * 0.2 + W) % W;
      for (let k = 0; k < 3; k++) put(x, y - k, hex("#d5e6e8"), 0.5);
    }
    if (s.night > 0.4) for (let i = 0; i < 5; i++) {
      const x = hash(i, 71) * W + 6 * Math.sin(t * 0.6 + i * 2), y = G - 6 - hash(i, 72) * G * 0.5 + 3 * Math.sin(t * 0.9 + i);
      const on = clamp(Math.sin(t * 1.6 + i * 1.9) + 0.4) * s.night * (1 - s.rain);
      put(x, y, LIME, on);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + a, y + b, LIME, on * 0.3);
    }
    if (s.joy > 0) {
      const x = n > 1 ? Math.round(gap * (n - 1)) - 4 : W - 14, hop = s.joy >= 1 && Math.floor(t * 1.3) % 4 === 0 ? 1 : 0;
      p.sprite(BIRD, Math.round(x + (1 - s.joy) * 40), ground(x + 4) - 6 - hop - Math.round((1 - s.joy) ** 2 * 30), INKS);
    }
  },
});

function heavens(p: Painter, s: Garden, t: number, G: number) {
  const { W, put } = p, wet = s.rain * 0.85;
  p.sky(SKY.day.map((c, i) => mix(mix(mix(c, SKY.dawn[i], s.dawn), SKY.night[i], s.night), SKY.storm[i], wet * (1 - s.night * 0.6))), G);
  const clear = s.night * (1 - wet);
  if (clear > 0.05) for (let i = 0; i < W * 0.35; i++) put(hash(i, 1) * W, hash(i, 2) * G * 0.8, MOON[0], clear * (0.3 + 0.7 * hash(i, 3)) * (hash(i, Math.floor(t * 1.4 + hash(i) * 9)) > 0.2 ? 1 : 0.35));
  const r = Math.round(clamp(G * 0.14, 5, 13)), cx = Math.round(W * 0.84);
  // The sun is low at both ends of the day and gone at night; rain hides it.
  const sunY = Math.round(r + 5 + s.dawn * (G * 0.5) + s.night * G);
  if (s.night < 0.95 && wet < 0.6) p.disc(cx, sunY, r + Math.round(s.joy * 2), SUN, 8 + Math.round(s.joy * 9));
  if (clear > 0.3) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
    if (Math.hypot(x, y) <= r && Math.hypot(x - r / 2, y + r / 3) >= r * 0.85) put(cx + x, Math.round(r + 5 + (1 - s.night) * 20) + y, MOON[Math.hypot(x, y) > r - 1.5 ? 1 : 0], clear);
  }
  const haze = SKY[s.night > 0.5 ? "night" : wet > 0.4 ? "storm" : s.dawn > 0.5 ? "dawn" : "day"][4];
  p.hills(G, 9, 3, 26, 2, mix(p.lit(hex("#8fcbb0")), haze, 0.35), false);
  p.hills(G, 3, 2, 19, 5, mix(p.lit(hex("#5fae7c")), haze, 0.1), G > 40);
  const puff = mix(mix(hex("#ffffff"), hex("#6d7c80"), wet), hex("#33465a"), s.night * 0.85);
  for (let i = 0; i < 2 + Math.round(wet * 3); i++) {
    const x = Math.round(((hash(i, 7) * 1.4 * W + t * (0.8 + i * 0.3)) % (W * 1.4)) - W * 0.2), y = Math.round(5 + hash(i, 8) * G * 0.3);
    for (const [a, b, w] of [[0, 0, 16], [2, -2, 11], [5, -4, 5]]) p.rect(x + a, y + b, w, 2, puff, 0, 0.8);
  }
}

const STEM: RGB[] = all("#2c5a14", "#4f8a1c", "#7fb82a");
const WOOD = all("#a8733f", "#6f4526");

export type Week = { share: number; state: "past" | "now" | "ahead" };
/** A goal as a vine: a leaf for each week, bigger when more days were kept; the rest of the way is dotted. A flower ends it. */
export const vineScene = (weeks: Week[], size: number) => (s: { grow: number; bloom: number }): Scene => ({
  size: () => size,
  state: s,
  still: 1,
  paint(p, t) {
    const { W, H, put } = p, n = weeks.length, end = Math.min(W * 0.12, H * 0.42, 15), step = (W - end * 2 - 2) / n;
    const line = (x: number) => H / 2 + H * 0.09 * Math.sin(x / (W / 14)) + Math.sin(t * 1.2 + x / 20) * 0.5;
    const now = weeks.findIndex((w) => w.state === "now"), last = weeks.some((w) => w.state === "ahead") ? Math.max(now + 0.75, 0.3) : n + 0.4;
    const tip = 1 + step * last * s.grow, goal = Math.round(W - end - 1);
    p.clear();
    for (let x = 1; x < goal; x++) {
      const y = line(x);
      if (x < tip) { put(x, y, WOOD[0]); put(x, y + 1, WOOD[1]); }
      else if (x % 4 < 2) put(x, y, hex("#8a8a80"), 0.55);
    }
    const len = Math.min(step * 2.2, H * 0.44, 24);
    weeks.forEach((w, i) => {
      const x = 1 + step * (i + 0.2);
      if (w.state === "ahead" || x > tip) return;
      const open = smooth(0, step * 1.2 + 3, tip - x), y = Math.round(line(x)), up = i % 2 === 0;
      // A week with nothing done leaves a knot on the vine, no leaf.
      if (w.share <= 0) { put(x, y - 1, WOOD[1]); return; }
      p.leaf(Math.round(x), y, Math.max(2.2, len * (0.4 + 0.6 * w.share)) * open, 1, (up ? 0.85 : -0.8) + 0.06 * Math.sin(t * 1.7 + i));
    });
    if (now >= 0 && s.bloom < 0.5 && Math.sin(t * 3) > -0.3) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(tip + a, line(tip) + b, LIME);
    const gy = Math.round(line(goal));
    if (s.bloom > 0) p.flower(goal, gy, end * 0.66 * s.bloom, hex("#fbf8ee"), hex("#ffd23f"));
    else p.disc(goal, gy, Math.max(2, Math.round(end * 0.22)), all("#8a8a80", "#8a8a80", "#6a6a5f"), 0);
  },
});

/** Weeds growing round a card as an app's hours go: up both sides, then along the top until they meet. */
export const weedsScene = (s: { spent: number }): Scene => ({
  size: () => 2,
  frozen: true,
  paint(p) {
    const { W, H, put } = p, edge = 4, round = 7, up = H - edge - round, total = up + W / 2;
    p.clear();
    for (const side of [0, 1]) {
      const at = (i: number) => {
        const wave = Math.sin(i / 7 + side * 2) * 1.3;
        const [x, y] = i < up - round ? [edge + wave, H - edge - i]
          : i < up + round ? [edge + round * (1 - Math.cos(((i - up + round) / (round * 2)) * (Math.PI / 2))), edge + round * (1 - Math.sin(((i - up + round) / (round * 2)) * (Math.PI / 2)))]
          : [edge + i - up, edge + wave];
        return [side ? W - 1 - x : x, y] as const;
      };
      const grown = total * clamp(s.spent);
      for (let i = 0; i < grown; i += 0.5) {
        const [x, y] = at(i);
        put(x, y, STEM[1]); put(x + (i < up ? 1 : 0), y + (i < up ? 0 : 1), STEM[0]);
        if (Math.floor(i) % 5 === 0) put(x, y, STEM[2]);
      }
      for (let i = 8 + side * 5, k = 0; i < grown; i += 15, k++) {
        const [x, y] = at(i), out = k % 2 ? 1 : -1;
        p.leaf(Math.round(x), Math.round(y), (i < up ? 7 : 6) * clamp((grown - i) / 8, 0.35, 1), i < up ? out : side ? -1 : 1, i < up ? 0.5 : out * 0.6);
      }
    }
  },
});
