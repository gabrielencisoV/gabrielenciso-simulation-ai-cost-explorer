import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { clients, projects } from "@/lib/db/schema";

export const runtime = "nodejs";

/**
 * Why this route exists:
 * The UI should load client/project ownership from external Postgres,
 * not hardcode the source of truth in the browser.
 */
export async function GET() {
  try {
    const db = getDb();
    const rows = await db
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
      .orderBy(clients.name);

    return NextResponse.json({ projects: rows });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to load projects",
      },
      { status: 500 },
    );
  }
}
