import "server-only";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");

// Reuse one pool across hot reloads in dev.
const globalForDb = globalThis as unknown as { pgPool?: Pool };
const pool = globalForDb.pgPool ?? new Pool({
  connectionString,
  max: 10,
  // Fail with an error instead of waiting forever on a connection that has quietly died.
  connectionTimeoutMillis: 8_000,
  query_timeout: 12_000,
  idleTimeoutMillis: 5_000,
  keepAlive: true,
});
// Neon closes idle connections when it sleeps. Without a listener, that error would end the whole process.
if (!globalForDb.pgPool) pool.on("error", (err) => console.error("Idle database connection closed", err.message));
if (process.env.NODE_ENV !== "production") globalForDb.pgPool = pool;

export const db = drizzle(pool, { schema, casing: "snake_case" });
export type DB = typeof db;
export { schema };
