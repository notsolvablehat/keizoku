import { ArrowLeftRight, Cloud, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { BottomSheet } from "@/components/arc/bottom-sheet/bottom-sheet";
import { Button } from "@/components/arc/button/button";
import { SproutMark } from "@/components/icons";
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

const card = "rounded-[20px] border border-(--border) bg-(--surface)";

function TodayArt() {
  return (
    <div className={`${card} flex w-[260px] flex-col items-center gap-3 p-6`}>
      <div className="relative grid size-28 place-items-center">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r="42" fill="none" stroke="#2b3411" strokeWidth="9" />
          <circle cx="50" cy="50" r="42" fill="none" stroke="#c6f432" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${0.66 * 264} 264`} />
        </svg>
        <span className="text-[32px] font-bold tabular-nums">2<span className="text-(--text-muted)">/3</span></span>
      </div>
      <div className="text-[13px] text-(--text-secondary)">done today, 12-day streak</div>
    </div>
  );
}

function MinimumArt() {
  return (
    <div className={`${card} w-full max-w-[300px] p-5`}>
      <div className="text-[15px] font-semibold">Read</div>
      <div className="mt-3 grid gap-2">
        <div className="flex items-center justify-between rounded-xl bg-(--accent) px-3.5 py-2.5 text-[14px] font-semibold text-(--accent-foreground)">
          30 minutes of a book <span className="text-[12px] font-medium opacity-70">good day</span>
        </div>
        <div className="flex items-center justify-between rounded-xl border border-(--border) px-3.5 py-2.5 text-[14px]">
          2 pages <span className="text-[12px] text-(--text-muted)">bad day</span>
        </div>
      </div>
      <div className="mt-3 text-[12px] text-(--text-muted)">Both keep your streak alive.</div>
    </div>
  );
}

function ChoiceArt() {
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <div className="flex w-full gap-3">
        <div className="flex flex-1 flex-col gap-2.5 rounded-[20px] border border-(--accent) bg-(--surface) px-3.5 py-[18px]">
          <Smartphone size={26} strokeWidth={1.75} className="text-(--accent)" aria-hidden="true" />
          <div className="text-sm font-medium">On this phone</div>
          <div className="text-xs leading-[1.45] text-(--text-muted)">No account. Works offline.</div>
        </div>
        <div className={`${card} flex flex-1 flex-col gap-2.5 px-3.5 py-[18px]`}>
          <Cloud size={26} strokeWidth={1.75} className="text-(--text-secondary)" aria-hidden="true" />
          <div className="text-sm font-medium">In your account</div>
          <div className="text-xs leading-[1.45] text-(--text-muted)">Same habits on the website.</div>
        </div>
      </div>
      <div className="flex items-center gap-2 text-[13px] text-(--text-muted)">
        <ArrowLeftRight size={15} aria-hidden="true" /> Move between them any time
      </div>
    </div>
  );
}

const SLIDES = [
  { art: <TodayArt />, title: "A few small habits, every day", body: "Pick a handful of things you want to keep doing. Tick them off, watch the streak grow." },
  { art: <MinimumArt />, title: "Bad day? Do the small version.", body: "Every habit has a tiny minimum. Doing just that still counts, so one rough day never breaks the chain." },
  { art: <ChoiceArt />, title: "Your habits, kept your way", body: "Keep everything private on this phone, or sync it with a Keizoku account." },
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
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setSlide(Math.round(el.scrollLeft / el.clientWidth));
        }}
        className="-mx-6 flex min-h-0 flex-1 snap-x snap-mandatory overflow-x-auto [scrollbar-width:none]"
      >
        {SLIDES.map((s, i) => (
          <section key={i} aria-hidden={i !== slide} className="flex w-full flex-none snap-center flex-col items-center justify-center gap-8 px-6">
            {s.art}
          </section>
        ))}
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
