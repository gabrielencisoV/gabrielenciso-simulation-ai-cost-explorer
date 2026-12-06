/**
 * Why tags instead of one API key per client:
 * Tags are the accounting dimension for MVP attribution.
 * Keys may later support isolation/budgets, but that is extra operational scope.
 */

export function buildRunTags(input: {
  clientSlug: string;
  projectSlug: string;
  environment?: string;
}) {
  return [
    `client:${input.clientSlug}`,
    `project:${input.projectSlug}`,
    `env:${input.environment ?? "development"}`,
    "demo:cost-explorer",
  ] as const;
}
