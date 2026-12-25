import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { mount } from "../pixel/kit";
import { FAIR, pixelGarden, type Weather } from "./pixel-garden";
import { endScene, goalScene, heroScene, weedScene, type GoalState, type HeroState, type VineState } from "./pixel-scenes";

/**
 * The landing page's animations. Nothing runs for people who ask for less motion. Pinning is CSS `sticky`
 * (landing.module.css, under data-motion="on"), so React's elements are never moved around.
 */
export function startGarden(root: HTMLElement): () => void {
  gsap.registerPlugin(ScrollTrigger);
  // Phones resize as the address bar hides; measuring again then would make the page jump.
  ScrollTrigger.config({ ignoreMobileResize: true });
  // Every picture as it stands with no motion: grown, sunny, the goal reached.
  const weather = { ...FAIR };
  const art = { hero: { sun: 1, week: 1, big: 1, drift: 0 }, weeds: { vine: 0 }, goal: { goal: 1 }, end: { grow: 1 } };
  const mm = gsap.matchMedia(root);
  mm.add("(prefers-reduced-motion: no-preference)", () => {
    root.dataset.motion = "on";
    const q = gsap.utils.selector(root);
    hero(q, art.hero);
    days(q, weather);
    lists(q);
    weeds(q, art.weeds);
    goal(q, art.goal);
    gsap.fromTo(art.end, { grow: 0 }, { grow: 1, duration: 1.1, ease: "back.out(2)", scrollTrigger: { trigger: q("[data-end]"), start: "top 45%", once: true } });
    ScrollTrigger.refresh();
    return () => delete root.dataset.motion;
  });
  const on = (sel: string, scene: Parameters<typeof mount>[1]) => mount(root.querySelector<HTMLCanvasElement>(sel)!, scene);
  const stop = [
    on("[data-hero-scene]", heroScene(art.hero)),
    on("[data-garden]", pixelGarden(weather)),
    on("[data-weed-scene]", weedScene(art.weeds)),
    on("[data-goal-vine] canvas", goalScene(art.goal)),
    on("[data-end-scene]", endScene(art.end)),
  ];
  // The font changes how tall things are.
  let alive = true;
  void document.fonts.ready.then(() => alive && ScrollTrigger.refresh());
  return () => {
    alive = false;
    stop.forEach((off) => off());
    mm.revert();
  };
}

type Q = gsap.utils.SelectorFunc;

function hero(q: Q, art: HeroState) {
  gsap.timeline({ defaults: { ease: "power3.out" } })
    .fromTo(art, { sun: 0, week: 0, big: 0.05 }, { sun: 1, duration: 1.6 }, 0)
    .to(art, { week: 1, duration: 1.7, ease: "none" }, 0.5)
    .to(art, { big: 1, duration: 2, ease: "power2.out" }, 0.4)
    .fromTo(q("[data-line]"), { yPercent: 110, opacity: 1 }, { yPercent: 0, duration: 0.9, stagger: 0.1 }, 0.1)
    .fromTo(q("[data-rise]"), { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.1 }, 0.5)
    .fromTo(q("[data-hero] [data-label]"), { opacity: 0 }, { opacity: 1, duration: 0.5, stagger: 0.07 }, 0.8);

  // Leaving: the layers drift apart as the next section covers them.
  gsap.timeline({ scrollTrigger: { trigger: q("[data-days]"), start: "top bottom", end: "top top", scrub: true } })
    .to(q("[data-hero-text]"), { yPercent: -28, ease: "none" }, 0)
    .to(art, { drift: 1, ease: "none" }, 0);
}

function days(q: Q, weather: Weather) {
  const stage = q("[data-stage]");
  const scenes = q("[data-scene]");
  const names = q("[data-day]");
  gsap.set(scenes.slice(1), { autoAlpha: 0, x: -70 });
  gsap.set(names.slice(1), { autoAlpha: 0, yPercent: 60 });
  gsap.set(q("[data-nudge]"), { x: () => window.innerWidth });
  Object.assign(weather, FAIR, { rise: 0.12 });
  // The plant grows up while the section slides in.
  gsap.to(weather, { rise: 1, ease: "none", scrollTrigger: { trigger: q("[data-days]"), start: "top 70%", end: "top top", scrub: 0.6 } });

  const tl = gsap.timeline({
    defaults: { duration: 1, ease: "power2.inOut" },
    // The last screen of the section is when the excuses slide over it.
    scrollTrigger: { trigger: q("[data-days]"), start: "top top", end: () => `bottom+=${-window.innerHeight} bottom`, scrub: 0.6, invalidateOnRefresh: true },
  });
  // Once it fills the screen the sheet's round corners have nothing to show behind them.
  tl.to(stage, { borderRadius: 0, duration: 0.25 }, 0);
  const next = (i: number, at: number, ink: string) => {
    tl.to(scenes[i - 1], { autoAlpha: 0, x: 70, duration: 0.45, ease: "power2.in" }, at)
      .to(names[i - 1], { autoAlpha: 0, yPercent: -60, duration: 0.45 }, at)
      .set(scenes[i], { color: ink }, at + 0.45)
      .to(scenes[i], { autoAlpha: 1, x: 0, duration: 0.6, ease: "power2.out" }, at + 0.5)
      .to(names[i], { autoAlpha: 1, yPercent: 0, duration: 0.6 }, at + 0.45);
  };
  const change = (to: Partial<Weather>, at: number, duration = 1, ease = "none") => tl.to(weather, { ...to, duration, ease, overwrite: false }, at);
  // Awful: clouds roll in, it pours, the leaves let go one by one and only the tiny pair stays.
  next(1, 0.8, "#f6f6f2");
  change({ clouds: 0, storm: 1, sun: 0 }, 0.5, 0.9, "power1.out");
  change({ rain: 1, wilt: 1 }, 1, 0.6);
  change({ shed: 1 }, 1.15, 1.1);
  change({ grow: 0.2 }, 1.7, 0.7, "power1.inOut");
  change({ wilt: 0 }, 2.2, 0.3);
  // Lost: the storm passes into a clear night. Nothing above the soil, but the roots are alive.
  next(2, 3, "#f6f6f2");
  change({ rain: 0 }, 2.9, 0.4);
  change({ clouds: -1, night: 1, storm: 0 }, 3, 1, "power1.in");
  change({ grow: 0 }, 3, 0.7, "power1.in");
  change({ glow: 1 }, 3.6, 0.6);
  // The morning after: the sun comes up behind a small new plant.
  next(3, 5, "#141414");
  change({ night: 0, dawn: 1 }, 4.9, 1, "power1.out");
  change({ glow: 0 }, 5.3, 0.5);
  change({ grow: 0.24 }, 5.3, 0.7, "back.out(1.6)");
  change({ bird: 1 }, 5.7, 0.6, "power1.out");
  tl.to(q("[data-nudge]"), { x: 0, ease: "power3.out", duration: 0.8 }, 5.4)
    .to({}, { duration: 0.7 }, 6.3);
}

function lists(q: Q) {
  const seen = (trigger: Element, start = "top 82%") => ({ trigger, start, once: true });
  for (const el of q("[data-rise-in]")) gsap.from(el, { y: 44, autoAlpha: 0, duration: 0.8, ease: "power3.out", scrollTrigger: seen(el, "top 90%") });
  for (const row of q("[data-excuse]")) {
    // The excuse comes from the left, gets marked in lime, and the answer meets it from the right.
    gsap.timeline({ scrollTrigger: seen(row) })
      .from(row.querySelector("dt"), { x: -90, autoAlpha: 0, duration: 0.7, ease: "power3.out" })
      .from(row.querySelector("[data-mark]"), { backgroundSize: "0% 42%", duration: 0.6, ease: "power2.inOut" }, 0.45)
      .from(row.querySelector("[data-answer]"), { x: 90, autoAlpha: 0, duration: 0.7, ease: "power3.out" }, 0.6);
  }
  for (const row of q("[data-tool]")) {
    gsap.timeline({ scrollTrigger: seen(row, "top 92%") })
      .from(row.children[0], { x: -60, autoAlpha: 0, duration: 0.7, ease: "power3.out", clearProps: "transform" })
      .from(row.children[1], { x: 60, autoAlpha: 0, duration: 0.7, ease: "power3.out" }, 0.08);
  }
  gsap.from(q("[data-pots]"), { x: 120, autoAlpha: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: q("[data-pots]"), start: "top 85%", once: true } });
}

function weeds(q: Q, art: VineState) {
  const hours = q("[data-hours]")[0];
  const left = { minutes: 14 * 60 };
  const show = () => {
    const m = Math.round(left.minutes);
    hours.textContent = m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`;
  };
  show();
  gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: q("[data-weeds]"), start: "top 35%", end: "bottom bottom", scrub: 0.5 },
  })
    .fromTo(q("[data-feed]"), { yPercent: 0 }, { yPercent: -62, duration: 3 }, 0)
    .to(left, { minutes: 0, duration: 3, onUpdate: show }, 0)
    .fromTo(art, { vine: 0 }, { vine: 1, duration: 3 }, 0)
    // Out of hours: the lock slides over the app and the weeds let go.
    .fromTo(q("[data-lock]"), { yPercent: 101 }, { yPercent: 0, duration: 0.8, ease: "power2.inOut" }, 3)
    .to(art, { vine: 0, duration: 0.7 }, 3.2)
    .from(q("[data-borrow]"), { x: -80, autoAlpha: 0, duration: 0.6, ease: "power2.out" }, 3.7)
    .to({}, { duration: 0.6 });
}

function goal(q: Q, art: GoalState) {
  const vine = q("[data-goal-vine]")[0];
  const tl = gsap.timeline({
    defaults: { ease: "none" },
    scrollTrigger: { trigger: vine, start: "top 78%", end: "bottom 45%", scrub: 0.5, invalidateOnRefresh: true },
  });
  tl.fromTo(art, { goal: 0 }, { goal: 1, duration: 3 }, 0)
    // On a phone the vine is wider than the screen, so it's followed along.
    .to(vine, { x: () => Math.min(0, window.innerWidth - vine.getBoundingClientRect().width), duration: 2.4 }, 0.5);
  const card = q("[data-from-right]")[0];
  gsap.from(card, { x: 220, rotation: 4, autoAlpha: 0, duration: 0.9, ease: "power3.out", scrollTrigger: { trigger: card.parentElement!, start: "top 80%", once: true } });
}
