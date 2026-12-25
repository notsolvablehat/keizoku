# Keizoku on Google Play: listing and forms

Everything to paste into Play Console.

## Common text assets

**App name** (30 max)

```
Keizoku: Tiny Habit Tracker
```

**Short description** (80 max)

```
A habit tracker for bad days. Every habit has a tiny version, and it counts.
```

**Full description** (4000 max)

```
Keizoku is a habit tracker for people who fall off.

Every habit has two sizes: the full version and a tiny one. Read for 30 minutes, or read 2 pages. Work out for 45 minutes, or do 10 push-ups. On a good day you do the full one. On an awful day you do the tiny one. Both count, and the chain carries on.

The name comes from a Japanese saying: 継続は力なり, persistence is power.

BUILT FOR BAD DAYS
• Pick a tiny version when you add a habit, so it's ready when you need it.
• Ill, travelling, or just done with today? Tap "Life happened" and the whole day only asks for tiny versions.
• Missed a day? You get a nudge the next day, half an hour early. One miss is normal. The only rule is not twice.

GROW TOWARDS A DATE
• Set a goal with an end date: a 10k in three months, a course in two weeks.
• Link your habits to it and watch each week fill.
• At the end, Keizoku asks one question: did you get there?

A MONTH OF HOURS FOR THE APPS THAT EAT YOUR EVENINGS
• Give Instagram, YouTube or any other app a pool of hours for the month. Use it fast or slow.
• When it runs out, the app is locked until the 1st.
• Need 15 more minutes? Borrow them. It costs 30 next month.

YOUR HABITS, YOUR PHONE
• Use it with no account at all. Everything stays on your phone and works offline.
• Or sign in to have the same habits on the website too. Move between the two whenever you like.
• No ads. No trackers. Your data is never sold.
• Lock Keizoku with your fingerprint, face or screen lock.
• Save a backup to a file, or export your history as a spreadsheet.

ALSO INSIDE
• A garden on Today with one plant for each habit
• A focus timer you can start from a habit
• Reminders at each habit's own time, skipped once it's done
• A home-screen widget with today's count and your streak
• Your whole week, and a map of every day you kept
• Light and dark themes

About permissions: the app lock is optional. If you turn it on, Keizoku uses Android's Accessibility service only to notice when an app you gave a quota is opened, so it can lock it. It can't see what's on your screen, and that information never leaves your phone. To count time, it uses Android's Usage access, which you switch on yourself.
```

**Category:** Productivity
**Tags:** pick the closest Play offers to Habit tracker, Productivity, Digital wellbeing
**Website:** https://keizoku.mohammedyaseenagha.in
**Privacy policy:** https://keizoku.mohammedyaseenagha.in/privacy
**Contact email:** the one on your privacy page

## Visual assets

| Play Console section | Files | Size |
|---|---|---|
| Common visual assets: app icon | `store/icon-512.png` | 512 × 512 |
| Common visual assets: feature graphic | `store/feature-graphic-1024x500.png` | 1024 × 500 |
| Phone assets | `store/phone/phone-1.png` to `phone-6.png` | 1080 × 1920 |
| Tablet assets (use for both 7-inch and 10-inch) | `store/tablet/tablet-1.png` to `tablet-6.png` | 1242 × 2208 |
| Desktop assets | `store/desktop/desktop-1.png` to `desktop-6.png` | 1920 × 1080 |

Upload them in number order. They show a made-up demo account. The video is optional; leave it empty.

## App content forms

- **Ads:** No.
- **App access:** "All functionality is available without special access". Reviewers can tap "Just on this phone".
- **Content rating:** Utility, productivity, communication or other. Answer No to everything about violence, sex, language, drugs, gambling and talking to other users.
- **Target audience:** 18 and over. Not for children.
- **News, government, financial features:** No.
- **Health:** No health features. Keizoku doesn't measure or record health data.
- **Advertising ID:** No.
- **Account deletion link:** https://keizoku.mohammedyaseenagha.in/delete-account (also in the app, under Settings)

## Accessibility service declaration

Not an accessibility tool. Purpose: app functionality. Text to paste:

```
Keizoku lets a person set a monthly time limit for apps they choose, such as Instagram. When that time is used up, Keizoku shows a lock screen over the app until the next month. The Accessibility service is used only to know that one of those chosen apps has come to the front, so the lock can appear straight away. It listens only for window changes, only for the apps the person picked, and cannot read screen content (canRetrieveWindowContent is false). Nothing it learns is stored or sent anywhere. The feature is optional, off by default, and explained in the app before the person turns it on.
```

**Video to record** (about 40 seconds, on your phone; upload to YouTube as unlisted):

1. Open Keizoku, go to Quotas and tap the button that turns the lock on.
2. Pause on the screen explaining what the service does, long enough to read it.
3. Agree, and switch Keizoku on in Android's Accessibility settings.
4. Open an app whose quota is used up. The lock screen appears.

## Data safety form

Collected only with an account. Phone mode sends nothing, except a message someone chooses to send from the contact form.

| Play's data type | Collected | Shared | Optional? | Why |
|---|---|---|---|---|
| Personal info: Name | Yes | No | Optional | Account management |
| Personal info: Email address | Yes | No | Optional | Account management |
| Messages: Other in-app messages (the contact form) | Yes | No | Optional | Developer communications |
| App activity: Other user-generated content (habits, goals, ticks) | Yes | No | Optional | App functionality |
| App activity: Installed apps (only names of apps given a quota) | Yes | No | Optional | App functionality |
| App activity: Other actions (minutes a day for those apps) | Yes | No | Optional | App functionality |
| Device or other IDs (IP address and device type of a sign-in) | Yes | No | Optional | Security, account management |

- **Encrypted in transit:** Yes.
- **People can ask for deletion:** Yes, in the app and at the link above.
- Vercel and Neon store the data and Resend sends password-reset emails. Google calls these service providers, which isn't "sharing".

## Closed test: message for testers

```
Hi! I built Keizoku, a habit tracker for bad days: every habit has a tiny version, and it counts.

Before it goes on the Play Store, Google needs 12 people to test it for 14 days in a row. Could you help?

1. Open this link on your Android phone and tap "Become a tester": <OPT-IN LINK>
2. Install Keizoku from the Play Store link on that page.
3. Keep it installed for 14 days. Ticking a habit or two a day would be amazing.

Tell me anything that's confusing or broken. Thank you!
```

## Making the images again

With the dev server running and demo data in place (`npm run db:seed`), run `store/tools/capture.cjs`, then `capture-welcome.cjs` (needs `npm run mobile:dev`), then `compose.cjs`. How to run each is in its first lines.
