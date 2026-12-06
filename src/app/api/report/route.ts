import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { clients, projects, reportSnapshots } from "@/lib/db/schema";
import { fetchClientModelReport } from "@/lib/gateway-report";
import { buildRunTags } from "@/lib/tags";

export const runtime = "nodejs";

/**
 * GET /api/report?clientId=...
 *
 * Finance-facing read path:
 * resolve client -> project ownership, rebuild the same tags used at write time,
 * query Gateway Custom Reporting, then replace the stored snapshot.
 *
 * Why replace snapshots on refresh:
 * Re-querying Gateway and appending the same aggregate would double-count.
 * We store the latest snapshot for stale/error display if a later refresh fails.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const clientId = searchParams.get("clientId");
    if (!clientId) {
      return NextResponse.json({ error: "clientId is required." }, { status: 400 });
    }

    const db = getDb();
    const clientRows = await db
      .select()
      .from(clients)
      .where(eq(clients.id, clientId))
      .limit(1);
    const client = clientRows[0];
    if (!client) {
      return NextResponse.json({ error: "Client not found." }, { status: 404 });
    }

    // MVP assumes one project per client. That keeps tag reconstruction deterministic.
    const projectRows = await db
      .select()
      .from(projects)
      .where(eq(projects.clientId, client.id))
      .limit(1);
    const project = projectRows[0];
    if (!project) {
      return NextResponse.json(
        { error: "No project found for client." },
        { status: 404 },
      );
    }

    // Must match the write-path tags exactly or the report will miss the spend.
    const tags = buildRunTags({
      clientSlug: client.slug,
      projectSlug: project.slug,
      environment: "development",
    });

    const previous = await db
      .select()
      .from(reportSnapshots)
      .where(eq(reportSnapshots.clientId, client.id));

    try {
      const report = await fetchClientModelReport(tags);

      // Replace, don't append: snapshots are point-in-time aggregates, not event logs.
      for (const row of previous) {
        await db.delete(reportSnapshots).where(eq(reportSnapshots.id, row.id));
      }

      const saved = [];
      for (const row of report.rows) {
        const inserted = await db
          .insert(reportSnapshots)
          .values({
            clientId: client.id,
            model: row.model ?? "unknown",
            requestCount: row.request_count ?? 0,
            totalCost: row.total_cost ?? 0,
            marketCost: row.market_cost ?? 0,
            inputTokens: row.input_tokens ?? 0,
            outputTokens: row.output_tokens ?? 0,
            refreshedAt: new Date(report.refreshedAt),
            sourceWindowStart: report.windowStart,
            sourceWindowEnd: report.windowEnd,
          })
          .returning();
        saved.push(inserted[0]);
      }

      return NextResponse.json({
        client,
        project,
        tags,
        // Empty != $0. Call that out explicitly for reviewers.
        status: report.rows.length === 0 ? "pending_or_empty" : "fresh",
        notice:
          report.rows.length === 0
            ? "No rows yet for this UTC day/filter. Recent requests may still be ingesting; this is not proof of zero spend."
            : "Fresh Gateway Custom Reporting snapshot.",
        refreshedAt: report.refreshedAt,
        windowStart: report.windowStart,
        windowEnd: report.windowEnd,
        rows: saved,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Report refresh failed";

      // Prefer an honest stale snapshot over a blank error screen when possible.
      return NextResponse.json(
        {
          client,
          project,
          tags,
          status: previous.length > 0 ? "stale" : "error",
          notice:
            previous.length > 0
              ? "Live report refresh failed. Showing last saved snapshot."
              : "Live report refresh failed and no prior snapshot exists.",
          error: message,
          refreshedAt: previous[0]?.refreshedAt ?? null,
          rows: previous,
        },
        { status: previous.length > 0 ? 200 : 502 },
      );
    }
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load report",
      },
      { status: 500 },
    );
  }
}
