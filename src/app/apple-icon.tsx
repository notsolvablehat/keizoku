import { ImageResponse } from "next/og";
import { SPROUT_ON_DARK, SPROUT_PATHS } from "@/components/pixel/logo";

// Home-screen icon: the sprout, full-bleed on charcoal (iOS rounds the corners itself).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#141414" }}>
      <svg width="180" height="180" viewBox="-4 -4 24 24">
        {(["soil", "stem", "small", "big"] as const).map((k) => <path key={k} d={SPROUT_PATHS[k]} fill={SPROUT_ON_DARK[k]} />)}
      </svg>
    </div>,
    size,
  );
}
