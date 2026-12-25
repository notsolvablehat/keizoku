# Keizoku — agent guide

`README.md` has the overview. This is what an agent needs to work safely.

## Working with the owner

- **Package installs:** the owner OK'd installing uiarc / shadcn components directly (`npx shadcn@latest add @uiarc/<name>`). For other packages, add them to `setup.sh` (one script the user runs) and wait for them to confirm.
- **Checks:** don't run typecheck / lint / tests / builds after every change; run `npm run typecheck && npm run lint && npm test` (and `npm run mobile:typecheck` for app changes) when asked to commit.
- **Commits:** only when asked. `.env.local` must never be committed.
- **Database:** Keizoku has its own database. Never point `DATABASE_URL` at paisa's (its `.env.local` is production).
- Design source of truth: the Claude design canvas https://claude.ai/artifact/DvjU85SkkVk2h7osq2bZyF (App screens, Brand, Motion).

## Next.js 16

This isn't the Next.js in older training data: `proxy.ts` replaces middleware, `params`/`searchParams` are Promises, `headers()` is async. Check `node_modules/next/dist/docs/` before using an API you're unsure of.

## Look: uiarc everywhere

All UI is built from **uiarc** components (shadcn registry `@uiarc`, copied into `src/components/arc`, owned code). Don't hand-roll a control uiarc has; check `https://uiarc.dev/r/registry.json` first and read the copied source for props (they differ from shadcn). Icons are **our own pixel art** (`src/components/pixel/icons.tsx`, 12 × 12, same names and props as Lucide): after adding a uiarc component, point its `lucide-react` import there and draw any missing icon. Keizoku's own pieces with no uiarc match: the hour `WheelPicker` (moved with uiarc's motion springs), `AppGlyph`, `SproutMark`, `PixelArt` (`src/components/pixel/art.tsx`) for the small animations. All pixel pictures, the landing page included, are painted with the brushes in `src/components/pixel/kit.ts`: no image files, no Lottie. The app's garden pictures are in `pixel/scenes.ts` and drawn by `PixelScene` (one moving scene per screen; hold the others `frozen`). The Android icons, the lock screen's pictures and the store icon come from the same drawings: `npm run art:android` after changing the logo or the garden.

Palette: lime on charcoal by default, plus a light theme (`<html data-theme="light">`; `src/lib/theme.ts`, saved per device). On light, `--accent` is a dark moss for text and rings, and the main button uses `--accent-fill` (lime): never put lime text on paper. `globals.css` re-points uiarc's tokens (`--background`, `--surface`, `--surface-muted`, `--foreground`, `--text-secondary`, `--accent` = lime, `--control-on` …) at it; style screens with those (`text-(--text-secondary)`, `bg-(--surface)`). Lime only for the main action (`<Button variant="accent">`, one per screen) and active states. No red: `--danger`/`--warning` are chalk, so errors read as chalk + icon + words. Geist font. Touch targets ≥ 44px. Tailwind utilities lose to uiarc's CSS-module rules: use the `!` suffix to override.

### uiarc local changes (re-apply if a component is re-installed)
- `dialog`, `bottom-sheet`, `card`: `render={<motion.div/>}` → `asChild` + `<motion.div>` child (Radix 1.x has no `render`). `tooltip`: Trigger gets `asChild`.
- `dialog.module.css` `.content`: inset and max-height leave out `env(safe-area-inset-*)` (Android status/gesture bars).
- `button`: extra `accent` variant (lime main action).
- `expanding-button-group` (the dock): `lg` size (44px), and `navigation` (one tap runs on touch, current page gets `aria-current` and a lime icon).
- `bottom-sheet`: a sheet with a single detent hugs its content (`.fit`); the detent is only its maximum.
- `empty-state`: `icon={false}` leaves the icon out (Today's empty screen has its own art).
- `input`: `labelAccessory` (a (?) help tip or "Optional" beside the label).
- `activity-heatmap.module.css`: `--cell` sized by `--weeks` (16 weeks), not always a year; each day is a tiny plant (the `--plant-0…4` rules at the end).
- `toast` was replaced by `toast-stack` (it has an action button, used for Undo). `.keizoku-toasts` in `globals.css` lifts it above the dock.

## Shared screens

Widths (`app-shell.tsx`): phones get one column and the floating dock; from `md` the page is up to 64rem wide and cards sit side by side; from `lg` the dock is a sidebar. Wrappers that only exist for wide screens are `contents md:grid …`, so phones keep their plain column.

Every screen in `src/components/screens/` runs on the website (Next.js) and in the app (Vite + react-router). So screens:
- import `next/link` and `next/navigation` only for `Link`, `useRouter` (push/replace/back/refresh), `usePathname`, `useSearchParams` — the app shims exactly these;
- read data only through `@/data/client` and write through `useMutate().run(name, input)`;
- never import `server-only` modules.

Toasts: `const toast = useToast(); toast.say(text, { label: "Undo", run })` / `toast.fail(error)` (`components/toast.tsx`). Links that look like buttons are uiarc `Button`s calling `router.push`.

A new write: add its zod schema to `mutations` in `src/lib/validate.ts` and its handler in `src/core/mutations.ts`, which must record its undo with `undo(step…)` (`src/core/undo.ts`). A new table: add it to `src/core/transfer.ts` (backups, copying between phone and account). A new page: add the route in `src/app/(app)/…`, in `mobile/src/App.tsx`, and in `src/proxy.ts`'s matcher.

## Data: one core, two databases (like paisa)

- `src/core/` (state read, every write with its undo, backups) takes any Drizzle `Db`: node-postgres on the server, PGlite on the phone (`mobile/src/db/local.ts`, runs `drizzle/*.sql` itself). Never import `@/db` or `server-only` there.
- The app swaps `@/data/source` (phone DB or API), `@/data/app-extras` (account menu) and `@/data/feel` (haptics) in `mobile/vite.config.mts` and `mobile/tsconfig.json`.
- Server writes: `/api/m/<action>` (cookie writes must be same-origin, `sameOriginWrite`; the app uses a bearer token). Undo tokens are HMAC-signed with `BETTER_AUTH_SECRET`, user-bound, 5 s (`src/server/undo.ts`). `/api/m/export|import|delete-account` are bearer-only.
- Composite FKs `(habit_id, user_id)` / `(quota_id, user_id)` stop cross-user rows in the database itself. Keep that for new tables. Drizzle puts a new UNIQUE after the FKs that need it: check the order in generated SQL.
- Sign-in rate limits are stored in the database (`rate_limit`), so they hold on serverless.

## Words

Plain and friendly. Never "anchor" in anything a person reads (say habit); "easy day" for a Life-happened day; "tiny version" or "minimum" for the small one.
No " · " separators in text people read: write it out ("20 minutes of a book, or 2 pages", "5 habits and 4 app limits").

## Rules added later

- Quotas: lowering counts at once; raising waits for the 1st (`raisedMinutes`/`raisedFrom`, read through `minutesIn()`), so it can't unlock an app. A quota for an app whose quota was removed before is `strict`: it can't be removed or raised.
- Check-ins have three kinds: `full`, `min`, `missed`. Only the first two count as done (`checkOf`); `statusOf` returns all three.
- What the phone counts goes to the account when signed in. If you change what quotas read or save, update `/privacy` and the texts on the Quotas screen in the same change.
- Goals (`src/lib/goals.ts`): a goal's last day counts, and the question comes the next morning (`isWaiting`). Goals are closed (`outcome`), never deleted; habits keep their `goalId`, so read it through `openGoals`/`groupByGoal`. No "% complete" anywhere, on purpose.
- Every request has a time limit (`src/lib/timed-fetch.ts`). Vercel runs in `sin1` (`vercel.json`), next to the Neon database.

## Security rules

- Every API route: session first, then `allow(kind, user.id)` (src/server/limit.ts), then `readJson` with a byte limit (src/server/body.ts). Log with `logError`, never the raw error: database errors carry what people typed.
- The owner inbox goes by account id (`OWNER_USER_IDS`), never email: sign-up doesn't prove an email.
- The content security policies live in next.config.ts (website) and mobile/vite.config.mts (app). A new outside host must be added there.
- Live updates stay off (`SIGNED_UPDATES` in mobile/src/updates.tsx) until bundles are signed.
- Redirect to `/sign-in?ended=1` when a session is found dead, or src/proxy.ts sends the person in circles.
