import {
  pgTable,
  text,
  timestamp,
  uuid,
  integer,
  doublePrecision,
} from "drizzle-orm/pg-core";

/**
 * Why external Postgres exists in this demo:
 * It represents the customer's existing source of truth for client/project ownership.
 * Vercel augments and connects; it does not become the system of record for that metadata.
 */

/** Synthetic customer accounts Finance wants to allocate spend against. */
export const clients = pgTable("clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  // Stable tag fragment used in Gateway reporting filters, e.g. client:acme
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/**
 * Projects belong to exactly one client.
 * Ownership is resolved server-side before any model call is tagged.
 */
export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  // Stable tag fragment used in Gateway reporting filters, e.g. project:warehouse
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/**
 * Local audit trail for each demo inference.
 * We create a pending row before calling the model so failures are still visible.
 * generationId links our run record to Gateway's usage receipt when available.
 */
export const runs = pgTable("runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id),
  // pending | succeeded | failed
  status: text("status").notNull().default("pending"),
  model: text("model").notNull(),
  prompt: text("prompt").notNull(),
  outputText: text("output_text"),
  generationId: text("generation_id"),
  finishReason: text("finish_reason"),
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  totalTokens: integer("total_tokens"),
  errorMessage: text("error_message"),
  // Also encoded as the env:* Gateway tag for report scoping.
  environment: text("environment").notNull().default("development"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

/**
 * Latest Custom Reporting snapshot per client/model.
 * We replace on refresh (do not append) so repeated polls cannot double-count.
 * Kept so a failed refresh can still show a stale-but-honest last known state.
 */
export const reportSnapshots = pgTable("report_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  model: text("model").notNull(),
  requestCount: integer("request_count").notNull().default(0),
  // Gateway-charged USD for system credentials; 0 for BYOK.
  totalCost: doublePrecision("total_cost").notNull().default(0),
  // Market reference price; useful context, not the final provider invoice.
  marketCost: doublePrecision("market_cost").notNull().default(0),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  refreshedAt: timestamp("refreshed_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  // Reporting dates are inclusive UTC days from the Gateway API.
  sourceWindowStart: text("source_window_start").notNull(),
  sourceWindowEnd: text("source_window_end").notNull(),
});
