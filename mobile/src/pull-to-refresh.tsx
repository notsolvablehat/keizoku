import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { STATE_KEY, useAppState } from "@/data/client";
import { currentStreak, dayProgress, indexChecks } from "@/lib/habits";
import { tapTick } from "./haptics";

/**
 * Pull down from the top of a page to refresh, like Slack: the whole page follows the finger, and
 * Keizoku's sprout grows out of the soil in the space that opens above it (stem, then the chalk leaf, then
 * the lime one), with a line of text under it. Letting go past the mark leaves the page resting partly
 * down while the data reloads and the sprout sways; then it slides back up. A small tick when it's far enough.
 *
 * Only the page moves: the dock sits outside this wrapper. The transform is removed at rest, because
 * position: fixed (Today's confetti) doesn't work inside a transformed element.
 *
 * With an account it won't fetch again within 5 seconds of the last fetch (the line still shows), to spare
 * the server; phone mode only re-reads the phone's own database, so it always refreshes.
 */

const LINE = 80; // px the page has to move to count as "refresh", and where it rests while reloading
const SPACE = LINE + 20; // the loader's height: pages also leave 20px or more under the status bar (.pt-safe)
const FURTHEST = 220; // the page gets heavier as it nears this, and never reaches it
const SLIDE_MS = 320;
const SHOWN_MS = 1400; // long enough to read the line
const HOLD_MS = 8_000; // on a bad connection the page goes back up and the reload carries on behind it
const MIN_GAP_MS = 5_000;

const GENERAL = [
  "Small steps still count.",
  "Drink some water. That's a habit too.",
  "Minimum days keep the chain alive.",
  "Showing up beats showing off.",
  "Don't miss twice.",
  "Two pages is still reading.",
  "One push-up is still a workout.",
  "Bad day? Do the small version.",
  "継続は力なり: persistence is power.",
  "Habits grow like sprouts: slowly, then all at once.",
  "Future you is watching. Kindly.",
];

type Data = ReturnType<typeof useAppState>["data"];

/** Kind lines from the person's own day, when they apply. */
function personal(data: Data): string[] {
  if (!data) return [];
  const idx = indexChecks(data.checks);
  const p = dayProgress(data.habits, idx, data.today);
  const streak = currentStreak(data.habits, idx, data.today);
  const out: string[] = [];
  if (streak >= 3) out.push(`${streak} days in a row. Keep it rolling.`);
  if (p.total > 0 && p.done === p.total) out.push("All done today. Go enjoy the evening.");
  else if (p.total > 0 && p.done > 0) out.push(`${p.total - p.done} to go today. You've got this.`);
  if (p.total > 0 && p.done === 0 && new Date().getHours() >= 18) out.push("Evening already? One minimum is enough.");
  return out;
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Follows the finger at first, then resists more and more. */
const damped = (dy: number) => FURTHEST * (1 - 1 / ((Math.max(0, dy) * 0.8) / FURTHEST + 1));

/** Whether a touch here belongs to something else: a wheel or drag handle, or a list that is scrolled down itself. */
function takesTouch(target: EventTarget | null, page: HTMLElement) {
  for (let el = target instanceof Element ? target : null; el && el !== page; el = el.parentElement) {
    if (el.scrollTop > 0) return true;
    const { touchAction } = getComputedStyle(el);
    if (touchAction === "none" || (touchAction.includes("pan-x") && !touchAction.includes("pan-y"))) return true;
  }
  return false;
}

export function PullToRefresh({ local, children }: { local: boolean; children: React.ReactNode }) {
  const qc = useQueryClient();
  const { data } = useAppState();
  const [phase, setPhase] = useState<"idle" | "pulling" | "refreshing" | "resting">("idle");
  const [line, setLine] = useState("");
  const pageRef = useRef<HTMLDivElement>(null);
  const loaderRef = useRef<HTMLDivElement>(null);
  const mine = useRef<string[]>([]);

  useEffect(() => {
    mine.current = personal(data);
  }, [data]);

  useEffect(() => {
    const page = pageRef.current;
    const loader = loaderRef.current;
    if (!page || !loader) return;
    let touch: "none" | "maybe" | "pulling" = "none";
    let startX = 0, startY = 0, pulled = 0;
    let busy = false; // sliding back or reloading: a new pull waits for it
    let ticked = false;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    // Styles are written straight to the elements, so React doesn't redraw on every finger move.
    const place = (px: number, slide: boolean) => {
      const t = slide ? `${SLIDE_MS}ms cubic-bezier(.22,1,.36,1)` : "";
      page.style.transition = slide ? `transform ${t}` : "none";
      page.style.transform = `translate3d(0, ${px}px, 0)`;
      loader.style.transition = slide ? `transform ${t}, clip-path ${t}` : "none";
      loader.style.visibility = "visible";
      // The page's top edge uncovers the loader; pulled further, it stays in the middle of the space.
      loader.style.clipPath = `inset(0 0 ${Math.max(0, LINE - px)}px 0)`;
      loader.style.transform = `translateY(${Math.max(0, px - LINE) / 2}px)`;
    };
    const grow = (px: number) => {
      const g = Math.min(1, px / LINE);
      const part = (from: number, to: number) => String(Math.max(0, Math.min(1, (g - from) / (to - from))));
      loader.style.setProperty("--stem", part(0.25, 0.55));
      loader.style.setProperty("--left", part(0.5, 0.8));
      loader.style.setProperty("--right", part(0.7, 1));
    };
    /** Back to an ordinary page, with nothing left on it. */
    const clear = () => {
      page.style.removeProperty("transform");
      page.style.removeProperty("transition");
      loader.style.visibility = "hidden";
    };
    const slideBack = () => {
      busy = true;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      place(0, !still);
      timer = setTimeout(() => {
        clear();
        setPhase("idle");
        busy = false;
      }, still ? 0 : SLIDE_MS + 20);
    };

    const down = (e: TouchEvent) => {
      if (touch === "pulling") {
        // A second finger ends the pull.
        touch = "none";
        return slideBack();
      }
      // Only from the very top, and not while a dialog, sheet or menu is open.
      const ok = !busy && e.touches.length === 1 && window.scrollY <= 0 && !document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]') && !takesTouch(e.target, page);
      touch = ok ? "maybe" : "none";
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };
    const move = (e: TouchEvent) => {
      if (touch === "none") return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (touch === "maybe") {
        const dx = Math.abs(x - startX), dy = y - startY;
        if (Math.max(dx, Math.abs(dy)) < 4) return;
        // Up is a scroll, sideways is something else: leave the rest of this touch alone.
        if (dy < dx * 1.5 || window.scrollY > 0) {
          touch = "none";
          return;
        }
        touch = "pulling";
        startY = y; // from here, so the page doesn't jump
        ticked = false;
        setLine(mine.current.length && Math.random() < 0.5 ? pick(mine.current) : pick(GENERAL));
        setPhase("pulling");
      }
      // The pull is ours: keep the browser from scrolling or stretching the page as well.
      if (e.cancelable) e.preventDefault();
      pulled = damped(y - startY);
      if (pulled >= LINE && !ticked) {
        ticked = true;
        tapTick();
      } else if (pulled < LINE) ticked = false;
      grow(pulled);
      place(pulled, false);
    };
    const cancel = () => {
      if (touch === "pulling") slideBack();
      touch = "none";
    };
    const up = async () => {
      if (touch !== "pulling" || pulled < LINE) return cancel();
      touch = "none";
      busy = true;
      place(LINE, !window.matchMedia("(prefers-reduced-motion: reduce)").matches);
      const newest = Math.max(0, ...qc.getQueryCache().findAll({ queryKey: STATE_KEY }).map((q) => q.state.dataUpdatedAt));
      const fresh = !local && Date.now() - newest < MIN_GAP_MS;
      setPhase(fresh ? "resting" : "refreshing");
      const reload = fresh ? null : qc.invalidateQueries({ queryKey: STATE_KEY }).catch(() => undefined);
      await Promise.all([wait(SHOWN_MS), Promise.race([reload, wait(HOLD_MS)])]);
      if (alive) slideBack();
    };

    page.addEventListener("touchstart", down, { passive: true });
    page.addEventListener("touchmove", move, { passive: false });
    page.addEventListener("touchend", up);
    page.addEventListener("touchcancel", cancel);
    return () => {
      alive = false;
      clearTimeout(timer);
      clear();
      page.removeEventListener("touchstart", down);
      page.removeEventListener("touchmove", move);
      page.removeEventListener("touchend", up);
      page.removeEventListener("touchcancel", cancel);
    };
  }, [qc, local]);

  const held = phase === "refreshing" || phase === "resting";
  return (
    <>
      <span role="status" className="sr-only">
        {held && line}
        {phase === "refreshing" && " Refreshing"}
      </span>
      {/* Absolute, not fixed: it scrolls away with the page if someone scrolls while it reloads. */}
      <div
        ref={loaderRef}
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-x-0 top-[env(safe-area-inset-top,0px)] flex flex-col items-center justify-center gap-1.5"
        style={{ height: SPACE }}
      >
        <span className="grid size-12 flex-none place-items-center rounded-full border border-(--border) bg-(--surface)">
          <svg viewBox="0 0 100 100" className={`size-9 ${phase === "refreshing" ? "animate-[sway_1s_ease-in-out_infinite]" : ""}`} style={{ transformOrigin: "50% 78%" }}>
            <path d="M28 78q22-12 44 0z" fill="var(--border-strong)" />
            <path d="M50 73V48" stroke="var(--foreground)" strokeWidth="6" strokeLinecap="round" pathLength={1} style={{ strokeDasharray: "var(--stem, 0) 1", opacity: "min(1, var(--stem, 0) * 20)" }} />
            <path d="M50 56c-14 0-22-10-22-22 12 0 22 8 22 22z" fill="var(--foreground)" style={{ transform: "scale(var(--left, 0))", transformOrigin: "50px 56px" }} />
            <path d="M50 50c0-16 10-26 24-26 0 14-10 26-24 26z" fill="var(--accent)" style={{ transform: "scale(var(--right, 0))", transformOrigin: "50px 50px" }} />
          </svg>
        </span>
        <span className="max-w-[92vw] text-center text-[13px] leading-[18px] text-(--text-secondary)">{line}</span>
      </div>
      <div ref={pageRef} className="min-h-dvh">
        {children}
      </div>
    </>
  );
}
