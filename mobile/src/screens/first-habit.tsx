import { useState } from "react";
import { useNavigate } from "react-router";
import { Alert } from "@/components/arc/alert/alert";
import { Button } from "@/components/arc/button/button";
import { ChipGroup } from "@/components/arc/chip-group/chip-group";
import { Input } from "@/components/arc/input/input";
import { mutate } from "@/data/client";
import { fetchState } from "@/data/source";
import { todayISO } from "@/lib/dates";
import { EVERY_DAY } from "@/lib/habits";
import { APP_HOME } from "@/lib/site";
import { useHour } from "@/components/day-garden";
import { PixelScene } from "@/components/pixel/scene";
import { gardenScene, skyAt, TINY } from "@/components/pixel/scenes";
import { FooterLink, NativeScreen, ScreenTitle } from "./ui";

/**
 * The last onboarding step: one first habit, in plain words. A name and the tiny version for bad days;
 * everything else (days, reminder time, the full version) can wait for the habit's own page.
 * Skip goes straight to Today, which has its own "add your first habit" invitation.
 */

const plot = gardenScene({ n: 1, soil: 8, reach: 1.6 });

const IDEAS = [
  { name: "Read", min: "2 pages" },
  { name: "Walk", min: "Around the block" },
  { name: "Stretch", min: "1 stretch" },
  { name: "Water", min: "1 glass first thing" },
  { name: "Journal", min: "One line" },
  { name: "Meditate", min: "3 deep breaths" },
];

export function FirstHabitScreen() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [min, setMin] = useState("");
  const [idea, setIdea] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hour = useHour();

  const save = async () => {
    setError(null);
    if (!name.trim()) return setError("Give it a name first, like Read or Walk.");
    if (!min.trim()) return setError("Add the tiny version too. It's what keeps a bad day from breaking the streak.");
    setBusy(true);
    const res = await mutate("saveHabit", { name: name.trim(), full: null, min: min.trim(), days: EVERY_DAY, reminder: null, focus: false, today: todayISO() });
    if (!res.ok && !res.fields?.min) {
      // The reply can get lost after the habit was saved: if it's there, carry on instead of asking again.
      const state = await fetchState(todayISO()).catch(() => null);
      if (state?.habits.some((h) => !h.archivedOn && h.name.toLowerCase() === name.trim().toLowerCase())) {
        return void navigate(APP_HOME, { replace: true });
      }
    }
    setBusy(false);
    if (!res.ok) return setError(res.fields?.name ?? res.fields?.min ?? res.error);
    void navigate(APP_HOME, { replace: true });
  };

  return (
    <NativeScreen
      top={
        <Button variant="ghost" size="sm" onClick={() => void navigate(APP_HOME, { replace: true })}>
          Skip
        </Button>
      }
      footer={
        <>
          <Button variant="accent" size="lg" className="w-full" loading={busy} onClick={() => void save()}>
            Start with this
          </Button>
          <FooterLink onClick={() => void navigate(APP_HOME, { replace: true })}>I&apos;ll add one later</FooterLink>
        </>
      }
    >
      {/* It comes up as they fill this in: a shoot with the name, a sprout with the tiny version. */}
      <div className="relative -mx-6 h-[104px] flex-none overflow-hidden">
        <PixelScene make={plot} to={{ ...skyAt(hour), rain: 0, joy: 0, g0: name.trim() ? (min.trim() ? TINY : 0.14) : 0 }} />
      </div>
      <div className="h-4 flex-none" />
      <ScreenTitle title="What's one small thing you'd like to do every day?" subtitle="Start with one. You can add more, set days and reminder times later." />
      <div className="flex flex-col gap-5 pb-6">
        <ChipGroup
          label="Ideas"
          multiple={false}
          value={idea}
          onValueChange={(v: string[]) => {
            setIdea(v);
            const pick = IDEAS.find((i) => i.name === v[0]);
            if (pick) {
              setName(pick.name);
              setMin(pick.min);
            }
          }}
          options={IDEAS.map((i) => ({ value: i.name, label: i.name }))}
        />
        <Input label="Habit" placeholder="Read" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        <Input
          label="On a bad day, the tiny version is…"
          description="So small you can do it even when everything goes wrong. It still counts."
          placeholder="2 pages"
          maxLength={80}
          value={min}
          onChange={(e) => setMin(e.target.value)}
        />
        {error && <Alert tone="warning" title={error} />}
      </div>
    </NativeScreen>
  );
}
