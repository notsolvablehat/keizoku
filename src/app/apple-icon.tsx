import { ImageResponse } from "next/og";

// Home-screen icon: the sprout, full-bleed on charcoal (iOS rounds the corners itself).
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: "#141414" }}>
      <svg width="180" height="180" viewBox="12 10 76 76">
        <path d="M28 78q22-12 44 0z" fill="#3A3A36" />
        <path d="M50 73V48" stroke="#F2F2EF" strokeWidth="7" strokeLinecap="round" />
        <path d="M50 56c-14 0-22-10-22-22 12 0 22 8 22 22z" fill="#F2F2EF" />
        <path d="M50 50c0-16 10-26 24-26 0 14-10 26-24 26z" fill="#C6F432" />
      </svg>
    </div>,
    size,
  );
}
