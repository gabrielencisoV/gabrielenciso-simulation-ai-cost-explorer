import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

/**
 * Why Neon HTTP here:
 * External managed Postgres satisfies the assessment "existing system" boundary,
 * and the HTTP driver is simple for Vercel serverless routes.
 *
 * Tradeoff: this is not a long-lived pooled TCP connection. That is fine for the
 * demo's low request volume and keeps local + Vercel Function usage consistent.
 */

/** Build a Drizzle client from DATABASE_URL. Fail fast if the boundary is missing. */
export function getDb() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set.");
  }

  // neon() uses Neon's serverless HTTP/WebSocket driver under the hood.
  const sql = neon(databaseUrl);
  return drizzle(sql, { schema });
}

export type Db = ReturnType<typeof getDb>;
