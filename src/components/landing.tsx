"use client";
import { CalendarCheck, Hourglass, Sprout } from "lucide-react";
import { useRouter } from "next/navigation";
import { TAGLINE } from "@/lib/site";
import { Button } from "./arc/button/button";
import { Card } from "./arc/card/card";
import { Lottie } from "./lottie";
import { SiteFooter } from "./site-footer";

/** A plain first landing page. The real one gets redesigned later. */
export function Landing() {
  const router = useRouter();
  const points = [
    { icon: Sprout, title: "A minimum for every habit", body: "Bad days still count. Two pages beats zero pages, and it keeps the chain." },
    { icon: CalendarCheck, title: "Never miss twice", body: "Missed yesterday? Today asks for one small thing to get back on track." },
    { icon: Hourglass, title: "Monthly app quotas", body: "One pool of hours per app for the month. Borrowing from next month costs double." },
  ];
  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6 py-8">
      <header className="flex items-center justify-between">
        <span className="text-lg font-bold tracking-tight">Keizoku</span>
        <nav className="flex items-center gap-2">
          <Button variant="ghost" onClick={() => router.push("/sign-in")}>Sign in</Button>
          <Button variant="accent" onClick={() => router.push("/sign-up")}>Get started</Button>
        </nav>
      </header>
      <section className="flex flex-1 flex-col items-center justify-center gap-6 py-16 text-center">
        <Lottie name="sprout-grow" className="size-40" label="A sprout growing" />
        <p className="flex flex-col gap-1 text-sm font-semibold tracking-[0.2em] text-(--text-secondary)"><span>継続は力なり</span><span className="text-xs text-(--text-muted)">PERSISTENCE IS POWER</span></p>
        <h1 className="max-w-2xl text-5xl leading-[1.05] font-bold tracking-tight max-sm:text-4xl">{TAGLINE}</h1>
        <p className="max-w-xl text-lg leading-relaxed text-(--text-secondary)">
          Keizoku is a habit tracker for people who fall off. A few habits, a tiny minimum for each, and a monthly budget for the apps that eat your evenings.
        </p>
        <Button variant="accent" size="lg" onClick={() => router.push("/sign-up")}>Start your chain</Button>
      </section>
      <section className="grid gap-4 pb-10 sm:grid-cols-3">
        {points.map((p) => (
          <Card
            key={p.title}
            title={p.title}
            description={p.body}
            media={<div className="flex h-24 items-center justify-center text-(--accent)"><p.icon size={36} strokeWidth={1.5} aria-hidden="true" /></div>}
          />
        ))}
      </section>
      <SiteFooter className="-mx-6 -mb-8" />
    </main>
  );
}
