/**
 * Why tags instead of one API key per client:
 * Tags are the accounting dimension for MVP attribution.
 * Keys may later support isolation/budgets, but provisioning/rotation is extra scope.
 *
 * Important reporting nuance:
 * One request can carry multiple tags. Summing every tag bucket double-counts spend.
 * We therefore query with tags_match=all for a specific client+project set.
 */

/**
 * Build the trusted Gateway tag set for a run.
 * Callers must pass DB-resolved slugs, never free-form browser-provided client names.
 */
export function buildRunTags(input: {
  clientSlug: string;
  projectSlug: string;
  environment?: string;
}) {
  return [
    `client:${input.clientSlug}`,
    `project:${input.projectSlug}`,
    // Lets us isolate demo/dev traffic from any future production-tagged usage.
    `env:${input.environment ?? "development"}`,
    // Namespace for this take-home so report filters stay self-describing.
    "demo:cost-explorer",
  ] as const;
}
