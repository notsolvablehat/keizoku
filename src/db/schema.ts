import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  foreignKey,
  index,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ───────────────────────────── Auth (better-auth) ───────────────────────────── */

export const user = pgTable("user", {
  id: text().primaryKey(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: boolean().notNull().default(false),
  image: text(),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text().primaryKey(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    token: text().notNull().unique(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    ipAddress: text(),
    userAgent: text(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text().primaryKey(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: timestamp({ withTimezone: true }),
    refreshTokenExpiresAt: timestamp({ withTimezone: true }),
    scope: text(),
    password: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

export const verification = pgTable(
  "verification",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    value: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

/** Sign-in attempts per IP and route (better-auth, storage "database"). In memory it would reset on every
 * serverless instance (Vercel), letting someone guess passwords faster; in the database it holds everywhere. */
export const rateLimit = pgTable("rate_limit", {
  id: text().primaryKey(),
  key: text().notNull().unique(),
  count: integer().notNull(),
  lastRequest: bigint({ mode: "number" }).notNull(),
});

/* ───────────────────────────────── App data ───────────────────────────────── */

const userId = () =>
  text()
    .notNull()
    .references(() => user.id, { onDelete: "cascade" });

/**
 * Something the person works towards until a date. Habits point at it (habit.goalId), optionally. `outcome` is
 * empty while it's open, then "reached" or "dropped" with the day it was answered. Goals are closed, not deleted.
 */
export const goal = pgTable(
  "goal",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    name: text().notNull(),
    startedOn: date({ mode: "string" }).notNull(),
    /** The last day; it still counts. The question comes the day after. */
    endsOn: date({ mode: "string" }).notNull(),
    outcome: text(),
    closedOn: date({ mode: "string" }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("goal_user_idx").on(t.userId),
    // Lets habits point at (goal, owner), so no habit can join someone else's goal.
    unique("goal_id_user_uq").on(t.id, t.userId),
    check("goal_name_len", sql`char_length(${t.name}) between 1 and 60`),
    check("goal_dates", sql`${t.endsOn} >= ${t.startedOn}`),
    check("goal_outcome", sql`${t.outcome} is null or ${t.outcome} in ('reached', 'dropped')`),
    check("goal_closed", sql`(${t.outcome} is null) = (${t.closedOn} is null)`),
  ],
);

/**
 * A habit. `days` is a 7-bit mask, bit 0 = Monday … bit 6 = Sunday (127 = every day).
 * `startedOn` / `archivedOn` bound the days it counts for, so history stays true after edits.
 */
export const habit = pgTable(
  "habit",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    name: text().notNull(),
    full: text(),
    min: text().notNull(),
    days: smallint().notNull().default(127),
    reminder: text(), // "HH:MM", local time
    focus: boolean().notNull().default(false),
    position: integer().notNull().default(0),
    startedOn: date({ mode: "string" }).notNull(),
    archivedOn: date({ mode: "string" }),
    /** "wake" or "sleep": the two habits everyone has, which can be edited but never removed. */
    fixed: text(),
    /** The goal it works towards, if any. */
    goalId: uuid(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("habit_user_idx").on(t.userId),
    index("habit_goal_idx").on(t.goalId),
    foreignKey({ name: "habit_goal_owner_fk", columns: [t.goalId, t.userId], foreignColumns: [goal.id, goal.userId] }),
    // Lets check-ins and focus sessions point at (habit, owner), so no row can join someone else's habit.
    unique("habit_id_user_uq").on(t.id, t.userId),
    uniqueIndex("habit_user_name_active_uq").on(t.userId, sql`lower(${t.name})`).where(sql`${t.archivedOn} is null`),
    check("habit_name_len", sql`char_length(${t.name}) between 1 and 40`),
    check("habit_min_len", sql`char_length(${t.min}) between 1 and 80`),
    check("habit_full_len", sql`${t.full} is null or char_length(${t.full}) between 1 and 80`),
    check("habit_days_mask", sql`${t.days} between 1 and 127`),
    uniqueIndex("habit_user_fixed_uq").on(t.userId, t.fixed).where(sql`${t.fixed} is not null`),
    check("habit_fixed_kind", sql`${t.fixed} is null or ${t.fixed} in ('wake', 'sleep')`),
    check("habit_reminder_fmt", sql`${t.reminder} is null or ${t.reminder} ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'`),
  ],
);

/** full or min: done. missed: the person said they didn't do it (an honest miss, it counts as one). */
export const checkKind = pgEnum("check_kind", ["full", "min", "missed"]);

/** One per habit per day: the full version or the minimum. */
export const checkIn = pgTable(
  "check_in",
  {
    habitId: uuid()
      .notNull()
      .references(() => habit.id, { onDelete: "cascade" }),
    userId: userId(),
    date: date({ mode: "string" }).notNull(),
    kind: checkKind().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.habitId, t.date] }),
    index("check_in_user_date_idx").on(t.userId, t.date),
    foreignKey({ name: "check_in_habit_owner_fk", columns: [t.habitId, t.userId], foreignColumns: [habit.id, habit.userId] }).onDelete("cascade"),
  ],
);

/** "Life happened": that day asks only for minimums. */
export const floorDay = pgTable(
  "floor_day",
  {
    userId: userId(),
    date: date({ mode: "string" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.date] })],
);

export const focusSession = pgTable(
  "focus_session",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    habitId: uuid()
      .notNull()
      .references(() => habit.id, { onDelete: "cascade" }),
    date: date({ mode: "string" }).notNull(),
    minutes: smallint().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("focus_user_date_idx").on(t.userId, t.date),
    foreignKey({ name: "focus_habit_owner_fk", columns: [t.habitId, t.userId], foreignColumns: [habit.id, habit.userId] }).onDelete("cascade"),
    check("focus_minutes_range", sql`${t.minutes} between 1 and 180`),
  ],
);

/** A monthly pool of minutes for one app. Counting and locking arrive with the Android plugin (V2). */
export const quota = pgTable(
  "quota",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    app: text().notNull(),
    /** The Android app it counts (e.g. com.instagram.android), set when it was picked on a phone. */
    package: text(),
    monthlyMinutes: integer().notNull(),
    /** Set when this app's quota was removed before: this one can't be removed or raised, only lowered. */
    strict: boolean().notNull().default(false),
    /** A raise that waits for the month it starts (YYYY-MM), so raising can't unlock an app this month. */
    raisedMinutes: integer(),
    raisedFrom: text(),
    startedOn: date({ mode: "string" }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("quota_user_app_uq").on(t.userId, sql`lower(${t.app})`),
    uniqueIndex("quota_user_package_uq").on(t.userId, t.package).where(sql`${t.package} is not null`),
    check("quota_package_fmt", sql`${t.package} is null or ${t.package} ~ '^[A-Za-z][A-Za-z0-9_]*([.][A-Za-z0-9_]+)+$'`),
    unique("quota_id_user_uq").on(t.id, t.userId),
    check("quota_app_len", sql`char_length(${t.app}) between 1 and 40`),
    check("quota_minutes_range", sql`${t.monthlyMinutes} between 60 and 5940`),
    check("quota_raise_valid", sql`(${t.raisedMinutes} is null) = (${t.raisedFrom} is null) and (${t.raisedMinutes} is null or (${t.raisedMinutes} between 60 and 5940 and ${t.raisedFrom} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'))`),
  ],
);

/** Minutes borrowed in `month` (YYYY-MM); the next month's pool loses twice as much. */
export const quotaBorrow = pgTable(
  "quota_borrow",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    quotaId: uuid()
      .notNull()
      .references(() => quota.id, { onDelete: "cascade" }),
    month: text().notNull(),
    minutes: smallint().notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("borrow_quota_month_idx").on(t.quotaId, t.month),
    foreignKey({ name: "borrow_quota_owner_fk", columns: [t.quotaId, t.userId], foreignColumns: [quota.id, quota.userId] }).onDelete("cascade"),
    check("borrow_minutes_range", sql`${t.minutes} between 1 and 60`),
    check("borrow_month_fmt", sql`${t.month} ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'`),
  ],
);

/** A quota someone removed. Setting one for the same app again makes the new one strict. */
export const quotaRemoval = pgTable(
  "quota_removal",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: userId(),
    app: text().notNull(),
    package: text(),
    monthlyMinutes: integer().notNull(),
    removedOn: date({ mode: "string" }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("quota_removal_user_idx").on(t.userId)],
);

/**
 * Minutes an app was open on a day, counted by the Android app from the phone's own usage records.
 * The phone is the source of truth: it rewrites recent days as it recounts them.
 */
export const quotaUsage = pgTable(
  "quota_usage",
  {
    quotaId: uuid().notNull(),
    userId: userId(),
    date: date({ mode: "string" }).notNull(),
    minutes: smallint().notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ name: "quota_usage_pk", columns: [t.quotaId, t.date] }),
    index("quota_usage_user_date_idx").on(t.userId, t.date),
    foreignKey({ name: "usage_quota_owner_fk", columns: [t.quotaId, t.userId], foreignColumns: [quota.id, quota.userId] }).onDelete("cascade"),
    check("usage_minutes_range", sql`${t.minutes} between 0 and 1440`),
  ],
);

/** Messages from the contact form (website and app). Anyone may write; a signed-in sender is linked to their account. */
export const contactMessage = pgTable(
  "contact_message",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: text().references(() => user.id, { onDelete: "cascade" }),
    name: text().notNull(),
    email: text().notNull(),
    topic: text().notNull(),
    message: text().notNull(),
    /** Where it was sent from: "website" or "app". */
    source: text().notNull(),
    /** Set when the owner has read it in /messages. */
    readAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("contact_message_created_idx").on(t.createdAt),
    index("contact_message_email_created_idx").on(t.email, t.createdAt),
    check("contact_message_name_len", sql`char_length(${t.name}) between 1 and 100`),
    check("contact_message_email_len", sql`char_length(${t.email}) between 3 and 254`),
    check("contact_message_topic", sql`${t.topic} in ('Help', 'Feedback', 'Bug', 'Privacy', 'Other')`),
    check("contact_message_message_len", sql`char_length(${t.message}) between 5 and 4000`),
    check("contact_message_source", sql`${t.source} in ('website', 'app')`),
  ],
);
