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

export const clients = pgTable("clients", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const projects = pgTable("projects", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const runs = pgTable("runs", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  projectId: uuid("project_id")
    .notNull()
    .references(() => projects.id),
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
  environment: text("environment").notNull().default("development"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

export const reportSnapshots = pgTable("report_snapshots", {
  id: uuid("id").defaultRandom().primaryKey(),
  clientId: uuid("client_id")
    .notNull()
    .references(() => clients.id),
  model: text("model").notNull(),
  requestCount: integer("request_count").notNull().default(0),
  totalCost: doublePrecision("total_cost").notNull().default(0),
  marketCost: doublePrecision("market_cost").notNull().default(0),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  refreshedAt: timestamp("refreshed_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  sourceWindowStart: text("source_window_start").notNull(),
  sourceWindowEnd: text("source_window_end").notNull(),
});
