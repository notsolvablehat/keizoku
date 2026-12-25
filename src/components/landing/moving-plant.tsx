"use client";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { mount } from "../pixel/kit";
import { moveScene, type MoveState } from "./pixel-scenes";
import css from "./landing.module.css";

const HOMES = {
  phone: { label: "On your phone", title: "Rooted in your phone", body: "No account, no internet, nothing sent anywhere. Your habits live inside the Android app and only there." },
  account: { label: "In an account", title: "Growing in both places", body: "Sign in and the same habits are on the website and in the app, kept in step." },
} as const;
type Home = keyof typeof HOMES;
/** Where the habits live. The plant is dug up, roots and all, and hops to its new pot. */
export function MovingPlant() {
  const [home, setHome] = useState<Home>("phone");
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<MoveState>({ at: 0, hop: 0, roots: 0, both: 0 });
  const first = useRef(true);

  useEffect(() => mount(canvas.current!, moveScene(state.current)), []);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const s = state.current;
    const to = home === "phone" ? 0 : 1;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      Object.assign(s, { at: to, hop: 0, roots: 0, both: to });
      // Nothing repaints on its own when motion is off, so draw the new place once.
      return mount(canvas.current!, moveScene(s));
    }
    const tl = gsap.timeline()
      .to(s, { roots: 1, duration: 0.15 }, 0)
      .to(s, { at: to, duration: 0.9, ease: "power1.inOut" }, 0)
      .to(s, { hop: 20, duration: 0.45, ease: "power2.out" }, 0)
      .to(s, { hop: 0, duration: 0.45, ease: "bounce.out" }, 0.5)
      .to(s, { roots: 0, duration: 0.12 }, 0.78)
      .to(s, { both: to, duration: 0.4 }, 0.75);
    return () => void tl.kill();
  }, [home]);

  return (
    <section className={css.home}>
      <div className={`${css.wrap} ${css.homeGrid}`}>
        <div>
          <h2 data-rise-in>Yours to keep. Yours to move.</h2>
          <div className={css.pick} role="group" aria-label="Where your habits live">
            {(Object.keys(HOMES) as Home[]).map((k) => (
              <button key={k} type="button" aria-pressed={home === k} onClick={() => setHome(k)}>{HOMES[k].label}</button>
            ))}
          </div>
          <div className={css.homeText} aria-live="polite"><h3>{HOMES[home].title}</h3><p>{HOMES[home].body}</p></div>
          <p className={css.promise}>Move between the two whenever you like and your history comes along. No ads and no trackers in either.</p>
        </div>
        <canvas ref={canvas} data-pots role="img" aria-label={home === "phone" ? "The plant growing out of a phone" : "The plant growing out of the website"} />
      </div>
    </section>
  );
}
