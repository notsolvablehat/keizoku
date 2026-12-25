"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "../arc/button/button";
import { PixelArt } from "@/components/pixel/art";

export type Won = { name: string; length: string; shown: number };

/** "Run a 10k: done." The plant in flower, what it took, and what's next. */
export function GoalWon({ won, onUndo }: { won: Won; /** Takes a mistaken tap back; offered for a few seconds, like the Undo in a toast (which would cover the buttons here). */ onUndo?: () => void }) {
  const router = useRouter();
  const [late, setLate] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLate(true), 8000);
    return () => clearTimeout(t);
  }, []);
  return (
    <main className="pt-safe relative flex min-h-dvh flex-col px-5 md:mx-auto md:max-w-xl pb-[calc(28px+env(safe-area-inset-bottom))]">
      <PixelArt name="confetti" className="pointer-events-none absolute inset-x-0 top-10 mx-auto aspect-square w-full" />
      <div className="relative z-10 flex h-11 justify-end">
        {onUndo && !late && <Button variant="ghost" className="!-mr-2" onClick={onUndo}>Undo</Button>}
      </div>
      <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
        <PixelArt name="bloom" className="size-52" label="Your plant in flower" />
        <div className="flex flex-col gap-2">
          <h1 className="text-[32px] leading-tight font-bold tracking-tight text-balance break-words">{won.name}: done.</h1>
          <p className="text-[15px] text-(--text-secondary)">
            {won.length}, {won.shown} {won.shown === 1 ? "day" : "days"} of showing up.
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <Button variant="accent" size="lg" onClick={() => router.replace("/habits?tab=goals&new=1")}>Set the next goal</Button>
        <Button variant="ghost" size="lg" onClick={() => router.replace("/today")}>Keep the habits, no new goal</Button>
      </div>
    </main>
  );
}
