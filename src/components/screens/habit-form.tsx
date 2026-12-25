"use client";
import { X } from "@/components/pixel/icons";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { ADDED_TOASTS, pick } from "@/lib/copy";
import { activeHabits, DAY_NAMES, EVERY_DAY, HARD_LIMIT } from "@/lib/habits";
import { openGoals } from "@/lib/goals";
import type { AppState, Habit } from "@/lib/types";
import { habitIssues, habitJoke, overLimitMessage, type FieldErrors } from "@/lib/validate";
import { BottomSheet } from "../arc/bottom-sheet/bottom-sheet";
import { Button } from "../arc/button/button";
import { ChipGroup } from "../arc/chip-group/chip-group";
import { ConfirmMorph } from "../arc/confirm-morph/confirm-morph";
import { EmptyState } from "../arc/empty-state/empty-state";
import { Input } from "../arc/input/input";
import SegmentedControl from "../arc/segmented-control/segmented-control";
import { Switch } from "../arc/switch/switch";
import { TimePicker } from "../arc/time-picker/time-picker";
import { LoadState } from "../app-shell";
import { GoalLinkRow, GoalPickerSheet } from "../goals/goal-sheets";
import { HelpTip } from "../help-tip";
import { useToast } from "../toast";

export function HabitFormScreen({ habitId, goalId }: { habitId?: string | null; /** A new habit started from a goal's page. */ goalId?: string | null }) {
  const { data, error, refetch } = useAppState();
  const router = useRouter();
  if (!data) return <LoadState error={error} retry={() => refetch()} />;
  const habit = habitId ? data.habits.find((h) => h.id === habitId && !h.archivedOn) : undefined;
  if (habitId && !habit) {
    return (
      <main className="pt-safe px-6 pt-32">
        <EmptyState
          title="That habit isn't here any more"
          description="It may have been removed on another device."
          action={<Button variant="secondary" onClick={() => router.push("/habits")}>Back to habits</Button>}
        />
      </main>
    );
  }
  const others = activeHabits(data.habits).filter((h) => h.id !== habit?.id);
  return <HabitForm key={habit?.id ?? "new"} habit={habit} others={others} data={data} startGoal={goalId ?? null} />;
}

const ORDINAL = ["", "1st", "2nd", "3rd", "4th", "5th"];
const DAY_OPTIONS = DAY_NAMES.map((n, i) => ({ value: String(i), label: n.slice(0, 3) }));
const maskToValues = (mask: number) => DAY_OPTIONS.filter((_, i) => (mask >> i) & 1).map((o) => o.value);
const valuesToMask = (values: string[]) => values.reduce((m, v) => m | (1 << Number(v)), 0);

function HabitForm({ habit, others, data, startGoal }: { habit?: Habit; others: Habit[]; data: AppState; startGoal: string | null }) {
  const today = data.today;
  const router = useRouter();
  const toast = useToast();
  const { run, undo, pending } = useMutate();
  const [name, setName] = useState(habit?.name ?? "");
  const [full, setFull] = useState(habit?.full ?? "");
  const [min, setMin] = useState(habit?.min ?? "");
  const [daily, setDaily] = useState((habit?.days ?? EVERY_DAY) === EVERY_DAY);
  const [days, setDays] = useState(habit && habit.days !== EVERY_DAY ? habit.days : 31);
  const [reminder, setReminder] = useState<string | null>(habit?.reminder ?? null);
  const [focus, setFocus] = useState(habit?.focus ?? false);
  // undefined until they choose: a habit of a finished goal stays as it is unless a new one is picked.
  const [goalChoice, setGoalChoice] = useState<string | null | undefined>(habit ? undefined : startGoal ?? undefined);
  const [goalSheet, setGoalSheet] = useState(false);
  const [shown, setShown] = useState(false);
  const [serverErrors, setServerErrors] = useState<FieldErrors>({});
  const [limitSheet, setLimitSheet] = useState(false);

  const goal = openGoals(data.goals).find((g) => g.id === (goalChoice === undefined ? habit?.goalId : goalChoice));
  const mask = daily ? EVERY_DAY : days;
  const issues = { ...habitIssues({ name, full, min, days: mask }, others.map((h) => h.name)), ...serverErrors };
  const err = (k: keyof FieldErrors) => (shown ? issues[k] : undefined);
  const joke = habitJoke(name);
  // Wake up and Bedtime are extra: the limit counts only habits the person added.
  const n = others.filter((h) => !h.fixed).length + 1;
  const limit = habit ? null : overLimitMessage(n);
  // Started from a goal: go back to it.
  const back = habit ? "/habits" : startGoal ? `/goals?id=${startGoal}` : "/today";

  const save = async (overLimit = false) => {
    setShown(true);
    setServerErrors({});
    if (Object.keys(habitIssues({ name, full, min, days: mask }, others.map((h) => h.name))).length) return;
    if (limit && !overLimit) return setLimitSheet(true);
    const res = await run("saveHabit", {
      id: habit?.id, name, full: full.trim() || null, min, days: mask, reminder, focus, goalId: goalChoice, today, overLimit,
    });
    if (!res.ok) {
      if (res.fields) setServerErrors(res.fields);
      if (res.code === "over-limit") return setLimitSheet(true);
      return toast.fail(res.error);
    }
    toast.say(habit ? `${name.trim()} saved` : pick(ADDED_TOASTS, Math.random()).replace("{name}", name.trim()));
    router.push(back);
  };

  const remove = async () => {
    if (!habit) return;
    // Leave straight away: the list already shows it gone. If the save fails, it comes back with the reason.
    router.push("/habits");
    const res = await run("archiveHabit", { id: habit.id, today });
    if (!res.ok) return toast.fail(res.error);
    const token = res.undo;
    toast.say(`${habit.name} removed. Its history stays.`, token ? { label: "Undo", run: () => void undo(token) } : undefined);
  };

  return (
    <main className="pt-safe flex min-h-dvh flex-col md:min-h-0 pb-[calc(28px+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between px-3 pb-1">
        <Button variant="ghost" aria-label="Close" onClick={() => router.push(back)} className="!size-11 !p-0">
          <X size={22} aria-hidden="true" />
        </Button>
        <h1 className="text-[17px] font-bold">{habit ? "Edit habit" : "New habit"}</h1>
        {habit ? <span className="w-11" /> : (
          <span className="flex items-center text-xs whitespace-nowrap text-(--text-secondary)">
            {n} of 5
            <HelpTip title={n <= 5 ? `This is your ${ORDINAL[n]} habit out of 5` : `This is habit number ${n}`} label={`What does ${n} of 5 mean?`} dismiss="Got it">
              Fewer habits are easier to keep, so Keizoku suggests stopping at five. It&rsquo;s a nudge, not a wall: {n <= 5 ? "you can still add a sixth" : "you can still add this one"}. Wake up and Bedtime don&rsquo;t count.
            </HelpTip>
          </span>
        )}
      </div>

      <form className="flex flex-1 flex-col gap-5 px-5 pt-3 md:grid md:grid-cols-2 md:items-start md:gap-x-12 md:pt-6" onSubmit={(e) => { e.preventDefault(); void save(); }} noValidate>
        <div className="contents md:flex md:flex-col md:gap-5">
        <Input
          label="Habit"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Read, Stretch, Call home"
          maxLength={40}
          error={err("name")}
          disabled={!!habit?.fixed}
          description={habit?.fixed ? "Everyone has this one. Change its time and versions to fit your day." : joke ?? undefined}
        />

        <GoalLinkRow goal={goal} data={data} onOpen={() => setGoalSheet(true)} />

        <Input
          label="Full version"
          labelAccessory={<>
            <HelpTip title="Full version">Your good-day target, like &ldquo;30 minutes of a book&rdquo;. Hit it and the habit counts as fully done. Leave it empty and the habit only has a minimum.</HelpTip>
            <span className="ml-auto text-xs text-(--text-muted)">Optional</span>
          </>}
          value={full}
          onChange={(e) => setFull(e.target.value)}
          placeholder="30 minutes of a book"
          maxLength={80}
          error={err("full")}
          description="What a good day looks like."
        />

        <Input
          label="Minimum"
          labelAccessory={<HelpTip title="Minimum">The tiny version you can do on your worst day, like &ldquo;2 pages&rdquo;. Doing it keeps your streak alive. On an easy day (&ldquo;Life happened?&rdquo;), only the tiny versions are asked.</HelpTip>}
          value={min}
          onChange={(e) => setMin(e.target.value)}
          placeholder="2 pages"
          maxLength={80}
          error={err("min")}
          description="Small enough for your worst day."
        />
        </div>
        <div className="contents md:flex md:flex-col md:gap-5">

        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-0.5 text-sm font-medium">
            Repeat
            <HelpTip title="Repeat">Every day is the default. Pick days for things like the gym. Days you didn&apos;t pick never count as missed, so your streak is safe.</HelpTip>
          </span>
          <SegmentedControl
            label="Repeat"
            fullWidth
            value={daily ? "daily" : "days"}
            onValueChange={(v) => setDaily(v === "daily")}
            options={[{ value: "daily", label: "Every day" }, { value: "days", label: "Chosen days" }]}
          />
          {!daily && (
            <ChipGroup label="Days" options={DAY_OPTIONS} value={maskToValues(days)} onValueChange={(v) => setDays(valuesToMask(v))} />
          )}
          {err("days") && <span role="alert" className="text-[13px] font-semibold">{err("days")}</span>}
        </div>

        <div className="flex flex-col gap-3 rounded-(--radius-panel) border border-(--border) bg-(--surface) p-4">
          <Switch label="Reminder" checked={reminder !== null} onCheckedChange={(on) => setReminder(on ? "21:30" : null)} />
          {reminder !== null && (
            <TimePicker label="Remind me at" value={reminder} onChange={setReminder} minuteStep={5} description={daily ? "Every day" : "On your chosen days"} />
          )}
          <div className="h-px bg-(--border)" />
          <div className="flex items-start justify-between gap-3">
            <span className="flex flex-col gap-0.5">
              <span className="flex items-center gap-0.5 text-sm font-medium">
                Focus timer
                <HelpTip title="Focus timer">Adds a &ldquo;Start a 25-min focus&rdquo; button to this habit on Today. Each session counts toward the full version, and one usually covers the minimum.</HelpTip>
              </span>
              <span className="text-xs leading-snug text-(--text-secondary)">25-min sessions that count toward this habit</span>
            </span>
            <Switch aria-label="Focus timer" checked={focus} onCheckedChange={setFocus} />
          </div>
        </div>
        <p className="text-xs text-(--text-muted)">Reminders ring in the Android app.</p>

        <div className="mt-auto flex flex-col gap-2 pt-3">
          <Button type="submit" variant="accent" size="lg" loading={pending}>{habit ? "Save changes" : "Save habit"}</Button>
          {habit && !habit.fixed && (
            <ConfirmMorph
              label="Remove habit"
              prompt="Remove it? History stays."
              confirmLabel="Remove"
              cancelLabel="Keep"
              pendingLabel="Removing"
              doneLabel="Removed"
              tone="danger"
              onConfirm={remove}
              className="self-center"
            />
          )}
        </div>
        </div>
      </form>

      <GoalPickerSheet open={goalSheet} onOpenChange={setGoalSheet} data={data} value={goal?.id ?? null} onPick={setGoalChoice} />

      <BottomSheet open={limitSheet} onOpenChange={setLimitSheet} title={limit?.title ?? "Too many habits"} detents={[0.5]}>
        <div className="flex flex-col gap-3.5 px-1 pb-2">
          <div className="flex gap-1.5" aria-hidden="true">
            {Array.from({ length: Math.min(n, HARD_LIMIT + 1) }, (_, i) => (
              <span key={i} className={`size-3.5 rounded-full ${i < 5 ? "bg-(--foreground)" : "bg-(--accent)"}`} />
            ))}
          </div>
          <p className="text-[15px] leading-normal text-(--text-secondary)">
            {limit?.body} {n <= HARD_LIMIT && <>You can add {name.trim()} anyway, or swap one out.</>}
          </p>
          {n <= HARD_LIMIT ? (
            <>
              <Button variant="accent" size="lg" onClick={() => setLimitSheet(false)}>Keep it to {others.length}</Button>
              <div className="flex gap-2">
                <Button variant="secondary" size="lg" className="flex-1" onClick={() => { setLimitSheet(false); void save(true); }}>Add it anyway</Button>
                <Button variant="secondary" size="lg" className="flex-1" onClick={() => router.push("/habits")}>Swap one out</Button>
              </div>
            </>
          ) : (
            <Button variant="accent" size="lg" onClick={() => router.push("/habits")}>Swap one out</Button>
          )}
        </div>
      </BottomSheet>
    </main>
  );
}
