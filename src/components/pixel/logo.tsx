/** Keizoku's sprout and name as pixels. The sprout is 16 × 16: G soil, S stem, W small leaf, L big leaf. */
const SPROUT = [
  "...........LLLL.",
  ".........LLLLLL.",
  "........LLLLLLL.",
  "........LLLLLL..",
  ".WWWW...LLLLLL..",
  ".WWWWW..LLLLL...",
  ".WWWWWW.LLL.....",
  "..WWWWWSSL......",
  "...WWWWSS.......",
  "....WWWSS.......",
  ".......SS.......",
  ".......SS.......",
  ".......SS.......",
  ".......SS.......",
  "...GGGGGGGGGG...",
  ".GGGGGGGGGGGGGG.",
];
const NAME = [
  "##...##........##...............##...........",
  "##..##.........##...............##...........",
  "##.##...........................##...........",
  "####.....####..##.######..####..##..##.##..##",
  "###.....##..##.##....##..##..##.##.##..##..##",
  "####....######.##...##...##..##.####...##..##",
  "##.##...##.....##..##....##..##.####...##..##",
  "##..##..##..##.##.##.....##..##.##.##..##..##",
  "##...##..####..##.######..####..##..##..#####",
];
const path = (rows: string[], ink: string) =>
  rows.flatMap((row, y) => [...row.matchAll(new RegExp(`${ink}+`, "g"))].map((m) => `M${m.index} ${y}h${m[0].length}v1h-${m[0].length}z`)).join("");

/** The four parts of the sprout, on a 16 × 16 grid. */
export const SPROUT_PATHS = { soil: path(SPROUT, "G"), stem: path(SPROUT, "S"), small: path(SPROUT, "W"), big: path(SPROUT, "L") };
export type SproutInks = { soil: string; stem: string; small: string; big: string };
export const SPROUT_ON_DARK: SproutInks = { soil: "#3A3A36", stem: "#F2F2EF", small: "#F2F2EF", big: "#C6F432" };

export function PixelSprout({ size, inks, label }: { size: number; inks: SproutInks; label?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" shapeRendering="crispEdges" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <path d={SPROUT_PATHS.soil} fill={inks.soil} />
      <path d={SPROUT_PATHS.stem} fill={inks.stem} />
      <path d={SPROUT_PATHS.small} fill={inks.small} />
      <path d={SPROUT_PATHS.big} fill={inks.big} />
    </svg>
  );
}

/** The app's icon: the sprout on a charcoal tile with stepped corners. */
export function PixelAppIcon({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="-3 -3 22 22" shapeRendering="crispEdges" aria-hidden="true">
      <path d="M0 -3h16v1h1v1h1v1h1v16h-1v1h-1v1h-1v1H0v-1h-1v-1h-1v-1h-1V0h1v-1h1v-1h1z" fill="#141414" />
      {(["soil", "stem", "small", "big"] as const).map((k) => <path key={k} d={SPROUT_PATHS[k]} fill={SPROUT_ON_DARK[k]} />)}
    </svg>
  );
}

/** "Keizoku" in pixels; `pixel` is how big one of them is on the page. */
export function PixelName({ pixel = 2 }: { pixel?: number }) {
  return (
    <svg width={45 * pixel} height={9 * pixel} viewBox="0 0 45 9" shapeRendering="crispEdges" role="img" aria-label="Keizoku">
      <path d={path(NAME, "#")} fill="currentColor" />
    </svg>
  );
}
