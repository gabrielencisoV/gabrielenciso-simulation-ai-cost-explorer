export type ReportRow = {
  model?: string;
  total_cost?: number;
  market_cost?: number;
  request_count?: number;
  input_tokens?: number;
  output_tokens?: number;
};

/** Keep the Gateway credential server-only. */
function requireGatewayKey() {
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key) {
    throw new Error("AI_GATEWAY_API_KEY is not set.");
  }
  return key;
}

/** Custom Reporting dates are inclusive UTC calendar days. */
function utcDateString(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

/**
 * Why this adapter exists:
 * The UI should never talk to Custom Reporting directly.
 * Server-side filtering keeps tag queries trusted and keeps the key private.
 *
 * Filter choices:
 * - tags + tags_match=all: require the full client/project/demo stamp
 * - api_key_id=self: scope to this demo key so unrelated team traffic cannot confuse totals
 * - group_by=model: matches the Finance question "spend by client, broken down by model"
 */
export async function fetchClientModelReport(tags: readonly string[]) {
  const apiKey = requireGatewayKey();
  const day = utcDateString();

  const params = new URLSearchParams({
    start_date: day,
    end_date: day,
    group_by: "model",
    tags: tags.join(","),
    tags_match: "all",
    api_key_id: "self",
  });

  const response = await fetch(
    `https://ai-gateway.vercel.sh/v1/report?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      // Always hit live reporting; a cached empty/stale page would teach the wrong lesson.
      cache: "no-store",
    },
  );

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      `Custom Reporting failed (${response.status}): ${JSON.stringify(body)}`,
    );
  }

  // Empty results usually mean ingestion lag, not mathematically zero spend.
  const rows = Array.isArray(body?.results) ? (body.results as ReportRow[]) : [];

  return {
    windowStart: day,
    windowEnd: day,
    refreshedAt: new Date().toISOString(),
    rows,
  };
}
