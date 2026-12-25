/** Keizoku's voice: short, warm, a little cheeky. Picked at random, steady for one visit. */

export const HEADLINES: string[][] = [
  ["Start with one.", "Blank page. Scribble something.", "Day\u2019s open. So are you."],
  ["One down. Keep going.", "One down. Momentum is a thing.", "First one\u2019s the hardest. Allegedly."],
  ["Two down. Keep going.", "Two down. The couch is nervous.", "Two for two. Look at you."],
  ["Three down. Keep rolling.", "Three down. The streak smells blood.", "Past halfway. Probably."],
  ["One left. Finish it.", "So close your phone can feel it.", "One more and you can be smug."],
];

/** Four or more done, with more than one left. */
const MANY = (n: number) => {
  const word = ["Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"][n - 4] ?? String(n);
  return [`${word} down. Keep rolling.`, `${word} down. Showing off now.`, `${word} down. The rest look nervous.`];
};

export const RARE_HEADLINES = [
  "A wild habit appears. You clicked Done. It\u2019s super effective.",
  "Somewhere, your future self just did a little dance.",
];

export const ALL_DONE = ["All done. Well done.", "Done and dusted.", "Every habit, every one."];

export const FOCUS_QUIPS = {
  running: "Phone face down. Instagram can wait. It has a quota anyway.",
  paused: "Paused. The timer waits. So does the work.",
  done: "25 minutes. Your future self just nodded.",
};

export const ADDED_TOASTS = ["{name} added. Starts today.", "{name} is in. No pressure. Some pressure.", "{name} joins the crew."];

/** A random pick that stays the same for a given seed (one per visit). */
export function pick<T>(list: T[], seed: number, salt = 0): T {
  return list[Math.floor((((seed * 997 + salt * 131) % 1) + 1) % 1 * list.length)];
}

export function headlineFor(done: number, total: number, seed: number, floorDay: boolean): string {
  if (floorDay) return "Easy day. The tiny versions count.";
  if (total > 0 && done === total) return pick(ALL_DONE, seed, 9);
  if (total === 0) return "Nothing asked of today. Rest is a habit too.";
  if (done > 0 && seed > 0.86) return pick(RARE_HEADLINES, seed, done);
  const left = total - done;
  if (left > 1 && done > 3) return pick(MANY(done), seed, done);
  return pick(HEADLINES[left === 1 && done > 0 ? 4 : done], seed, done);
}
