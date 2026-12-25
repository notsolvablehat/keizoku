import { hash, hex, mix, Painter, type RGB } from "../../src/components/pixel/kit";
import { SKY } from "../../src/components/landing/pixel-garden";
import { heroScene, HILLS, LIME_SKY } from "../../src/components/landing/pixel-scenes";

/** The Play Store images' backgrounds, painted with the website's own pixel brushes (bundled by compose.cjs). */
export type Theme = "lime" | "day" | "dawn" | "night";
const SKIES: Record<Theme, RGB[]> = { lime: LIME_SKY, day: SKY.day, dawn: SKY.dawn, night: SKY.night };

export function poster(canvas: HTMLCanvasElement, theme: Theme, w: number, h: number, px: number, plants: { at: number; tall: number; grow: number }[]) {
  const p = new Painter(canvas), W = Math.ceil(w / px), H = Math.ceil(h / px), G = Math.round(H * (W > H ? 0.8 : 0.86));
  p.resize(W, H);
  if (theme === "night") p.light = [0.5, 0.6, 0.72];
  p.sky(SKIES[theme], G);
  if (theme === "night") for (let i = 0; i < W * 0.6; i++) p.put(hash(i, 1) * W, hash(i, 2) * G * 0.8, hex("#f4f1dc"), 0.3 + 0.7 * hash(i, 3));
  const tint = (c: RGB) => (theme === "lime" ? c : p.lit(mix(c, SKIES[theme][4], 0.3)));
  p.hills(G, 20, 6, 46, 2, tint(HILLS[0]), false);
  p.hills(G, 10, 4, 33, 5, tint(HILLS[1]), true);
  p.hills(G, 3, 2, 24, 1, tint(HILLS[2]), false);
  const xs = plants.map((s) => Math.round(s.at * W));
  const rise = (x: number) => xs.reduce((sum, c) => sum + 5 * Math.exp(-(((x - c) / 11) ** 2)), 0);
  const ground = (x: number) => Math.round(G + 2 * Math.sin(x / 31) - rise(x));
  p.soil(G, ground, (x) => rise(x) > 1.8, 1);
  plants.forEach((s, i) => p.sapling({ x: xs[i], foot: ground(xs[i]) + 1, tall: s.tall, grow: s.grow }, 1 + i));
  p.show();
}

export function feature(canvas: HTMLCanvasElement) {
  const p = new Painter(canvas);
  p.resize(342, 167);
  heroScene({ sun: 1, week: 1, big: 1, drift: 0 }).paint(p, 1);
  p.show();
}
