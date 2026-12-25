import { all, clamp, hash, hex, LIME, mix, smooth, SOIL, type Painter, type RGB, type Scene } from "../pixel/kit";

/** The landing page's other pixel pictures. Each one is drawn from a few numbers that motion.ts moves. */

export const LIME_SKY = all("#c6f432", "#ccf644", "#d6fa66", "#e6fd9c");
export const HILLS = all("#b7e04c", "#8fc433", "#5c9a2a");
const GLOW = all("#f4ffc9", "#ebfda8", "#dcf87c");
const pixels = (width: number) => (width < 700 ? 3 : Math.max(4, Math.round(width / 360)));

function limeLand(p: Painter, G: number) {
  p.hills(G, 18, 6, 52, 3, HILLS[0], false);
  p.hills(G, 9, 4, 35, 6, HILLS[1], true);
  p.hills(G, 3, 2, 22, 2, HILLS[2], false);
}

/** How each day of the hero's week went. `at` is where it stands, as a share of the page's width. */
export const WEEK = [
  { at: 0.06, size: 0.8, kind: "full", day: "Mon", did: "30 min" },
  { at: 0.137, size: 0.75, kind: "tiny", day: "Tue", did: "2 pages" },
  { at: 0.214, size: 0.95, kind: "full", day: "Wed", did: "30 min" },
  { at: 0.291, size: 0.75, kind: "tiny", day: "Thu", did: "2 pages" },
  { at: 0.368, size: 1, kind: "missed", day: "Fri", did: "Missed" },
  { at: 0.445, size: 0.8, kind: "tiny", day: "Sat", did: "2 pages" },
  { at: 0.522, size: 1.15, kind: "full", day: "Sun", did: "An hour" },
] as const;
export const BIG_AT = 0.84;

export type HeroState = { sun: number; week: number; big: number; drift: number };
export function heroScene(s: HeroState): Scene {
  return {
    size: pixels,
    state: s,
    paint(p, t) {
      const { W, H } = p, narrow = W < H, G = Math.round(H * (narrow ? 0.83 : 0.81));
      const bx = Math.round(W * (narrow ? 0.5 : BIG_AT)), tall = Math.round(Math.min(H * (narrow ? 0.34 : 0.56), 150));
      const days = W * (narrow ? 3 : 4) > 900 ? WEEK.map((d) => ({ ...d, x: Math.round(W * d.at) })) : [];
      const bump = (x: number, c: number, w: number, h: number) => h * Math.exp(-(((x - c) / w) ** 2));
      const rise = (x: number) => bump(x, bx, 19, 8) + days.reduce((sum, d) => sum + bump(x, d.x, 6, 3), 0);
      const ground = (x: number) => Math.round(G + 1.5 * Math.sin(x / 29) + Math.sin(x / 12) - rise(x));
      p.sky(LIME_SKY, G);
      const r = Math.round(Math.min(tall * 0.47, W * 0.4));
      p.disc(bx, Math.round(G + r - s.sun * (r + tall * 0.6) - s.drift * 24), r, GLOW, 16);
      for (let i = 0; i < 4; i++) {
        const x = ((hash(i, 7) * 1.4 * W + t * (1 + i * 0.4)) % (W * 1.4)) - W * 0.2, y = G * 0.62 + i * 9;
        for (const [a, b, w] of [[0, 0, 18], [3, -2, 11], [6, -4, 5]]) p.rect(x + a, y + b, w, 2, hex("#f1ffc4"), 0, 0.75);
      }
      limeLand(p, G + 1);
      p.soil(G, ground, (x) => rise(x) > 1.4, t);
      days.forEach((d, i) => {
        const up = smooth(i * 0.1, i * 0.1 + 0.4, s.week);
        if (d.kind !== "missed") p.sapling({ x: d.x, foot: ground(d.x) + 1, tall: 46 * d.size * (d.kind === "tiny" ? 1.35 : 1), grow: up * (d.kind === "tiny" ? 0.2 : 1), phase: i * 1.3 }, t);
      });
      p.sapling({ x: bx, foot: ground(bx) + 1, tall, grow: s.big }, t);
    },
  };
}

export type EndState = { grow: number };
export function endScene(s: EndState): Scene {
  return {
    size: pixels,
    state: s,
    paint(p, t) {
      const { W, H } = p, G = H - 24, spots = Array.from({ length: 9 }, (_, i) => Math.round(W * (i + 0.5) / 9));
      const rise = (x: number) => spots.reduce((sum, c, i) => sum + (i === 4 ? 5 : 2.5) * Math.exp(-(((x - c) / (i === 4 ? 10 : 6)) ** 2)), 0);
      const ground = (x: number) => Math.round(G + 1.5 * Math.sin(x / 29) - rise(x));
      p.sky(LIME_SKY, G);
      p.disc(spots[4], G - 16, 30, GLOW, 14);
      limeLand(p, G + 1);
      p.soil(G, ground, (x) => rise(x) > 1.4, t);
      p.sapling({ x: spots[4], foot: ground(spots[4]) + 1, tall: 130, grow: s.grow * 0.2 }, t);
    },
  };
}

const VINES = [
  "M60 640C10 560 96 500 40 420S70 300 26 220 60 90 120 40",
  "M360 640C420 570 330 500 384 410S340 290 396 210 350 90 300 30",
  "M30 640C120 590 180 610 230 540S330 470 330 390",
];
const VINE_LEAVES = [[36, 520, -1], [66, 455, 1], [48, 350, 1], [38, 250, -1], [52, 140, 1], [380, 530, 1], [360, 440, -1], [372, 320, 1], [386, 230, -1], [364, 120, 1], [150, 596, 1], [240, 528, 1], [318, 450, -1]] as const;
const STEM: RGB[] = all("#2c5a14", "#4f8a1c", "#7fb82a");

export type VineState = { vine: number };
/** Weeds that climb the phone while the hours run out. */
export function weedScene(s: VineState): Scene {
  const lines = VINES.map((d) => {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d);
    const length = path.getTotalLength();
    return Array.from({ length: 400 }, (_, i) => path.getPointAtLength((length * i) / 399));
  });
  return {
    size: (width) => Math.max(2, Math.round(width / 130)),
    state: s,
    still: 0,
    paint(p, t) {
      const k = p.W / 420;
      p.clear();
      lines.forEach((line, n) => {
        const upTo = clamp(s.vine * 1.25 - n * 0.12) * line.length;
        for (let i = 0; i < upTo; i++) {
          const x = line[i].x * k, y = line[i].y * k;
          p.put(x - 1, y, STEM[2]); p.put(x, y, STEM[1]); p.put(x + 1, y, STEM[0]);
          if (i % 23 === 0) p.put(x + (i % 2 ? 2 : -2), y - 1, STEM[1]);
        }
      });
      VINE_LEAVES.forEach(([x, y, side], i) => {
        const reach = i < 5 ? 1 - y / 640 : i < 10 ? 0.1 + 1 - y / 640 : 0.35 + (i - 10) * 0.2;
        p.leaf(Math.round(x * k), Math.round(y * k), 13 * smooth(reach * 0.8, reach * 0.8 + 0.12, s.vine), side, 0.4 + 0.12 * Math.sin(t * 2 + i));
      });
    },
  };
}

const KEPT = [3, 5, 4, 7, 6, 3, 5, 7, 6, 7, 5, 7];
export type GoalState = { goal: number };
/** A goal as a vine: one leaf a week, bigger when more days were kept, a flower at the end. */
export function goalScene(s: GoalState): Scene {
  return {
    size: pixels,
    state: s,
    paint(p, t) {
      const k = p.W / 1240, line = (x: number) => (175 + 34 * Math.sin(x / 150)) * k + Math.sin(t * 1.2 + x / 90) * 0.7;
      p.clear();
      const end = 20 + s.goal * 1160;
      for (let x = 20; x < end; x += 1.5) {
        const y = line(x);
        p.put(x * k, y - 1, hex("#a8733f")); p.put(x * k, y, hex("#6f4526")); p.put(x * k, y + 1, hex("#3a2215"));
      }
      KEPT.forEach((kept, i) => {
        const x = 80 + i * 92, open = smooth(0, 70, end - x), up = i % 2 === 0;
        p.leaf(Math.round(x * k), Math.round(line(x)), (34 + kept * 8.5) * k * open, 1, (up ? 0.85 : -0.8) + 0.06 * Math.sin(t * 1.7 + i));
      });
      const bloom = smooth(0.97, 1, s.goal);
      if (bloom > 0) p.flower(Math.round(1182 * k), Math.round(line(1182)), 46 * k * bloom, hex("#fbf8ee"), hex("#ffd23f"));
    },
  };
}

export type MoveState = { at: number; hop: number; roots: number; both: number };
/** A phone and the website as two pots. The plant is dug up, roots and all, and hops across. */
export function moveScene(s: MoveState): Scene {
  const ink = hex("#141414"), edge = hex("#34342f");
  return {
    size: { w: 160, h: 136 },
    state: s,
    paint(p, t) {
      p.clear();
      const top = 74;
      const rows = (x: number, y: number, widths: number[], here: number) => widths.forEach((w, i) => {
        const yy = y + i * 9;
        p.rect(x, yy, 5, 5, mix(hex("#6a6a5f"), LIME, here), 1.5);
        p.rect(x + 8, yy + 1, w, 3, mix(hex("#6a6a5f"), hex("#f2f2ef"), here));
      });
      const screen = (x: number, y: number, w: number, h: number) => {
        for (let b = 0; b < h; b++) for (let a = 0; a < w; a++) {
          const f = Math.min(3.99, (b / h) * 3 + hash((x + a) >> 1, b >> 1) * 0.8);
          p.put(x + a, y + b, b < 2 ? hex(b ? "#62a81a" : "#93d62a") : SOIL[Math.floor(f)]);
        }
      };
      p.rect(20, top, 38, 61, edge, 5); p.rect(21, top + 1, 36, 59, ink, 4); screen(23, top + 5, 32, 50); p.rect(35, top + 57, 8, 1, hex("#6a6a5f"));
      rows(28, top + 18, [14, 10, 12], 1);
      p.rect(84, top, 74, 50, edge, 4); p.rect(85, top + 1, 72, 48, ink, 3); screen(87, top + 9, 68, 38);
      for (const [i, c] of ["#ff7a6b", "#ffd23f", "#69cc37"].entries()) p.rect(89 + i * 5, top + 4, 3, 3, hex(c));
      rows(94, top + 18, [44, 30, 38], s.both);
      const x = Math.round(39 + s.at * 82), foot = Math.round(top + 2 - s.hop);
      if (s.roots > 0) for (const [dx, bend] of [[0, 0], [-1, -0.7], [1, 0.7], [-1, -0.25], [1, 0.3]]) {
        for (let i = 0; i < 10; i++) p.put(x + dx + bend * i + (hash(i, dx) > 0.7 ? 1 : 0), foot + i, hex("#a5764c"), s.roots);
      }
      p.sapling({ x, foot, tall: 46, grow: 1 }, t);
    },
  };
}
