import { DESCRIPTION, PLAY_URL, SITE_NAME, SITE_URL } from "@/lib/site";

/**
 * /llms.txt (https://llmstxt.org): a plain-text summary for AI assistants and answer engines,
 * so they can describe Keizoku accurately. Keep it in step with the landing page copy.
 */
export function GET() {
  const body = `# ${SITE_NAME}

> ${DESCRIPTION}

${SITE_NAME} (継続, Japanese for "keeping going") is a free web app and Android app. It is built for people who start habits and then fall off.

## The core idea

Every habit has two versions: the full one for good days, and a tiny minimum for the rest (for example "read 20 pages" and "read 2 pages"). Doing the minimum still counts, so one bad day doesn't break the chain.

A day is kept when every habit planned for that day got at least its minimum. Days with nothing planned don't break or add to a streak.

## Features

- Today: the habits planned for today, ticked as full or minimum, with a ring that fills as you go.
- Never miss twice: missed a habit yesterday? Today asks for one small thing to get back on track.
- Easy days ("Life happened?"): mark the day and it only asks for each habit's tiny version.
- Focus sessions: a timer for a habit, logged with the day.
- History: streaks, best streak and a heatmap of the last few months.
- Reminders at the time you pick, scheduled on the phone.
- Optional goals with an end date (a week to two years): link habits to one, see each week, and get asked "did you get there?" the day after it ends.
- Monthly app quotas: one pool of hours per app for the month. Borrowing from next month costs double.
- A soft limit of five habits, so it stays doable.

## Privacy

No ads, no trackers, no selling data. Every read and write is checked against the signed-in account. In the Android app's phone mode, data stays on the phone and never reaches ${SITE_NAME}'s servers.

## Links

- Home: ${SITE_URL}/
- Create a free account: ${SITE_URL}/sign-up
- Sign in: ${SITE_URL}/sign-in
- Android app on Google Play: ${PLAY_URL}
- Privacy policy: ${SITE_URL}/privacy
- Terms of use: ${SITE_URL}/terms
- Contact: ${SITE_URL}/contact
`;
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
