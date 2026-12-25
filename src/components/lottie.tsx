"use client";
import { useEffect, useRef } from "react";

type Props = {
  /** A file in public/lottie, without .json */
  name: string;
  loop?: boolean;
  /** Change it to play again from the start. */
  playKey?: number | string;
  className?: string;
  label?: string;
  onComplete?: () => void;
};

/** Drawn on their own dark shape, so their chalk lines stay chalk in the light theme (globals.css). */
const ON_DARK = new Set(["screen-time-hero"]);

/**
 * Plays one of Keizoku's Lottie animations (lottie-web, SVG renderer, loaded on demand).
 * With Reduce Motion on, it shows the last frame and doesn't move.
 */
export function Lottie({ name, loop = false, playKey, className, label, onComplete }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onComplete);
  useEffect(() => {
    done.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    let anim: { destroy(): void } | null = null;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      if (cancelled) return;
      const a = lottie.loadAnimation({ container: el, renderer: "svg", loop: loop && !still, autoplay: !still, path: `/lottie/${name}.json` });
      if (still) a.addEventListener("DOMLoaded", () => a.goToAndStop(a.totalFrames - 1, true));
      a.addEventListener("complete", () => done.current?.());
      anim = a;
    });
    return () => {
      cancelled = true;
      anim?.destroy();
    };
  }, [name, loop, playKey]);

  return <div ref={box} className={`${ON_DARK.has(name) ? "" : "keizoku-lottie "}${className ?? ""}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
