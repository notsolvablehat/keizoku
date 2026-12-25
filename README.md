# Keizoku (継続)

A habit tracker for people who fall off: five anchors, each with a full version and a tiny minimum, so bad days still count. Plus monthly app quotas (pools of hours per app). Website and Android app from one codebase.

**Stack:** Next.js 16 (App Router) · React 19 · Tailwind v4 · uiarc components (`src/components/arc`) + our own pixel icons (`src/components/pixel`) + Motion · TanStack Query · better-auth (email + password) · Drizzle ORM · PostgreSQL · zod · Vitest · lottie-web · Capacitor 9 (Android)

## Run it

```bash
./setup.sh          # npm install, .env.local, local database "keizoku", migrations
npm run dev         # http://localhost:3000
```

No local Postgres? Make a new Neon database, put its URL in `.env.local` as `DATABASE_URL`, and run `./setup.sh` again. Never point it at paisa's database.

## Demo data

```bash
npm run db:seed     # local database only; re-running replaces the demo accounts
```

Password for all three: `keizoku-demo-2026`

| Account | What it shows |
|---|---|
| `demo@keizoku.test` | Doing well: 5 anchors (daily, Mon/Wed/Fri, weekends, no full version, one started 18 days ago), ~4 months of history, 12-day streak (best 23), floor days, focus sessions, an archived habit, 4 quotas (borrowing last month, a custom app, one pro-rated). Today 1 of 3 done. |
| `rough@keizoku.test` | A rough patch: 6 anchors (past the soft limit), missed yesterday (the warning card), a recent double miss, nothing done today, a quota squeezed by borrowing. |
| `new@keizoku.test` | Brand new: the first-run screens. |

## Android

```bash
./setup-phone-features.sh   # once: the phone plugins (PGlite, reminders, app lock, updates…)
npm run android:sync        # after changes: rebuild the bundle and copy it in
npm run android:open        # open in Android Studio, run on a phone or emulator
```

The app works in two modes, as paisa does: **phone mode** (everything in a Postgres database inside the app, PGlite, no account, offline) or **account mode** (the Keizoku API with a bearer token). Storage & backup moves habits between them.

The app talks to the server at `VITE_SERVER_URL`, fixed when the bundle is built:
- Emulator: default `http://10.0.2.2:3000` (your computer as the emulator sees it).
- A phone over USB: `adb reverse tcp:3000 tcp:3000`, then build with `VITE_SERVER_URL=http://localhost:3000`.
- Release: `VITE_SERVER_URL=https://<your-domain> npm run android:sync`. With an https URL the plain-http permission switches off by itself (capacitor.config.ts).

Phone features: reminders at each habit's time and a "don't miss twice" nudge 30 minutes before it the day after a miss (all planned on the phone), the home-screen widget, app lock, sprout pull-to-refresh, haptics, backups and a CSV export to Documents, live updates (`npm run app:release`) and Google Play's update prompt. Google Play signing: `./make-upload-key.sh` once.

## Deploy (Vercel + Neon)

Keizoku gets its **own database** in your Neon project, next to paisa's; paisa's data is never touched.

1. **Neon:** open your project › Databases › New database, name it `keizoku` (same branch and owner as paisa's). Copy two connection strings for it (pick the `keizoku` database in the connection dialog): the **pooled** one (host contains `-pooler`) for the app, and the **direct** one for migrations.
2. **Tables:** on your Mac, `DATABASE_URL='<direct keizoku url>' npm run db:migrate`. Check the URL ends in `/keizoku?sslmode=require` first.
3. **Vercel:** import the repo (framework Next.js, root `keizoku/` if the repo root is above it) and set:
   - `DATABASE_URL`: the **pooled** keizoku URL
   - `BETTER_AUTH_SECRET`: a new one, `openssl rand -base64 32` (never paisa's or the local one)
   - `BETTER_AUTH_URL` and `NEXT_PUBLIC_SITE_URL`: `https://<your-domain>` (sign-in breaks if this doesn't match the address you open)
   - `RESEND_API_KEY`, `EMAIL_FROM`: for password-reset emails (production refuses to send without them)
   - `OWNER_USER_IDS`, `NEXT_PUBLIC_CONTACT_EMAIL`: who reads /messages, and the address on the privacy page
   - optional: `DISABLE_SIGNUP=true`, `GOOGLE_SITE_VERIFICATION`
4. Vercel › Settings › Functions: set the region to Neon's, so every query isn't a trip across the world.
5. **The app:** give Claude the URL (or run `VITE_SERVER_URL=https://<your-domain> npm run android:sync` and build in Android Studio).
6. Later schema changes: `npm run db:generate`, then step 2 against Neon before (or right after) deploying.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Unit tests: streaks, never-miss-twice, heatmap, quota maths, form checks, dates |
| `npm run typecheck` / `lint` | TypeScript / ESLint |
| `npm run mobile:typecheck` | TypeScript for the Android bundle |
| `npm run db:generate` / `db:migrate` / `db:studio` | Drizzle |
| `npm run db:seed` | Demo accounts with months of data (local database only) |
| `npm run app:release` | Publish a live update of the app's screens (see updates.tsx) |

## How it's put together

```
src/app/                 Next.js pages: landing, sign-in/up, (app)/today, history, habits, quotas, focus
src/app/api/state        GET everything one person's screens need (AppState), for the device's "today"
src/app/api/m/[action]   POST every write (zod-checked, scoped to the signed-in user)
src/core/                state read, every write (+ its undo), backups: shared by the server and the phone (PGlite)
src/server/              session, signed undo tokens, serveMutation()
src/lib/habits.ts        pure rules: what counts on a day, streaks, never miss twice, heatmap
src/lib/quota.ts         pools, pro-rating, borrow-costs-double, formatting
src/lib/validate.ts      input schemas + the form's human-worded checks and easter eggs
src/components/screens/  one component per screen, shared by the website and the app
src/data/                client.ts (React Query), source.ts / app-extras.tsx / feel.ts (swapped in the app)
mobile/                  Vite build of the same screens for Capacitor: phone database, onboarding, settings,
                         reminders, widget bridge, lock, updates (mobile/android: native widget, signing)
public/lottie/           the nine animations (source: ../lottie-files/keizoku, built by build.py)
```

## Rules

- Dates are `YYYY-MM-DD` in the device's own time zone. The device sends its "today"; the server accepts dates within a day or two of its own.
- A day is **kept** when every anchor scheduled that day has at least its minimum. Days with nothing scheduled don't break or add to a streak. Today only breaks nothing until it's over.
- Habits are archived, never deleted, so history stays true. `startedOn` / `archivedOn` bound the days a habit counts.
- Five anchors is a soft limit (a sheet asks first), twelve is the hard one.
- Quotas: the first month is pro-rated; borrowing X minutes costs 2X from next month. Raising a quota starts on the 1st of the next month. Counting and locking happen in the Android app.
