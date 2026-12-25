import { ImageResponse } from "next/og";
import { SPROUT_ON_DARK, SPROUT_PATHS } from "@/components/pixel/logo";

// Link previews (Google, WhatsApp, LinkedIn, X). Also re-used as the Twitter image.
export const alt = "Keizoku: keep the chain, even on bad days";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const charcoal = "#141414";
const card = "#1C1C1B";
const line = "#3A3A36";
const chalk = "#F2F2EF";
const stone = "#A3A39C";
const lime = "#C6F432";

function Sprout({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16">
      {(["soil", "stem", "small", "big"] as const).map((k) => <path key={k} d={SPROUT_PATHS[k]} fill={SPROUT_ON_DARK[k]} />)}
    </svg>
  );
}

export default function OpengraphImage() {
  const week = [2, 2, 1, 2, 0, 2, 1];
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", background: charcoal, color: chalk, padding: 72, fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <Sprout size={64} />
          <div style={{ fontSize: 44, fontWeight: 700, letterSpacing: -1.5 }}>Keizoku</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 80, fontWeight: 700, lineHeight: 1.02, letterSpacing: -3, maxWidth: 640 }}>
            Keep the chain. Even on bad days.
          </div>
          <div style={{ fontSize: 28, marginTop: 28, color: stone, maxWidth: 620 }}>
            A habit tracker with a tiny minimum for every habit, so bad days still count.
          </div>
        </div>
      </div>
      <div
        style={{
          width: 380,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: card,
          borderRadius: 32,
          border: `2px solid ${line}`,
          alignSelf: "center",
          padding: "44px 0",
        }}
      >
        <Sprout size={150} />
        <div style={{ display: "flex", alignItems: "flex-end", marginTop: 16 }}>
          <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -3, lineHeight: 1 }}>12</div>
          <div style={{ fontSize: 26, color: stone, marginLeft: 10, marginBottom: 10 }}>day streak</div>
        </div>
        <div style={{ display: "flex", gap: 10, marginTop: 28 }}>
          {week.map((v, i) => (
            <div
              key={i}
              style={{
                width: 30,
                height: 30,
                borderRadius: 8,
                background: v === 2 ? lime : v === 1 ? "#5B6E1E" : "#242422",
              }}
            />
          ))}
        </div>
      </div>
    </div>,
    size,
  );
}
