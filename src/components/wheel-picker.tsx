"use client";
import { animate, useMotionValue, useMotionValueEvent, useReducedMotion, type AnimationPlaybackControls } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { motionTokens } from "./arc/lib/motion-tokens";

const ROW = 44; // px per number
const SHOWN = 3; // numbers drawn above and below the middle

/**
 * An iPhone-alarm style wheel, moved like uiarc's sliders: drag and flick with momentum, then it springs onto a number.
 * Also: scroll, tap a nearby number, or the arrow keys. The middle number is the value.
 */
export function WheelPicker({ value, min, max, onChange, unit, label }: {
  value: number; min: number; max: number; onChange: (v: number) => void; unit: string; label: string;
}) {
  const reduced = useReducedMotion() ?? false;
  const pos = useMotionValue(value); // the number under the middle line, fractional while moving
  const [at, setAt] = useState(value);
  useMotionValueEvent(pos, "change", setAt);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const drag = useRef<{ y: number; from: number; samples: { t: number; y: number }[]; moved: boolean } | null>(null);
  const wheelTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const last = useRef(value);

  const clamp = (v: number) => Math.min(max, Math.max(min, v));
  // Past either end the wheel stretches a little, like rubber, then springs back.
  const rubber = (v: number) => (v < min ? min - (1 - 1 / ((min - v) * 0.6 + 1)) : v > max ? max + (1 - 1 / ((v - max) * 0.6 + 1)) : v);

  const settle = (target: number, velocity = 0) => {
    const to = clamp(Math.round(target));
    anim.current?.stop();
    if (reduced) pos.jump(to);
    else anim.current = animate(pos, to, { type: "spring", stiffness: 380, damping: 38, velocity });
    if (to !== last.current) {
      last.current = to;
      onChange(to);
    }
  };

  // A value set from outside (the 5h / 10h / 15h presets) glides there.
  useEffect(() => {
    if (value === last.current) return;
    last.current = value;
    anim.current?.stop();
    if (reduced) pos.jump(value);
    else anim.current = animate(pos, value, motionTokens.spring.smooth);
  }, [value, pos, reduced]);

  useEffect(() => () => {
    anim.current?.stop();
    if (wheelTimer.current) clearTimeout(wheelTimer.current);
  }, []);

  // A light tick on phones as each number passes the middle.
  const tick = useRef(Math.round(value));
  useMotionValueEvent(pos, "change", (v) => {
    const n = Math.round(v);
    if (n !== tick.current) {
      tick.current = n;
      if (drag.current && typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(4);
    }
  });

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    anim.current?.stop();
    drag.current = { y: e.clientY, from: pos.get(), samples: [{ t: e.timeStamp, y: e.clientY }], moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    if (Math.abs(e.clientY - d.y) > 3) d.moved = true;
    pos.set(rubber(d.from + (d.y - e.clientY) / ROW));
    d.samples.push({ t: e.timeStamp, y: e.clientY });
    if (d.samples.length > 6) d.samples.shift();
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (!d.moved) {
      // A tap on a number above or below the middle picks it.
      const rect = e.currentTarget.getBoundingClientRect();
      const offset = Math.round((e.clientY - (rect.top + rect.height / 2)) / ROW);
      settle(pos.get() + offset);
      return;
    }
    const first = d.samples[0], end = d.samples[d.samples.length - 1];
    const dt = Math.max(1, end.t - first.t) / 1000;
    // Numbers per second, capped so a hard flick carries a handful of numbers, not the whole range.
    const velocity = Math.max(-24, Math.min(24, (first.y - end.y) / ROW / dt));
    // Momentum: a flick carries on for a moment, like a real wheel, before the spring catches the nearest number.
    settle(pos.get() + velocity * 0.15, velocity);
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    anim.current?.stop();
    pos.set(rubber(pos.get() + e.deltaY / ROW / 2));
    if (wheelTimer.current) clearTimeout(wheelTimer.current);
    wheelTimer.current = setTimeout(() => settle(pos.get()), 90);
  };

  const base = Math.round(at);
  const rows: number[] = [];
  for (let k = base - SHOWN - 1; k <= base + SHOWN + 1; k++) rows.push(k);

  return (
    <div
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuetext={`${value} ${unit}`}
      onKeyDown={(e) => {
        const step = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : e.key === "PageUp" ? 5 : e.key === "PageDown" ? -5 : 0;
        if (e.key === "Home") { e.preventDefault(); settle(min); }
        else if (e.key === "End") { e.preventDefault(); settle(max); }
        else if (step) { e.preventDefault(); settle(Math.round(pos.get()) + step); }
      }}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      className="relative h-[220px] w-full cursor-grab touch-none overflow-hidden rounded-(--radius-panel) outline-offset-[-2px] select-none active:cursor-grabbing [mask-image:linear-gradient(transparent,#000_28%,#000_72%,transparent)] [perspective:500px]"
    >
      <div className="absolute inset-x-4 top-1/2 h-11 -translate-y-1/2 rounded-(--radius-control) bg-(--surface-muted)" />
      <span className="absolute top-1/2 left-[calc(50%+40px)] -translate-y-1/2 text-[17px] font-medium text-(--text-secondary)">{unit}</span>
      {rows.map((k) => {
        const d = k - at; // rows from the middle, fractional
        if (k < min || k > max || Math.abs(d) > SHOWN + 0.5) return null;
        const a = Math.abs(d);
        return (
          <span
            key={k}
            aria-hidden="true"
            className="absolute top-1/2 left-[calc(50%-36px)] flex h-11 w-16 items-center justify-end font-semibold tracking-tight tabular-nums will-change-transform"
            style={{
              transform: `translateY(calc(-50% + ${d * ROW}px)) rotateX(${-d * 20}deg) scale(${1 - Math.min(a, 3) * 0.08})`,
              opacity: Math.max(0, 1 - a * 0.3),
              fontSize: 40 - Math.min(a, 1) * 12,
              color: a < 0.5 ? "var(--foreground)" : "var(--text-secondary)",
            }}
          >
            {k}
          </span>
        );
      })}
    </div>
  );
}
