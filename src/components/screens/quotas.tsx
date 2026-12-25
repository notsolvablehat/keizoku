"use client";
import { Lock, Plus, Smartphone } from "@/components/pixel/icons";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useAppState, useMutate } from "@/data/client";
import { COUNTS_APPS, useQuotaLock, useUsageAccess } from "@/data/device";
import { daysInMonth, firstOfNextMonth, monthKey } from "@/lib/dates";
import { BORROW_RATE, BORROW_STEP, formatMinutes, pendingRaise, perDay, poolForMonth, usedInMonth, usedOn } from "@/lib/quota";
import { Alert } from "../arc/alert/alert";
import { Button } from "../arc/button/button";
import { Card } from "../arc/card/card";
import { Badge } from "../arc/badge/badge";
import { BottomSheet } from "../arc/bottom-sheet/bottom-sheet";
import { useToast } from "../toast";
import { Progress } from "../arc/progress/progress";
import { AppGlyph } from "../app-glyph";
import { LoadState } from "../app-shell";
import { PixelScene } from "../pixel/scene";
import { weedsScene } from "../pixel/scenes";

export function QuotasScreen() {
  const { data, error, refetch } = useAppState();
  const router = useRouter();
  const { access, open } = useUsageAccess();
  const lock = useQuotaLock();
  const params = useSearchParams();
  const { run, undo, pending } = useMutate();
  const toast = useToast();
  const [explain, setExplain] = useState(false);
  const [dismissedBorrow, setDismissedBorrow] = useState(false);
  if (!data) return <LoadState error={error} retry={() => refetch()} />;
  const month = monthKey(data.today);
  const borrowing = data.quotas.find((q) => q.id === params.get("borrow"));
  const daysLeft = daysInMonth(month) - Number(data.today.slice(8, 10)) + 1;

  return (
    <main className="pt-safe pb-dock flex flex-col gap-3.5 px-5">
      <div>
        <p className="text-[13px] font-medium text-(--text-secondary)">{daysLeft} {daysLeft === 1 ? "day" : "days"} left this month</p>
        <h1 className="mt-0.5 text-[32px] font-bold tracking-tight">Quotas</h1>
      </div>
      <p className="text-sm leading-normal text-(--text-secondary)">
        One pool per app for the whole month. Use it however you like; Keizoku counts it on your phone.
      </p>

      {COUNTS_APPS && access === "off" && data.quotas.length > 0 && (
        <Alert tone="warning" title="Let Keizoku count">
          <span className="block">Android asks you to allow &ldquo;Usage access&rdquo; once. Keizoku only saves how long the apps you gave a quota were open. That&rsquo;s kept with your habits: on this phone, or in your account if you&rsquo;re signed in.</span>
          <Button variant="accent" size="sm" onClick={open} className="mt-2.5">Turn on usage access</Button>
        </Alert>
      )}
      {COUNTS_APPS && access === "granted" && lock.enabled === false && data.quotas.some((q) => q.package) && (
        <Alert tone="warning" title="Switch on the lock">
          <span className="block">Counting works. To close an app once its pool is empty, Keizoku needs its lock switched on in Android settings.</span>
          <Button variant="accent" size="sm" onClick={() => setExplain(true)} className="mt-2.5">
            <Lock size={14} aria-hidden="true" />Set up the lock
          </Button>
        </Alert>
      )}
      {!COUNTS_APPS && (
        <Alert tone="info" title="Counted on your phone">
          The Android app counts how long each app is open. Its numbers show up here.
        </Alert>
      )}

      <div className="contents md:grid md:grid-cols-2 md:items-start md:gap-6 md:py-2">
      {data.quotas.map((q) => {
        const pool = poolForMonth(q, data.borrows, month);
        const used = usedInMonth(data.usage, q.id, month);
        const left = Math.max(0, pool - used);
        const counting = !!q.package;
        const raise = pendingRaise(q, month);
        return (
          <div key={q.id} className="relative">
          <Card
            title={q.app}
            description={
              !counting
                ? `${formatMinutes(pool)} this month`
                : left > 0
                  ? `${formatMinutes(used)} of ${formatMinutes(pool)} used, ${formatMinutes(usedOn(data.usage, q.id, data.today))} today. About ${perDay(left, daysLeft)} min a day left.`
                  : `All ${formatMinutes(pool)} used. Locked until ${firstOfNextMonth(data.today)}.`
            }
            avatar={<AppGlyph app={q.app} size={32} />}
            meta={counting && left > 0 ? `${formatMinutes(left)} left` : `New pool on ${firstOfNextMonth(data.today)}`}
            action={
              <span className="flex items-center gap-2">
                {q.strict && <Badge size="sm" pill>Stays</Badge>}
                <Button variant="secondary" size="sm" onClick={() => router.push(`/quotas/new?app=${encodeURIComponent(q.app)}`)}>Change</Button>
              </span>
            }
          >
            {raise && (
              <p className="mt-2 text-[13px] text-(--text-secondary)">Goes up to {formatMinutes(raise)} on {firstOfNextMonth(data.today)}.</p>
            )}
            {counting ? (
              <Progress value={used} max={Math.max(pool, 1)} className="mt-3" />
            ) : COUNTS_APPS ? (
              <Button variant="secondary" size="sm" onClick={() => router.push(`/quotas/new?app=${encodeURIComponent(q.app)}&link=1`)} className="mt-3">
                <Smartphone size={15} aria-hidden="true" />Pick the app on this phone to count it
              </Button>
            ) : (
              <p className="mt-2 text-[13px] text-(--text-muted)">Not counted yet: pick it in the Android app.</p>
            )}
          </Card>
          {/* Weeds close in as the hours go; at the end they meet. */}
          {counting && used > 0 && <div className="pointer-events-none absolute -inset-2"><PixelScene make={weedsScene} to={{ spent: used / Math.max(pool, 1) }} ms={0} /></div>}
          </div>
        );
      })}
      </div>

      <Button variant="secondary" size="lg" className="md:self-start" onClick={() => router.push("/quotas/new")}>
        <Plus size={18} aria-hidden="true" />Add an app
      </Button>

      {/* Google asks for this explanation before sending anyone to turn on an Accessibility service. */}
      <BottomSheet open={explain} onOpenChange={setExplain} title="How the lock works" detents={[0.7]}>
        <div className="flex flex-col gap-3 pb-2 text-sm leading-relaxed text-(--text-secondary)">
          <p>Keizoku uses Android&rsquo;s Accessibility service only to notice when an app with a quota opens, so it can show the lock screen once that app&rsquo;s pool is empty.</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5">
            <li>It only hears about the apps you gave a quota. Nothing else.</li>
            <li>It can&rsquo;t see or read what&rsquo;s on your screen.</li>
            <li>What it notices isn&rsquo;t saved or sent anywhere.</li>
          </ul>
          <p>On the next screen, tap <span className="text-(--foreground)">Keizoku quota lock</span> (it may be under &ldquo;Installed apps&rdquo;) and switch it on.</p>
          <Button variant="accent" size="lg" onClick={() => { setExplain(false); lock.open(); }}>Open Android settings</Button>
          <Button variant="ghost" onClick={() => setExplain(false)}>Not now</Button>
        </div>
      </BottomSheet>

      {borrowing && (
        <BottomSheet open={!dismissedBorrow} onOpenChange={(o) => !o && setDismissedBorrow(true)} title={`Borrow ${BORROW_STEP} minutes of ${borrowing.app}?`} detents={[0.45]}>
          <div className="flex flex-col gap-3 pb-2">
            <p className="text-sm leading-relaxed text-(--text-secondary)">
              You get {BORROW_STEP} minutes now. Next month&rsquo;s pool loses {BORROW_STEP * BORROW_RATE}. Worth it?
            </p>
            <Button
              variant="accent"
              size="lg"
              loading={pending}
              onClick={async () => {
                const res = await run("borrowQuota", { id: borrowing.id, today: data.today });
                setDismissedBorrow(true);
                if (!res.ok) return toast.fail(res.error);
                const token = res.undo;
                toast.say(`${BORROW_STEP} more minutes of ${borrowing.app}`, token ? { label: "Undo", run: () => void undo(token) } : undefined);
              }}
            >
              Borrow {BORROW_STEP} min
            </Button>
            <Button variant="ghost" onClick={() => setDismissedBorrow(true)}>Keep it closed</Button>
          </div>
        </BottomSheet>
      )}
    </main>
  );
}
