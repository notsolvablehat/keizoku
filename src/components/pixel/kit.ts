/** Pixel-art brushes shared by the landing page's scenes and the app's little animations. No images anywhere. */
export type RGB = readonly [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const all = (...h: string[]) => h.map(hex);
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** The same "random" number for the same input, so nothing jumps between frames. */
export const hash = (x: number, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const dither = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)];

export const LIME = hex("#c6f432");
export const LEAF = all("#12401f", "#1f762c", "#37a336", "#69cc37", "#b2ee4c");
export const SOIL = all("#6b452c", "#54341f", "#3d2618", "#2a1b14", "#1a1412", "#141414");
const BARK = all("#3b2118", "#5e3526", "#86513a");
const STONE = all("#6f6358", "#93867a");
const GRASS = all("#3f7a16", "#62a81a", "#93d62a", "#c6f432");

/** Leaves on the grown plant: where on the stem, which side, how long, and when each one lets go. */
const LEAVES = [
  { at: 0.3, side: -1, len: 0.34, drop: 0.55 },
  { at: 0.38, side: 1, len: 0.36, drop: 0.3 },
  { at: 0.54, side: -1, len: 0.33, drop: 0.12 },
  { at: 0.62, side: 1, len: 0.31, drop: 0.45 },
  { at: 0.77, side: -1, len: 0.24, drop: 0.36 },
  { at: 0.84, side: 1, len: 0.23, drop: 0.02 },
];

export type Plant = { x: number; foot: number; tall: number; grow: number; storm?: number; rain?: number; wilt?: number; shed?: number; phase?: number };
type Ground = (x: number) => number;

export class Painter {
  W = 0;
  H = 0;
  /** What the light does to every colour that goes through lit(). */
  light: RGB = [1, 1, 1];
  private image!: ImageData;
  private buf!: Uint32Array;

  constructor(private canvas: HTMLCanvasElement, private ctx = canvas.getContext("2d")!) {}

  resize(W: number, H: number) {
    this.W = this.canvas.width = W;
    this.H = this.canvas.height = H;
    this.image = this.ctx.createImageData(W, H);
    this.buf = new Uint32Array(this.image.data.buffer);
  }
  clear() { this.buf.fill(0); }
  show() { this.ctx.putImageData(this.image, 0, 0); }

  put = (x: number, y: number, c: RGB, a = 1) => {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.W || y >= this.H || a <= 0) return;
    const i = y * this.W + x, o = this.buf[i];
    let alpha = 255;
    if (a < 1) {
      if (o >>> 24 === 0) alpha = Math.round(a * 255);
      else { c = mix([o & 255, (o >> 8) & 255, (o >> 16) & 255], c, a); alpha = o >>> 24; }
    }
    this.buf[i] = (alpha << 24) | (c[2] << 16) | (c[1] << 8) | (c[0] & 255);
  };
  lit = (c: RGB, k = 1): RGB => {
    const l = this.light;
    return [c[0] * (1 + (l[0] - 1) * k), c[1] * (1 + (l[1] - 1) * k), c[2] * (1 + (l[2] - 1) * k)];
  };
  rect = (x: number, y: number, w: number, h: number, c: RGB, round = 0, a = 1) => {
    for (let b = 0; b < h; b++) {
      const e = Math.min(b, h - 1 - b), cut = e < round ? Math.ceil(round - Math.sqrt(round * round - (round - e - 0.5) ** 2)) : 0;
      for (let i = cut; i < w - cut; i++) this.put(x + i, y + b, c, a);
    }
  };
  disc = (cx: number, cy: number, r: number, inks: RGB[], halo: number) => {
    const far = r + halo;
    for (let y = -far; y <= far; y++) for (let x = -far; x <= far; x++) {
      const d = Math.hypot(x, y);
      if (d <= r) this.put(cx + x, cy + y, inks[d < r * 0.62 ? 0 : d < r - 1.5 ? 1 : 2]);
      else if (d < far && (1 - (d - r) / halo) * 0.6 > dither(cx + x, cy + y)) this.put(cx + x, cy + y, inks[1], 0.4);
    }
  };
  /** Flat bands of colour with a dithered seam, the way old games did a sky. */
  sky = (stops: RGB[], bottom: number) => {
    const n = stops.length - 1;
    for (let y = 0; y < bottom + 8; y++) {
      const f = clamp(y / bottom) * n, i = Math.min(n - 1, Math.floor(f)), seam = clamp((f - i - 0.5) * 2.2 + 0.5);
      for (let x = 0; x < this.W; x++) this.put(x, y, seam > dither(x, y) ? stops[i + 1] : stops[i]);
    }
  };
  hills = (G: number, base: number, amp: number, len: number, seed: number, c: RGB, trees: boolean) => {
    for (let x = 0; x < this.W; x++) {
      let y = G - base - amp * (Math.sin(x / len + seed) + 0.5 * Math.sin(x / (len * 0.43) + seed * 2));
      if (trees) {
        const cell = Math.floor(x / 9), h = hash(cell, seed) > 0.55 ? 6 + 8 * hash(cell, seed + 1) : 0, off = Math.abs((x % 9) - 4);
        // Steps in from the sides, like a tiny pine.
        if (h) y -= Math.max(0, h - off * 2.6 - (off & 1 ? 1 : 0));
      }
      for (let yy = Math.round(y); yy < G + 8; yy++) this.put(x, yy, yy - y < 1.5 ? mix(c, [255, 255, 255], 0.14) : c);
    }
  };
  /** Earth with grass on top; `bare(x)` says where the soil was turned over for a plant. */
  soil = (G: number, ground: Ground, bare: (x: number) => boolean, t: number, storm = 0, stones = this.W * 0.1) => {
    const { W, H, put, lit } = this, deep = Math.max(1, H - G);
    for (let x = 0; x < W; x++) {
      const top = ground(x);
      for (let y = top; y < H; y++) {
        const f = clamp((y - top) / deep) * (SOIL.length - 1) + (hash(x >> 1, y >> 1) - 0.5) * 0.7, i = clamp(Math.floor(f), 0, SOIL.length - 2);
        put(x, y, lit(clamp(f - i) > dither(x, y) ? SOIL[i + 1] : SOIL[i], 0.75));
      }
      if (bare(x)) { if (hash(x, 41) > 0.7) put(x, top, lit(hex("#8a5c3d"))); continue; }
      const gust = Math.sin(t * 2 + x / 9) * (0.4 + storm);
      for (let d = 0; d < 4; d++) if (d < 2 || hash(x, d) > 0.4) put(x, top + d, lit(GRASS[d === 0 ? 2 : d === 1 ? 1 : 0]));
      const blade = Math.floor(hash(x, 21) * 5) - 1;
      for (let b = 1; b <= blade; b++) put(x + (b > 2 ? Math.round(gust) : 0), top - b, lit(GRASS[b === blade ? 3 : 2]));
      if (hash(x, 31) > 0.965) {
        const c = lit(hash(x, 32) > 0.5 ? hex("#fff7d6") : hex("#ff9f7a"));
        for (const [a, b] of [[0, -5], [-1, -4], [1, -4], [0, -3]]) put(x + a, top + b, c);
        put(x, top - 4, lit(hex("#ffd23f")));
      }
    }
    for (let i = 0; i < stones; i++) {
      const x = Math.floor(hash(i, 51) * W), y = Math.floor(G + 9 + hash(i, 52) * (deep - 14)), r = 1 + Math.floor(hash(i, 53) * 3), fade = clamp((y - G) / deep) * 0.75;
      for (let b = 0; b < r; b++) for (let a = 0; a <= r + 1; a++) if (!(b === 0 && (a === 0 || a === r + 1)) || r < 2) put(x + a, y + b, mix(lit(STONE[b === 0 ? 1 : 0], 0.75), SOIL[4], fade));
    }
  };
  /** One leaf: shaded by which way each pixel faces, with a midrib and a few side veins. */
  leaf = (x: number, y: number, len: number, side: number, angle: number, dry = 0) => {
    if (len < 2) return;
    const cos = Math.cos(angle) * side, sin = -Math.sin(angle), n = Math.ceil(len) + 1;
    const greens = LEAF.map((c) => this.lit(mix(c, hex("#a8892e"), dry * 0.55)));
    for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
      const u = (a * cos + b * sin) / len, v = ((-a * sin + b * cos) * side) / len;
      if (u < 0 || u > 1) continue;
      const half = 0.235 * Math.sin(Math.PI * u ** 0.72) + (len < 9 ? 0.05 : 0);
      if (Math.abs(v) > half) continue;
      const edge = Math.abs(v) / half;
      let ink = v < 0 ? 3 : 2;
      if (v < 0 && edge > 0.25 && edge < 0.8 && u > 0.2 && u < 0.75 && hash(a >> 1, b >> 1) > 0.35) ink = 4;
      if (len > 12 && (u * 5.5 - Math.abs(v) * 7 + 9) % 1 < 0.17) ink--;
      if (edge > 0.8) ink = v < 0 ? 2 : 1;
      if (len > 9 && Math.abs(v) * len < 0.55) ink = 1;
      if (v > 0 && edge > 0.86) ink = 0;
      this.put(x + a, y + b, greens[ink]);
    }
  };
  /** A sapling at any age: `grow` 1 is full, about 0.2 is the tiny version, 0 is nothing. */
  sapling = ({ x: px, foot, tall, grow, storm = 0, rain = 0, wilt = 0, shed = 0, phase = 0 }: Plant, t: number, ground: Ground = () => foot) => {
    if (grow < 0.015) return;
    const { put, lit, leaf } = this, h = tall * grow;
    t += phase;
    const blow = ((Math.sin(t * 1.7) * 0.6 + Math.sin(t * 2.9) * 0.4) * (1 + storm * 3.5) - storm * 5) * clamp(tall / 90, 0.35, 1);
    const at = (s: number) => [px + Math.sin(s * 3) * 3 * grow * clamp(tall / 90, 0.3, 1) + (blow + wilt * 9) * s * s * grow, foot - h * s + wilt * s * s * h * 0.06] as const;
    const young = 1 - smooth(0.25, 0.6, grow), size = clamp(tall / 90, 0.3, 1.2);
    const bark = BARK.map((c, i) => lit(mix(c, LEAF[i + 1], young)));
    for (let y = 0; y <= h; y += 0.5) {
      const s = y / h, [x, yy] = at(s), r = Math.max(0.6, (1 - s * 0.7) * (0.9 + 2 * grow) * size);
      for (let a = -Math.floor(r); a <= Math.floor(r); a++) put(Math.round(x) + a, yy, bark[a < 0 ? 2 : a === 0 ? 1 : 0]);
    }
    const tremble = (i: number) => rain * 0.16 * Math.abs(Math.sin(t * 7 + i * 2.1));
    LEAVES.forEach((l, i) => {
      const open = smooth(l.at * 0.75, l.at * 0.75 + 0.28, grow + (shed > 0 ? 1 : 0));
      if (open <= 0) return;
      // Where it was on the plant when it let go, so a falling leaf doesn't follow the stem down.
      const fall = clamp((shed - l.drop) / 0.42), [x, y] = at(l.at), y0 = fall > 0 ? foot - tall * l.at : y;
      const dy = fall * fall * (ground(px + l.side * 20) - 5 - y0), dx = fall * (l.side * 14 - 16) + Math.sin(fall * 9 + i) * 5 * fall * (1 - fall);
      const lift = 0.42 - wilt * 1.1 - tremble(i) + Math.sin(t * 1.9 + i) * 0.05 * (1 + storm * 2);
      const gone = 1 - smooth(0.8, 1, fall) * smooth(0.75, 1, shed);
      leaf(Math.round(x + dx), Math.round(y0 + dy), tall * l.len * open * gone * (1 - fall * 0.25), l.side, lift * (1 - fall) + Math.sin(fall * 8) * fall * (1 - fall) * 2, wilt * 0.5 + fall * 0.6);
    });
    // The top pair is all a tiny plant has, and it never lets go.
    const [x, y] = at(1), len = (0.045 + 0.1 * smooth(0, 0.22, grow) + 0.02 * grow) * tall;
    leaf(Math.round(x), Math.round(y) + 1, len * 0.92, -1, 0.75 - tremble(3));
    leaf(Math.round(x), Math.round(y) + 1, len * 1.12, 1, 0.95 - tremble(5));
    if (grow > 0.6) leaf(Math.round(x), Math.round(y), len * 0.9, 1, 1.5);
  };
  flower = (x: number, y: number, size: number, petal: RGB, heart: RGB) => {
    const n = Math.ceil(size * 1.6);
    for (let b = -n; b <= n; b++) for (let a = -n; a <= n; a++) {
      const d = Math.hypot(a, b) / size, k = Math.cos(3 * Math.atan2(b, a)) ** 2;
      if (d < 0.5) this.put(x + a, y + b, d < 0.34 ? heart : mix(heart, [90, 60, 20], 0.35));
      else if (d < 0.72 + 0.72 * k) this.put(x + a, y + b, d > 0.6 + 0.72 * k || k < 0.18 ? mix(petal, [120, 130, 110], 0.35) : petal);
    }
  };
  /** Rows of letters, one pixel each; `inks` says what the letters mean. */
  sprite = (rows: string[], x: number, y: number, inks: Record<string, RGB>, flip = false) => {
    rows.forEach((row, b) => [...row].forEach((ch, a) => { if (inks[ch]) this.put(x + (flip ? row.length - 1 - a : a), y + b, this.lit(inks[ch])); }));
  };
}

export type Scene = {
  /** A fixed size in pixels (CSS stretches it), or how many screen pixels wide one drawn pixel is. */
  size: { w: number; h: number } | ((cssWidth: number) => number);
  layout?: (p: Painter) => void;
  paint: (p: Painter, t: number) => void;
  /** Numbers an animation moves from outside: a change repaints at once instead of at the next beat. */
  state?: object;
  /** What to draw for people who ask for less motion: this moment, held still. */
  still?: number;
  /** For the app: everything moves at 12 pictures a second and the phone rests in between. */
  calm?: boolean;
  /** One picture, painted again only when asked. */
  frozen?: boolean;
};

/** Runs a scene on a canvas while it can be seen: 12 pictures a second, or every frame while its state is moving. */
export function mount(canvas: HTMLCanvasElement, scene: Scene): (() => void) & { draw: () => void } {
  const p = new Painter(canvas);
  const reduce = scene.frozen || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const began = performance.now();
  let seen = true, beat = -1, last = "", frame = 0, timer = 0;
  const now = () => (reduce ? (scene.still ?? 0) : Math.floor(((performance.now() - began) / 1000) * 12) / 12);
  // A box with no room yet (styles still loading, a hidden tab) has nothing to draw on.
  const draw = () => { if (p.W < 16 || p.H < 16) return; scene.paint(p, now()); p.show(); };
  const size = () => {
    if (typeof scene.size === "object") p.resize(scene.size.w, scene.size.h);
    else {
      const box = canvas.parentElement!.getBoundingClientRect(), px = scene.size(box.width);
      p.resize(Math.max(1, Math.ceil(box.width / px)), Math.max(1, Math.ceil(box.height / px)));
      canvas.style.width = `${p.W * px}px`;
      canvas.style.height = `${p.H * px}px`;
    }
    scene.layout?.(p);
    draw();
  };
  const loop = () => {
    if (scene.calm) timer = window.setTimeout(() => { frame = requestAnimationFrame(loop); }, 75);
    else frame = requestAnimationFrame(loop);
    if (!seen) return;
    const t = now(), state = scene.state ? Object.values(scene.state).join() : "";
    if (t === beat && state === last) return;
    beat = t;
    last = state;
    draw();
  };
  size();
  const resize = typeof scene.size === "function" ? new ResizeObserver(size) : null;
  resize?.observe(canvas.parentElement!);
  const watch = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; });
  watch.observe(canvas);
  if (!reduce) frame = requestAnimationFrame(loop);
  return Object.assign(() => { cancelAnimationFrame(frame); clearTimeout(timer); resize?.disconnect(); watch.disconnect(); }, { draw });
}
