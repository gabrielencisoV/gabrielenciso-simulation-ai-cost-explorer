import { NextResponse } from "next/server";
import { generateText } from "ai";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { clients, projects, runs } from "@/lib/db/schema";
import { ALLOWED_MODELS, isAllowedModel } from "@/lib/models";
import { buildRunTags } from "@/lib/tags";

export const runtime = "nodejs";

/**
 * Canned reviewer prompt on purpose.
 * This is one representative model-consuming step, not a real robotics simulation.
 * Explicitly tell the model not to claim a real simulation was executed.
 */
const DEFAULT_PROMPT =
  "Draft a short robot pick-and-place test plan for a warehouse shelf; list assumptions and three success checks. Keep it under 120 words. Do not claim a real simulation was executed.";

/**
 * POST /api/runs
 *
 * End-to-end attribution write path:
 * 1) validate allowlisted model
 * 2) resolve project -> client ownership from Postgres
 * 3) insert pending run (local audit trail)
 * 4) call AI Gateway with server-built tags
 * 5) persist generation metadata / failure state
 *
 * Why create a pending run before inference:
 * We want an auditable local record even if the model call fails or reporting lags.
 * Tags are derived server-side from DB ownership, never trusted from the browser alone.
 */
export async function POST(request: Request) {
  try {
    if (!process.env.AI_GATEWAY_API_KEY) {
      return NextResponse.json(
        { error: "AI_GATEWAY_API_KEY is not configured." },
        { status: 500 },
      );
    }

    const body = await request.json();
    const projectId = String(body.projectId ?? "");
    const model = String(body.model ?? "");

    if (!projectId) {
      return NextResponse.json({ error: "projectId is required." }, { status: 400 });
    }
    // Defense in depth: UI only offers allowlisted models, but the API still enforces it.
    if (!isAllowedModel(model)) {
      return NextResponse.json(
        {
          error: `Unsupported model. Allowed: ${ALLOWED_MODELS.map((m) => m.id).join(", ")}`,
        },
        { status: 400 },
      );
    }

    const db = getDb();

    // Ownership lookup is the trust boundary for attribution tags.
    const projectRows = await db
      .select({
        projectId: projects.id,
        projectSlug: projects.slug,
        projectName: projects.name,
        clientId: clients.id,
        clientSlug: clients.slug,
        clientName: clients.name,
      })
      .from(projects)
      .innerJoin(clients, eq(projects.clientId, clients.id))
      .where(eq(projects.id, projectId))
      .limit(1);

    const project = projectRows[0];
    if (!project) {
      return NextResponse.json({ error: "Project not found." }, { status: 404 });
    }

    const prompt = DEFAULT_PROMPT;

    // Insert first so a crashed inference still leaves an explainable pending/failed row.
    const inserted = await db
      .insert(runs)
      .values({
        clientId: project.clientId,
        projectId: project.projectId,
        status: "pending",
        model,
        prompt,
        environment: "development",
      })
      .returning();

    const run = inserted[0]!;
    const tags = buildRunTags({
      clientSlug: project.clientSlug,
      projectSlug: project.projectSlug,
      environment: "development",
    });

    try {
      // AI SDK + AI Gateway: one endpoint, provider-agnostic model IDs, tag metadata for reporting.
      const result = await generateText({
        model,
        prompt,
        providerOptions: {
          gateway: {
            tags: [...tags],
          },
        },
      });

      // generationId is the Gateway receipt we can look up later if aggregates lag.
      const generationId =
        (
          result.providerMetadata as
            | { gateway?: { generationId?: string } }
            | undefined
        )?.gateway?.generationId ?? null;

      const updated = await db
        .update(runs)
        .set({
          status: "succeeded",
          outputText: result.text,
          generationId,
          finishReason: result.finishReason,
          inputTokens: result.usage.inputTokens ?? null,
          outputTokens: result.usage.outputTokens ?? null,
          totalTokens: result.usage.totalTokens ?? null,
          completedAt: new Date(),
        })
        .where(eq(runs.id, run.id))
        .returning();

      return NextResponse.json({
        run: updated[0],
        client: {
          id: project.clientId,
          slug: project.clientSlug,
          name: project.clientName,
        },
        project: {
          id: project.projectId,
          slug: project.projectSlug,
          name: project.projectName,
        },
        tags,
        // Surface the known product limitation instead of letting reviewers assume instant billing truth.
        notice:
          "Gateway Custom Reporting can lag a few minutes. Missing recent cost means pending, not zero.",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Model request failed";

      // Persist failure details; do not leave the row stuck in pending forever.
      const updated = await db
        .update(runs)
        .set({
          status: "failed",
          errorMessage: message,
          completedAt: new Date(),
        })
        .where(eq(runs.id, run.id))
        .returning();

      return NextResponse.json(
        {
          run: updated[0],
          error: message,
        },
        { status: 502 },
      );
    }
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to create run",
      },
      { status: 500 },
    );
  }
}

/**
 * GET /api/runs
 *
 * Lightweight recent-run inspector for debugging/demo follow-ups.
 * Optional projectId filter keeps the response scoped when needed.
 */
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const db = getDb();

    const rows = projectId
      ? await db
          .select()
          .from(runs)
          .where(eq(runs.projectId, projectId))
          .orderBy(desc(runs.createdAt))
          .limit(10)
      : await db.select().from(runs).orderBy(desc(runs.createdAt)).limit(10);

    return NextResponse.json({ runs: rows });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to load runs",
      },
      { status: 500 },
    );
  }
}
