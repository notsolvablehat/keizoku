import { all, hex, type RGB } from "./kit";

/** Skies and small visitors shared by the website's garden and the app's. */
export const SKY = {
  day: all("#8fd6d8", "#aee2d2", "#cdebc6", "#e6f1b8", "#f6f6b4"),
  storm: all("#35444a", "#40514f", "#4d5e5b", "#5f706a", "#7b8a80"),
  night: all("#0d1424", "#121c31", "#1a2a42", "#253c52", "#38565f"),
  dawn: all("#93d3d0", "#c3d6df", "#efc9d2", "#fbd0a4", "#f7ee92"),
};
export const SUN = all("#fffbe0", "#fff0a0", "#ffe26a");
export const MOON = all("#f4f1dc", "#d5d3c4", "#b4b5ad");
export const BIRD = ["..rr....", ".rkrr...", "yrrrrr..", "..wwrrr.", "..wwwrrt", "...wwrt.", "....k..."];
export const INKS: Record<string, RGB> = { o: hex("#7a3f24"), s: hex("#c97b3f"), b: hex("#f0d9a8"), e: hex("#5b4630"), r: hex("#d6503a"), k: hex("#1c1512"), y: hex("#f5b52e"), w: hex("#fbe9cf"), t: hex("#7d2c22") };
