"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Bell, CalendarDays, CircleCheck, HardDrive, Lock, LayoutGrid, PlayFilled, Timer } from "../pixel/icons";
import { PixelAppIcon, PixelName, PixelSprout } from "../pixel/logo";
import { SiteFooter } from "../site-footer";
import { startGarden } from "./motion";
import { MovingPlant } from "./moving-plant";
import { WEEK } from "./pixel-scenes";
import { Reel } from "./reel";
import css from "./landing.module.css";

/**
 * The public landing page: one garden, scrolled through. Everything reads and works without its animations;
 * motion.ts adds them (GSAP) and leaves the page still for people who ask for less motion.
 */
export function Landing() {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => startGarden(root.current!), []);
  return (
    <div ref={root} className={css.page}>
      <main>
        <Hero />
        <Days />
        <Excuses />
        <Weeds />
        <GoalVine />
        <MovingPlant />
        <Shed />
        <PlantOne />
      </main>
      <SiteFooter className={css.footer} />
    </div>
  );
}

function Hero() {
  return (
    <section className={css.hero} data-hero>
      <canvas className={css.scene2d} data-hero-scene role="img" aria-label="A pixel-art week of reading: tall plants on good days, tiny ones on bad days, bare soil for a missed day, and one huge plant at the end" />
      <div className={css.week} aria-hidden="true">
        {WEEK.map((d) => <span key={d.day} data-label style={{ left: `${d.at * 100}%` }}><b>{d.day}</b>{d.did}</span>)}
      </div>
      <div className={css.heroFront} data-hero-text>
        <header className={`${css.wrap} ${css.header}`}>
          <span className={css.brand}><PixelSprout size={32} inks={{ soil: "#141414", stem: "#141414", small: "#F6F6F2", big: "#4F6B00" }} /><PixelName /></span>
          <nav aria-label="Account">
            <Link href="/sign-in" className={css.textLink}>Sign in</Link>
            <Link href="/sign-up" className={css.button}>Start free</Link>
          </nav>
        </header>
        <div className={css.wrap}>
          <h1>
            <span className={css.line}><span data-line>Bad days</span></span>
            <span className={css.line}><span data-line>grow too.</span></span>
          </h1>
          <p data-rise>Keizoku is a habit tracker with a tiny version of every habit. Two pages. One stretch. Small, but the chain stays alive.</p>
          <Link data-rise href="/sign-up" className={`${css.button} ${css.big}`}>Start free</Link>
        </div>
      </div>
    </section>
  );
}

const DAYS = [
  { day: "Monday", title: "On a good day, read for 30 minutes.", body: "That’s the full version. Lovely when it happens." },
  { day: "Thursday", title: "On an awful one, read two pages.", body: "That’s the tiny version. You pick it when you add the habit, and it counts. The chain carries on." },
  { day: "Friday", title: "Some days, nothing grows.", body: "One bare patch. The garden will survive it." },
  { day: "Saturday", title: "Just never two in a row.", body: "The day after a miss, the Android app nudges you half an hour early. Two pages is plenty." },
];

/** One habit through four kinds of day. Pinned while you scroll: the weather, the plant and the words change together. */
function Days() {
  return (
    <section className={css.days} data-days aria-label="How a habit survives a bad week">
      <div className={css.stage} data-stage>
        <canvas className={css.garden} data-garden role="img" aria-label="A pixel-art garden: one plant stands tall in the sun, loses its leaves in the rain, rests as roots under the soil at night, and comes back small at dawn" />
        <div className={css.nudge} data-nudge>
          <PixelAppIcon size={44} />
          <span><b>Don’t miss twice</b><span>You skipped Read yesterday. 2 pages, and it’s like it never happened.</span></span>
        </div>
        <div className={`${css.wrap} ${css.scenes}`}>
          {DAYS.map((d) => (
            <div key={d.day} className={css.scene} data-scene>
              <h2>{d.title}</h2>
              <p>{d.body}</p>
            </div>
          ))}
        </div>
        <div className={css.dayNames} aria-hidden="true">{DAYS.map((d) => <span key={d.day} data-day>{d.day}</span>)}</div>
      </div>
    </section>
  );
}

const EXCUSES = [
  ["I was too tired.", "Two pages, then. You picked the tiny version on a sensible day, for exactly this one."],
  ["I was ill all day.", "Tap Life happened. The whole day asks only for tiny versions, for every habit."],
  ["I’m doing ten habits this time.", "You can. Keizoku will raise an eyebrow at six, because five tends to stick."],
  ["I had no signal.", "Keep your habits on the phone and nothing needs the internet. It works on a plane."],
  ["Reels ate my evening.", "Yes. Let’s talk about Reels."],
];

function Excuses() {
  return (
    <section className={css.excuses}>
      <div className={css.wrap}>
        <h2 data-rise-in>You have an excuse. It has an answer.</h2>
        <dl>
          {EXCUSES.map(([q, a]) => (
            <div key={q} data-excuse>
              <dt><span data-mark>“{q}”</span></dt>
              <dd data-answer>{a}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/** Monthly app hours: Reels scrolls, the weeds climb, the hours run out, and the lock comes down over the app. */
function Weeds() {
  return (
    <section className={css.weeds} data-weeds>
      <div className={css.weedsStage}>
        <div className={`${css.wrap} ${css.weedsGrid}`}>
          <div className={css.weedsText}>
            <h2>Pull the weeds, too.</h2>
            <p>Give an app a pool of hours for the month and spend it however you like. When it runs dry, the Android app locks it until the 1st.</p>
            <p className={css.borrow} data-borrow><b>+15 minutes today</b><span>is 30 less next month. Borrowing is allowed. It just isn’t free.</span></p>
          </div>
          <div className={css.phoneBox}>
            <div className={css.phone} data-phone>
              <div className={css.screen}>
                <div className={css.feed} data-feed aria-hidden="true">
                  {[0, 1, 2, 3, 0].map((kind, i) => (
                    <div key={i} className={css.post}>
                      <span /><i><Reel kind={kind} /><b><PlayFilled size={48} /></b></i>
                    </div>
                  ))}
                </div>
                <div className={css.hours}><b>Instagram</b><span><b data-hours>0h</b> left this month</span></div>
                <div className={css.lock} data-lock>
                  <Lock size={60} aria-hidden="true" />
                  <b>This month’s pool is used up</b>
                  <span>Boredom is where the good ideas start.</span>
                </div>
              </div>
            </div>
            <canvas className={css.vines} data-weed-scene aria-hidden="true" />
          </div>
        </div>
      </div>
    </section>
  );
}

/** A goal as a vine: one leaf a week, bigger when more days were kept, then the question at the end. */
function GoalVine() {
  return (
    <section className={css.goal} data-goal>
      <div className={css.wrap}>
        <h2 data-rise-in>Grow towards a date.</h2>
        <p data-rise-in>Run a 10k in three months. Finish a course in two weeks. Link your habits to a goal and every week grows a leaf, bigger for the weeks you kept.</p>
      </div>
      <div className={css.vineWindow}>
        <div className={css.vine} data-goal-vine>
          <canvas className={css.scene2d} role="img" aria-label="A vine with twelve leaves, one for each week of a three-month goal, ending in a flower" />
        </div>
      </div>
      <div className={`${css.wrap} ${css.ask}`}>
        <div data-from-right className={css.askCard}>
          <span>Your 3 months are up</span>
          <b>Run a 10k. Did you get there?</b>
          <span className={css.answers}><i>I got there</i><i>Not yet, give it more time</i><i>Let this one go</i></span>
        </div>
      </div>
    </section>
  );
}

const SHED = [
  [Timer, "Focus timer", "25 minutes, phone face down. Start it from any habit."],
  [CircleCheck, "The Today ring", "One piece for each habit. Lights up as you go."],
  [LayoutGrid, "Home-screen widget", "What’s done and your streak, without opening the app."],
  [Bell, "Reminders", "At each habit’s own time. Quiet once it’s done."],
  [CalendarDays, "Your week and your history", "Every day you kept, and the ones you didn’t."],
  [Lock, "App lock", "Your fingerprint, face or screen lock."],
  [HardDrive, "Backups", "The whole garden in one file, or as a spreadsheet."],
] as const;

function Shed() {
  return (
    <section className={css.shed}>
      <div className={css.wrap}>
        <h2 data-rise-in>Also in the shed</h2>
        <ul>
          {SHED.map(([Icon, name, what]) => (
            <li key={name} data-tool><b><Icon size={36} aria-hidden="true" />{name}</b><span>{what}</span></li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function PlantOne() {
  return (
    <section className={css.end} data-end>
      <canvas className={css.scene2d} data-end-scene aria-hidden="true" />
      <div className={css.wrap}>
        <h2 data-rise-in>Plant one today.</h2>
        <p data-rise-in>Free on the web, with no ads. The Android app is coming soon to Google Play.</p>
        <Link href="/sign-up" className={`${css.button} ${css.big}`}>Start free</Link>
      </div>
    </section>
  );
}
