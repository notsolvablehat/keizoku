import { Screen } from "./ui";

/** Settings › Help: short answers to what people actually ask, in plain words. */
const QA: [string, string][] = [
  ["What's the tiny version for?", "Every habit has a full version for good days and a tiny one for bad days. Doing either counts, so a rough day doesn't break your streak."],
  ["What does “Life happened?” do?", "Sick, travelling, a long day? Tap it on Today and the day only asks for each habit's tiny version. Tap again to undo."],
  ["How does the streak work?", "A day counts when every habit asked for that day is done, full or tiny. Days a habit isn't scheduled don't count against you."],
  ["Why “don't miss twice”?", "Missing one day is normal. Missing two in a row is how habits fade. If one slips, Keizoku nudges you the next day, half an hour before its time."],
  ["Why only five habits?", "A few habits stick; many sink. You can add more (up to 12), but Keizoku will raise an eyebrow."],
  ["What are goals?", "Something you're working towards by a date, like running a 10k in three months. Link habits to it and Today groups them together. When the time is up, Keizoku asks if you got there. Goals are optional, and your habits stay whatever you answer."],
  ["Where are my habits kept?", "Either only on this phone, or in your Keizoku account so they're the same on the website. Settings › Storage & backup shows which, and moves them between the two."],
  ["How do reminders work?", "Each habit can have a time. Keizoku plans reminders on this phone, skips ones you've already done, and never sends anything to a server."],
  ["What are app limits?", "A monthly time budget for apps like Instagram. Counting your actual use comes with a later update; for now you can set them up."],
  ["How do I keep it private?", "Turn on App lock in Settings: Keizoku will ask for your fingerprint, face or screen lock when it opens."],
  ["How do I delete everything?", "Phone only: Storage & backup › Erase everything. With an account: Settings › Delete account deletes it and all its habits from our servers."],
];

export function HelpScreen() {
  return (
    <Screen title="Help" subtitle="Short answers to common questions." back={-1}>
      <div className="divide-y divide-(--border)">
        {QA.map(([q, a]) => (
          <details key={q} className="group py-3.5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-medium">
              {q}
              <span aria-hidden="true" className="text-(--text-muted) transition-transform group-open:rotate-45">+</span>
            </summary>
            <p className="mt-2 text-[14px] leading-relaxed text-(--text-secondary)">{a}</p>
          </details>
        ))}
      </div>
    </Screen>
  );
}
