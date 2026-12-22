"use client";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAppState, useMutate } from "@/data/client";
import { daysInMonth, firstOfNextMonth, monthKey } from "@/lib/dates";
import { formatMinutes, nextMonthPool, perDay, poolForMonth } from "@/lib/quota";
import { Alert } from "../arc/alert/alert";
import { Button } from "../arc/button/button";
import { Card } from "../arc/card/card";
import { ConfirmMorph } from "../arc/confirm-morph/confirm-morph";
import { AppGlyph } from "../app-glyph";
import { LoadState } from "../app-shell";
import { useToast } from "../toast";

export function QuotasScreen() {
  const { data, error, refetch } = useAppState();
  const { run, undo } = useMutate();
  const toast = useToast();
  const router = useRouter();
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
        One pool per app for the whole month. Use it however you like. When it&apos;s gone, the app stays locked until the 1st.
      </p>

      <Alert tone="info" title="Counting starts with the Android update">
        Set your pools now. Counting and locking switch on with the next version of the app.
      </Alert>

      {data.quotas.map((q) => {
        const pool = poolForMonth(q, data.borrows, month);
        return (
          <Card
            key={q.id}
            title={q.app}
            description={`${formatMinutes(pool)} this month, about ${perDay(pool, daysLeft)} min a day`}
            avatar={<AppGlyph app={q.app} size={32} />}
            meta={`${formatMinutes(nextMonthPool(q, data.borrows, month))} from ${firstOfNextMonth(data.today)}`}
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
          />
        );
      })}

      <Button variant="secondary" size="lg" onClick={() => router.push("/quotas/new")}>
        <Plus size={18} aria-hidden="true" />Add an app
      </Button>
    </main>
  );
}
