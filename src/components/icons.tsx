import { PixelSprout } from "./pixel/logo";

/** Keizoku's own mark, in the theme's colours. Every other icon is in pixel/icons.tsx. */
export function SproutMark({ size = 40 }: { size?: number }) {
  return <PixelSprout size={size} label="Keizoku" inks={{ soil: "var(--border-strong)", stem: "var(--foreground)", small: "var(--foreground)", big: "var(--accent)" }} />;
}
