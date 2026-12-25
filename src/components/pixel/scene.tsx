"use client";
import { useEffect, useRef } from "react";
import { mount, type Scene } from "./kit";

type Numbers = Record<string, number>;

/**
 * A pixel picture that fills its (sized, `relative`) parent. When `to` changes, the picture moves there; it starts
 * at `from`. `make` is read once: give the component a new `key` when the picture itself is a different one.
 */
export function PixelScene<S extends Numbers>({ make, to, from, ms = 900, className = "" }: { make: (s: S) => Scene; to: S; from?: Partial<S>; ms?: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = useRef({ make, start: { ...to, ...from } as S });
  const live = useRef<{ s: Numbers; draw: () => void } | null>(null);
  useEffect(() => {
    const s = { ...first.current.start };
    const stop = mount(canvas.current!, { ...first.current.make(s), calm: true });
    live.current = { s, draw: stop.draw };
    return () => { live.current = null; stop(); };
  }, []);
  const target = JSON.stringify(to);
  useEffect(() => {
    const now = live.current!, goal: Numbers = JSON.parse(target), begin = { ...now.s };
    if (ms === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      Object.assign(now.s, goal);
      return now.draw();
    }
    const t0 = performance.now();
    let frame = 0;
    const move = () => {
      const f = Math.min(1, (performance.now() - t0) / ms), eased = 1 - (1 - f) ** 3;
      for (const k in goal) now.s[k] = (begin[k] ?? 0) + (goal[k] - (begin[k] ?? 0)) * eased;
      if (f < 1) frame = requestAnimationFrame(move);
    };
    move();
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return <canvas ref={canvas} aria-hidden="true" className={`pointer-events-none absolute top-0 left-0 max-w-none [image-rendering:pixelated] ${className}`} />;
}
