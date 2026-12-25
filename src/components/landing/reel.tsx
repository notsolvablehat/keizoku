"use client";
import { useEffect, useRef } from "react";
import { all, dither, hash, hex, Painter } from "../pixel/kit";
import css from "./landing.module.css";

const W = 42, H = 44;
/** Little pretend reels: a beach at sunset, a city at night, a cat, some mountains. */
const REELS: ((p: Painter) => void)[] = [
  (p) => {
    p.sky(all("#5b2a86", "#c0377f", "#f4644d", "#fdb44b"), 28);
    p.disc(21, 25, 8, all("#fff3b8", "#ffe27a", "#ffc94d"), 5);
    for (let y = 28; y < H; y++) for (let x = 0; x < W; x++) p.put(x, y, hex(Math.abs(x - 21) < 9 - (y - 28) * 0.4 && y % 2 ? "#ffc94d" : dither(x, y) > 0.5 ? "#53307f" : "#432a70"));
    p.rect(33, 14, 2, 24, hex("#241238"));
    for (const [a, b] of [[-6, 2], [-5, 1], [-4, 0], [-3, 0], [-2, 0], [6, 2], [5, 1], [4, 0], [3, 0], [2, 0], [-4, 4], [-3, 3], [-2, 2], [4, 4], [3, 3], [2, 2], [0, -1], [1, -1]]) p.rect(33 + a, 13 + b, 2, 2, hex("#241238"));
    p.rect(26, 38, 16, 6, hex("#241238"), 3);
  },
  (p) => {
    p.sky(all("#131a3a", "#243067", "#4a3f8c", "#a04f94"), 36);
    for (let i = 0; i < 26; i++) p.put(hash(i, 1) * W, hash(i, 2) * 20, hex("#ffffff"), 0.8);
    for (let i = 0; i < 7; i++) {
      const h = 12 + Math.floor(hash(i, 4) * 20), x = i * 6;
      p.rect(x, H - h, 6, h, hex(i % 2 ? "#0f1430" : "#181e44"));
      for (let y = H - h + 2; y < H - 1; y += 3) for (const a of [1, 4]) if (hash(x + a, y) > 0.45) p.put(x + a, y, hex("#ffd86b"));
    }
  },
  (p) => {
    p.rect(0, 0, W, H, hex("#ff9f7a"));
    for (let y = 0; y < H; y += 6) for (let x = (y / 6) % 2 ? 3 : 0; x < W; x += 6) p.rect(x, y, 2, 2, hex("#ffb596"));
    const fur = hex("#3a3036"), soft = hex("#574850"), pink = hex("#ff8fa3");
    for (const s of [0, 1]) for (let i = 0; i < 8; i++) { const x = s ? 32 - i : 9 + i; p.rect(x, 8 + (i > 3 ? 0 : 6 - i * 2), 1, 12, fur); }
    p.rect(8, 15, 26, 22, fur, 7); p.rect(12, 36, 18, 8, fur, 2); p.rect(15, 28, 12, 7, soft, 3);
    for (const x of [13, 25]) { p.rect(x, 20, 5, 6, hex("#c6f432"), 1); p.rect(x + 2, 20, 1, 6, hex("#141414")); }
    p.rect(19, 28, 4, 2, pink); p.rect(20, 30, 2, 2, fur);
    for (const y of [28, 31]) { p.rect(5, y, 7, 1, hex("#f6f6f2")); p.rect(30, y, 7, 1, hex("#f6f6f2")); }
  },
  (p) => {
    p.sky(all("#5cc4e8", "#8fd9ee", "#c8eef2", "#f6f6d8"), 34);
    const peak = (cx: number, top: number, c: string, snow: string) => {
      for (let x = 0; x < W; x++) for (let y = top + Math.abs(x - cx) + (hash(x >> 1) > 0.5 ? 1 : 0); y < H; y++) p.put(x, y, hex(y < top + 7 + (x % 3) ? snow : x > cx ? c : "#6d86a8"));
    };
    peak(12, 14, "#566c8f", "#ffffff"); peak(30, 9, "#4b5f80", "#ffffff");
    for (let x = 0; x < W; x++) p.rect(x, 35 - Math.round(2 * Math.sin(x / 6)), 1, 12, hex("#3f8f55"));
    for (let i = 0; i < 6; i++) { const x = 2 + i * 7; for (let k = 0; k < 7; k++) p.rect(x + 2 - (k >> 1), 31 + k, 1 + (k >> 1) * 2, 1, hex("#1f5a3a")); }
  },
];

export function Reel({ kind }: { kind: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const p = new Painter(canvas.current!);
    p.resize(W, H);
    REELS[kind % REELS.length](p);
    p.show();
  }, [kind]);
  return <canvas ref={canvas} className={css.reel} />;
}
