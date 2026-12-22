"use client";
import { Plus, Smartphone } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAppState, useMutate } from "@/data/client";
import { COUNTS_APPS, useUsageAccess } from "@/data/device";
import { daysInMonth, firstOfNextMonth, monthKey } from "@/lib/dates";
import { formatMinutes, perDay, poolForMonth, usedInMonth, usedOn } from "@/lib/quota";
import { Alert } from "../arc/alert/alert";
import { Button } from "../arc/button/button";
import { Card } from "../arc/card/card";
import { ConfirmMorph } from "../arc/confirm-morph/confirm-morph";
import { Progress } from "../arc/progress/progress";
import { AppGlyph } from "../app-glyph";
import { LoadState } from "../app-shell";
import { useToast } from "../toast";

export function QuotasScreen() {
  const { data, error, refetch } = useAppState();
  const { run, undo } = useMutate();
  const toast = useToast();
  const router = useRouter();
  const { access, open } = useUsageAccess();
  if (!data) return <LoadState error={error} retry={() => refetch()} />;
  const month = monthKey(data.today);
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
          <span className="block">Android asks you to allow &ldquo;Usage access&rdquo; once. Keizoku only reads how long each app was open, and it stays on this phone.</span>
          <Button variant="accent" size="sm" onClick={open} className="mt-2.5">Turn on usage access</Button>
        </Alert>
      )}
      {!COUNTS_APPS && (
        <Alert tone="info" title="Counted on your phone">
          The Android app counts how long each app is open. Its numbers show up here.
        </Alert>
      )}

      {data.quotas.map((q) => {
        const pool = poolForMonth(q, data.borrows, month);
        const used = usedInMonth(data.usage, q.id, month);
        const left = Math.max(0, pool - used);
        const counting = !!q.package;
        return (
          <Card
            key={q.id}
            title={q.app}
            description={counting ? `${formatMinutes(used)} of ${formatMinutes(pool)} used, ${formatMinutes(usedOn(data.usage, q.id, data.today))} today. About ${perDay(left, daysLeft)} min a day left.` : `${formatMinutes(pool)} this month`}
            avatar={<AppGlyph app={q.app} size={32} />}
            meta={counting ? `${formatMinutes(left)} left` : `New pool on ${firstOfNextMonth(data.today)}`}
            action={
              <span className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => router.push(`/quotas/new?app=${encodeURIComponent(q.app)}`)}>Change</Button>
                <ConfirmMorph
                  label="Remove"
                  prompt={`Remove ${q.app}'s quota?`}
                  confirmLabel="Remove"
                  cancelLabel="Keep"
                  doneLabel="Removed"
                  tone="danger"
                  onConfirm={async () => {
                    const res = await run("deleteQuota", { id: q.id });
                    if (!res.ok) throw new Error(res.error);
                    const token = res.undo;
                    toast.say(`${q.app} has no limit now`, token ? { label: "Undo", run: () => void undo(token) } : undefined);
                  }}
                />
              </span>
            }
          >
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
        );
      })}

      <Button variant="secondary" size="lg" onClick={() => router.push("/quotas/new")}>
        <Plus size={18} aria-hidden="true" />Add an app
      </Button>
    </main>
  );
}
