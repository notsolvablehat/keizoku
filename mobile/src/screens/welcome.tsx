import { Cloud, Smartphone } from "@/components/pixel/icons";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { BottomSheet } from "@/components/arc/bottom-sheet/bottom-sheet";
import { Button } from "@/components/arc/button/button";
import { SproutMark } from "@/components/icons";
import { PixelScene } from "@/components/pixel/scene";
import { gardenScene, TINY, type Garden } from "@/components/pixel/scenes";
import { LOCAL_USER_ID } from "@/core/db";
import { hasOwnData } from "@/core/transfer";
import { APP_HOME } from "@/lib/site";
import { localDb } from "../db/local";
import { update } from "../state";
import { useResetData } from "./reset";
import { FooterLink, NativeScreen, OptionCard } from "./ui";

/**
 * First launch: three intro slides you swipe through, then "Get started" asks how to use Keizoku
 * (only on this phone, or with an account). People with an account go to log in instead.
 */

/** One garden behind all three slides: a good week, a rainy day that still gets its sprout, and everything grown by evening. */
const plot = gardenScene({ n: 5, soil: 22, reach: 0.4 });
const garden = (sky: { night?: number; dawn?: number; rain?: number; joy?: number }, g: number[]): Garden => ({
  night: 0, dawn: 0, rain: 0, joy: 0, ...sky, g0: g[0], g1: g[1], g2: g[2], g3: g[3], g4: g[4],
});
const SLIDES = [
  { sky: garden({}, [0.85, TINY, 1, 0, TINY]), title: "A few small habits, every day", body: "Each habit is a plant. Do it and it grows. Skip it and the soil stays bare until tomorrow." },
  { sky: garden({ rain: 1 }, [0, 0, TINY, 0, 0]), title: "Bad day? Do the small version.", body: "Can\u2019t face 30 minutes of a book? Two pages count too, so one rough day never breaks the chain." },
  { sky: garden({ dawn: 1, joy: 1 }, [1, 0.9, 1, 0.8, 1]), title: "Your garden, kept your way", body: "Keep it private on this phone, or sync it with an account. You can move between them any time." },
];

export function WelcomeScreen() {
  // Most people pick "just on this phone": set its database up while they read the slides.
  useEffect(() => void localDb().catch(() => undefined), []);
  const navigate = useNavigate();
  const reset = useResetData();
  const track = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [choice, setChoice] = useState<"phone" | "account">("phone");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const goTo = (i: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  const onContinue = async () => {
    if (choice === "account") {
      setSheet(false);
      await update({ pending: null });
      return void navigate("/sign-up");
    }
    setBusy(true);
    setError(null);
    try {
      // Creates the phone's database before the first screen needs it. Coming back to phone mode with
      // habits already here skips the first-habit step.
      const has = await hasOwnData(await localDb(), LOCAL_USER_ID);
      await update({ mode: "local", pending: null, token: null, user: null });
      reset();
      void navigate(has ? APP_HOME : "/first-habit", { replace: true });
    } catch (err) {
      console.error(err);
      setError("Couldn't set up storage on this phone. Close the app and try again.");
      setBusy(false);
    }
  };

  const current = SLIDES[slide];
  const last = slide === SLIDES.length - 1;
  return (
    <NativeScreen
      left={<SproutMark size={28} />}
      top={
        !last && (
          <Button variant="ghost" size="sm" onClick={() => goTo(SLIDES.length - 1)}>
            Skip
          </Button>
        )
      }
      footer={
        <>
          <Button variant="accent" size="lg" className="w-full" onClick={() => (last ? setSheet(true) : goTo(slide + 1))}>
            {last ? "Get started" : "Next"}
          </Button>
          <FooterLink onClick={() => void navigate("/sign-in")}>
            Have an account? <span className="font-medium text-(--accent)">Log in</span>
          </FooterLink>
        </>
      }
    >
      <div className="relative -mx-6 flex min-h-0 flex-1 overflow-hidden">
        <PixelScene make={plot} to={SLIDES[slide].sky} from={garden({}, [0, 0, 0, 0, 0])} ms={1200} />
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setSlide(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="relative flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {SLIDES.map((s, i) => <section key={i} aria-hidden="true" className="w-full flex-none snap-center" />)}
      </div>
      </div>
      <div className="flex-none pt-4 pb-2 text-center" aria-live="polite">
        <h1 className="text-[26px] leading-tight font-bold tracking-tight text-balance">{current.title}</h1>
        <p className="mx-auto mt-2.5 max-w-[320px] text-[15px] leading-normal text-(--text-secondary)">{current.body}</p>
        <div className="mt-5 flex justify-center gap-1.5" aria-label={`Slide ${slide + 1} of ${SLIDES.length}`}>
          {SLIDES.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Slide ${i + 1}`}
              onClick={() => goTo(i)}
              className={`h-1.5 rounded-full transition-all ${i === slide ? "w-5 bg-(--accent)" : "w-1.5 bg-(--border-strong)"}`}
            />
          ))}
        </div>
      </div>
      <BottomSheet open={sheet} onOpenChange={setSheet} title="How do you want to use Keizoku?" detents={[0.6]}>
        <div role="radiogroup" className="mt-2 mb-4 grid gap-2.5">
          <OptionCard selected={choice === "phone"} onSelect={() => setChoice("phone")} icon={Smartphone} title="Just on this phone">
            No account. Everything stays here and works offline. You can move it to an account later.
          </OptionCard>
          <OptionCard selected={choice === "account"} onSelect={() => setChoice("account")} icon={Cloud} title="With an account">
            Your habits are backed up and the same on the website.
          </OptionCard>
        </div>
        {error && <Alert tone="danger" title={error} className="mb-3" />}
        <Button variant="accent" size="lg" className="w-full" loading={busy} onClick={() => void onContinue()}>
          Continue
        </Button>
      </BottomSheet>
    </NativeScreen>
  );
}
