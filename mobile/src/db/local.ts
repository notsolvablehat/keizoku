import { IdbFs, PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import * as schema from "@/db/schema";
import type { Db } from "@/core/db";
import { LOCAL_USER_ID } from "@/core/db";
import { importData } from "@/core/transfer";
import journal from "../../../drizzle/meta/_journal.json";

/**
 * Phone mode's database: Postgres (PGlite) running inside the app, stored in the app's private
 * IndexedDB. It runs the website's own migrations, so the shared core reads and writes work unchanged.
 */

/** The SQL of every migration, bundled into the app at build time. */
const files = import.meta.glob("../../../drizzle/*.sql", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

let opening: Promise<Db> | null = null;

/** Opens the database once, migrates it, and makes sure the phone's single user row exists. */
export function localDb(): Promise<Db> {
  opening ??= open().catch((err) => {
    opening = null;
    throw err;
  });
  return opening;
}

async function open(): Promise<Db> {
  const t0 = performance.now(); console.log("KZT open start", Math.round(t0));
  const client = await PGlite.create({ fs: keepSaving(new IdbFs("keizoku")), relaxedDurability: true });
  console.log("KZT create", Math.round(performance.now() - t0));
  await migrate(client);
  console.log("KZT migrate", Math.round(performance.now() - t0));
  await client.query(`insert into "user" (id, name, email) values ($1, 'You', 'you@this-phone') on conflict (id) do nothing`, [LOCAL_USER_ID]);
  return drizzle(client, { schema, casing: "snake_case" }) as unknown as Db;
}

/**
 * With relaxedDurability, PGlite copies its files to IndexedDB in the background after each query and
 * doesn't catch a failed copy (a file Postgres removed mid-listing: "ErrnoError 44"). Paisa hit this
 * right after a database was first created. A failed copy simply runs again with a fresh listing.
 */
function keepSaving(fs: IdbFs): IdbFs {
  const save = fs.syncToFs.bind(fs);
  fs.syncToFs = async (relaxed?: boolean) => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await save(relaxed);
      } catch (err) {
        if (attempt >= 4) {
          // Nothing is lost from the running app; the next change saves everything again.
          console.warn("Couldn't save the phone's database this time; it saves again with the next change.", err);
          return;
        }
        await new Promise((r) => setTimeout(r, 40 * attempt));
      }
    }
  };
  return fs;
}

async function migrate(client: PGlite) {
  await client.exec(`create table if not exists __keizoku_migrations (tag text primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await client.query<{ tag: string }>(`select tag from __keizoku_migrations`)).rows.map((r) => r.tag));
  for (const { tag } of journal.entries) {
    if (done.has(tag)) continue;
    const sql = files[`../../../drizzle/${tag}.sql`];
    if (sql == null) throw new Error(`Migration ${tag} is missing from the app bundle`);
    await client.transaction(async (tx) => {
      for (const statement of sql.split("--> statement-breakpoint")) if (statement.trim()) await tx.exec(statement);
      await tx.query(`insert into __keizoku_migrations (tag) values ($1)`, [tag]);
    });
  }
}

/** Wipes the phone's data (habits, check-ins, quotas…), like a brand-new install. */
export async function clearLocalData() {
  const db = await localDb();
  await importData(
    db,
    LOCAL_USER_ID,
    {
      format: "keizoku-backup",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: { habits: [], checkIns: [], floorDays: [], focusSessions: [], quotas: [], quotaBorrows: [] },
    },
    { replace: true },
  );
}
