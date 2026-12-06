import "dotenv/config";

/**
 * Why this script exists:
 * Step A proved we can send a tagged request.
 * Step B proves Finance can later ask: "what did this client/project cost?"
 *
 * We check two complementary views:
 * 1) Generation lookup  -> exact receipt for one request
 * 2) Custom Reporting   -> filtered aggregate that the dashboard would show
 */

const TAGS = [
  "client:acme",
  "project:warehouse",
  "env:development",
  "demo:cost-explorer",
] as const;

const KNOWN_GENERATION_ID =
  process.env.PROOF_GENERATION_ID ?? "gen_01M94AFAGNFJVDN9DB4CQZA926";

function requireGatewayKey(): string {
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key || key === "your_ai_gateway_api_key_here") {
    throw new Error(
      "Missing AI_GATEWAY_API_KEY. Copy .env.example to .env and add your Gateway key.",
    );
  }
  return key;
}

function utcDateString(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

async function lookupGeneration(apiKey: string, generationId: string) {
  // Why: generation lookup answers "what did THIS exact request cost?"
  // That is useful for debugging and for validating a single demo run.
  const response = await fetch(
    `https://ai-gateway.vercel.sh/v1/generation?id=${encodeURIComponent(generationId)}`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    },
  );

  const body = await response.json().catch(() => ({}));
  return { ok: response.ok, status: response.status, body };
}

async function querySpendReport(apiKey: string) {
  // Why these filters:
  // - UTC date window: reporting dates are inclusive UTC days
  // - tags + tags_match=all: require the full client/project/demo stamp
  // - api_key_id=self: restrict to THIS demo key so other team traffic cannot confuse the proof
  // - group_by=model: matches the planned "cost by client, broken down by model" view
  const startDate = utcDateString();
  const endDate = startDate;

  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    group_by: "model",
    tags: TAGS.join(","),
    tags_match: "all",
    api_key_id: "self",
  });

  const response = await fetch(
    `https://ai-gateway.vercel.sh/v1/report?${params.toString()}`,
    {
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
    },
  );

  const body = await response.json().catch(() => ({}));
  return {
    ok: response.ok,
    status: response.status,
    startDate,
    endDate,
    body,
  };
}

async function main() {
  const apiKey = requireGatewayKey();

  console.log("Querying AI Gateway proof evidence...");
  console.log(`Tags (all required): ${TAGS.join(", ")}`);
  console.log(`Known generation ID: ${KNOWN_GENERATION_ID}`);

  console.log("\n=== 1) Generation lookup ===");
  const generation = await lookupGeneration(apiKey, KNOWN_GENERATION_ID);
  console.log(`HTTP ${generation.status}`);
  console.log(JSON.stringify(generation.body, null, 2));

  console.log("\n=== 2) Custom Reporting aggregate ===");
  const report = await querySpendReport(apiKey);
  console.log(`Date window (UTC): ${report.startDate} → ${report.endDate}`);
  console.log(`HTTP ${report.status}`);
  console.log(JSON.stringify(report.body, null, 2));

  const rows = Array.isArray(report.body?.results) ? report.body.results : [];
  if (!report.ok) {
    console.log(
      "\nReport request failed. Common causes: plan lacks Custom Reporting, wrong key type, or temporary API error.",
    );
  } else if (rows.length === 0) {
    console.log(
      "\nEmpty report. That usually means ingestion lag, not zero-cost. Wait a few minutes and rerun.",
    );
  } else {
    console.log(
      "\nReport rows found. Record total_cost, market_cost, request_count, and visibility delay in notes/validation-log.md.",
    );
  }
}

main().catch((error) => {
  console.error("Proof report query failed:");
  console.error(error);
  process.exit(1);
});
