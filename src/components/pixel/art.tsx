"use client";
import { useEffect, useRef } from "react";
import { all, clamp, hash, hex, mount, smooth, type Painter, type RGB } from "./kit";

type Art = { w: number; h: number; /** Seconds until it's finished (or, for the endless ones, a good moment to hold still on). */ length: number; paint: (p: Painter, t: number) => void };

const SOIL_INKS = all("#8a5c3d", "#6b452c", "#4a2f1f");
/** A little heap of earth for a plant to stand in. */
function heap(p: Painter, cx: number, y: number, half: number) {
  for (let x = -half; x <= half; x++) {
    const top = Math.round(5 * Math.sqrt(1 - (x / (half + 1)) ** 2));
    for (let d = 0; d <= top; d++) p.put(cx + x, y - d, SOIL_INKS[d === top ? 0 : hash(x, d) > 0.6 ? 2 : 1]);
  }
}
const out = (t: number) => 1 - (1 - clamp(t)) ** 3;
const spark = (p: Painter, x: number, y: number, on: number, c: RGB) => {
  if (on <= 0) return;
  p.put(x, y, c);
  if (on > 0.5) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.put(x + a, y + b, c);
};

const FLAME = all("#fff7c2", "#e6fb7a", "#c6f432", "#7fb82a");
const PAPER = all("#c6f432", "#37a336", "#ffd23f", "#ff9f7a", "#f6f6f2", "#8fd6d8");

const ART = {
  /** The app opening, and a goal reached. */
  grow: { w: 64, h: 64, length: 1.4, paint(p, t) {
    heap(p, 32, 61, 14);
    p.sapling({ x: 32, foot: 57, tall: 44, grow: out(t / 1.3) }, t);
  } },
  /** A focus session finished. */
  bloom: { w: 72, h: 72, length: 2.2, paint(p, t) {
    heap(p, 36, 69, 15);
    p.sapling({ x: 36, foot: 65, tall: 48, grow: out(t / 1.5) }, t);
    const open = smooth(1.3, 2, t);
    if (open > 0) p.flower(37 + Math.round(Math.sin(t * 1.7) * 0.6), 15, 7.5 * open, hex("#fbf8ee"), hex("#ffd23f"));
    for (let i = 0; i < 8; i++) spark(p, 8 + hash(i, 1) * 56, 6 + hash(i, 2) * 42, t > 1.6 ? Math.sin(t * 3 + i * 2) : 0, PAPER[i % 3]);
  } },
  /** No habits yet: a sprout just out of the ground, and a butterfly to keep it company. */
  empty: { w: 72, h: 72, length: 4, paint(p, t) {
    p.disc(36, 33, 20, all("#f4ffc9", "#e0f59a", "#cbe86a"), 0);
    heap(p, 36, 64, 22);
    p.sapling({ x: 36, foot: 60, tall: 95, grow: 0.2 }, t);
    const x = Math.round(36 + 22 * Math.sin(t * 0.7)), y = Math.round(24 + 7 * Math.sin(t * 1.5)), flap = Math.floor(t * 6) % 2;
    const wing = hex("#ff9f7a"), tip = hex("#d6503a");
    for (let i = 1; i <= (flap ? 3 : 1); i++) for (const s of [-1, 1]) { p.put(x + s * i, y - 1, i === 3 ? tip : wing); p.put(x + s * i, y, wing); if (i < 3) p.put(x + s * i, y + 1, tip); }
    for (let b = -1; b < 3; b++) p.put(x, y + b, hex("#2a1b14"));
  } },
  flame: { w: 24, h: 28, length: 0.5, paint(p, t) {
    const beat = Math.floor(t * 9);
    for (let y = 0; y < 28; y++) for (let x = 0; x < 24; x++) {
      const up = (27 - y) / 27, sway = Math.sin(up * 5 - t * 6) * 2.2 * up;
      const half = 9.5 * Math.sin(Math.PI * clamp(up * 0.86 + 0.15) ** 0.72) * (1 - up * 0.35) + (hash(y >> 1, beat) - 0.5) * 2.4 * up;
      const d = Math.abs(x - 11.5 - sway) / Math.max(0.1, half);
      if (d > 1 || half < 0.7) continue;
      const heat = d + up * 0.75;
      p.put(x, y, FLAME[heat < 0.42 ? 0 : heat < 0.72 ? 1 : heat < 1.15 ? 2 : 3]);
    }
    const s = (t * 0.8) % 1;
    p.put(6 + Math.sin(t * 3) * 2, 12 - s * 12, FLAME[1], 1 - s); p.put(18, 14 - ((s + 0.5) % 1) * 14, FLAME[2], 1 - ((s + 0.5) % 1));
  } },
  /** Choosing an app to limit: the phone's hours drain away while a vine closes in. */
  hours: { w: 64, h: 64, length: 3.4, paint(p, t) {
    const spent = clamp((t % 5) / 3.6);
    p.rect(17, 4, 30, 56, hex("#6a6a5f"), 5); p.rect(18, 5, 28, 54, hex("#141414"), 4); p.rect(20, 9, 24, 44, hex("#2a2a27"), 1);
    const full = Math.round(42 * (1 - spent));
    for (let y = 0; y < full; y++) for (let x = 0; x < 22; x++) p.put(21 + x, 52 - y, y === full - 1 ? hex("#e6fd9c") : hash(x >> 1, y >> 1) > 0.8 ? hex("#a9d41f") : hex("#c6f432"));
    p.rect(29, 55, 6, 2, hex("#6a6a5f"));
    if (spent >= 1) { p.rect(27, 28, 11, 9, hex("#c6f432"), 1); p.rect(29, 23, 7, 5, hex("#c6f432"), 1); p.rect(31, 25, 3, 3, hex("#2a2a27")); p.rect(32, 31, 1, 3, hex("#141414")); }
    for (let i = 0; i < spent * 58; i++) for (const s of [-1, 1]) {
      const x = 32 + s * (17 + 2.5 * Math.sin(i / 6 + s)), y = 61 - i;
      p.put(x, y, hex("#4f8a1c")); p.put(x + 1, y, hex("#2c5a14"));
      if (i % 13 === 8) p.leaf(Math.round(x), Math.round(y), 9 * clamp((spent * 58 - i) / 8), i % 26 === 8 ? s : -s, 0.5);
    }
  } },
  /** Paper bits thrown from the middle, falling away. */
  confetti: { w: 120, h: 120, length: 2.4, paint(p, t) {
    for (let i = 0; i < 90; i++) {
      const a = hash(i, 1) * Math.PI * 2, v = 26 + 62 * hash(i, 2), drag = (1 - Math.exp(-2.4 * t)) / 1.5;
      const x = 60 + Math.cos(a) * v * drag + Math.sin(t * 5 + i) * 2, y = 52 + Math.sin(a) * v * drag - 14 * drag + 24 * t * t * 0.55;
      const turn = Math.sin(t * 9 + i * 1.7), w = 1 + Math.round(Math.abs(turn) * 2), h = hash(i, 3) > 0.5 ? 3 : 2;
      p.rect(Math.round(x), Math.round(y), w, h, PAPER[i % PAPER.length], 0, clamp((2.4 - t) / 0.5));
    }
  } },
} satisfies Record<string, Art>;

/** One of Keizoku's small pixel animations. It fills its box and keeps its pixels square and sharp. */
export function PixelArt({ name, loop = false, className = "", label, onComplete }: { name: keyof typeof ART; loop?: boolean; className?: string; label?: string; onComplete?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const done = useRef(onComplete);
  useEffect(() => { done.current = onComplete; }, [onComplete]);
  useEffect(() => {
    const art: Art = ART[name];
    // A one-off burst has nothing to hold still on.
    const still = name === "confetti" ? art.length : art.length + 1;
    const stop = mount(canvas.current!, { size: { w: art.w, h: art.h }, still, paint: (p, t) => { p.clear(); art.paint(p, t); } });
    const timer = loop ? 0 : window.setTimeout(() => done.current?.(), art.length * 1000);
    return () => { stop(); clearTimeout(timer); };
  }, [name, loop]);
  return <canvas ref={canvas} className={`object-contain [image-rendering:pixelated] ${className}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
