import "dotenv/config";
import { eq } from "drizzle-orm";
import { getDb } from "../src/lib/db";
import { clients, projects } from "../src/lib/db/schema";

/**
 * Why seed synthetic clients:
 * Reviewers need canned inputs. Real customer data stays out of the public demo.
 *
 * Why a small set with one project each:
 * Enough to prove multi-client separation without expanding into a fake CRM.
 */

const SEED = [
  {
    clientSlug: "acme",
    clientName: "Acme Robotics",
    projectSlug: "warehouse",
    projectName: "Warehouse simulation",
  },
  {
    clientSlug: "globex",
    clientName: "Globex Automation",
    projectSlug: "assembly-line",
    projectName: "Assembly-line simulation",
  },
  {
    clientSlug: "initech",
    clientName: "Initech Systems",
    projectSlug: "office-robot",
    projectName: "Office robot simulation",
  },
  {
    clientSlug: "umbrella",
    clientName: "Umbrella Labs",
    projectSlug: "lab-sim",
    projectName: "Lab environment simulation",
  },
] as const;

/** Idempotent seed so re-running setup does not create duplicate ownership rows. */
async function main() {
  const db = getDb();

  for (const item of SEED) {
    // Upsert-by-slug manually: keep this script dependency-light and easy to explain.
    const existingClient = await db
      .select()
      .from(clients)
      .where(eq(clients.slug, item.clientSlug))
      .limit(1);

    let clientId = existingClient[0]?.id;
    if (!clientId) {
      const inserted = await db
        .insert(clients)
        .values({
          slug: item.clientSlug,
          name: item.clientName,
        })
        .returning();
      clientId = inserted[0]!.id;
      console.log(`Created client ${item.clientSlug}`);
    } else {
      console.log(`Client ${item.clientSlug} already exists`);
    }

    const existingProject = await db
      .select()
      .from(projects)
      .where(eq(projects.slug, item.projectSlug))
      .limit(1);

    if (!existingProject[0]) {
      await db.insert(projects).values({
        clientId,
        slug: item.projectSlug,
        name: item.projectName,
      });
      console.log(`Created project ${item.projectSlug}`);
    } else {
      console.log(`Project ${item.projectSlug} already exists`);
    }
  }

  console.log("Seed complete.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
