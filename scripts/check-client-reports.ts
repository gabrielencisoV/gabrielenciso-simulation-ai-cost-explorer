import "dotenv/config";

/**
 * Why this exists:
 * Reporting can lag a few minutes after a request.
 * This rerun-only checker compares Acme vs Globex without sending new spend.
 */

const ACME_TAGS = [
  "client:acme",
  "project:warehouse",
  "env:development",
  "demo:cost-explorer",
] as const;

const GLOBEX_TAGS = [
  "client:globex",
  "project:assembly-line",
  "env:development",
  "demo:cost-explorer",
] as const;

type ReportRow = {
  model?: string;
  total_cost?: number;
  market_cost?: number;
  request_count?: number;
};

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

async function queryReport(apiKey: string, label: string, tags: readonly string[]) {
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
    },
  );
  const body = await response.json().catch(() => ({}));
  const rows = Array.isArray(body?.results) ? (body.results as ReportRow[]) : [];
  const requestCount = rows.reduce(
    (sum, row) => sum + (row.request_count ?? 0),
    0,
  );
  const totalCost = rows.reduce((sum, row) => sum + (row.total_cost ?? 0), 0);

  console.log(`\n${label}`);
  console.log(`Tags: ${tags.join(", ")}`);
  console.log(`HTTP ${response.status}`);
  console.log(`requests=${requestCount}, total_cost=${totalCost}`);
  console.log(JSON.stringify(rows, null, 2));

  return { requestCount, totalCost, rows };
}

async function main() {
  const apiKey = requireGatewayKey();
  console.log(`Checking client separation for UTC day ${utcDateString()}`);

  const acme = await queryReport(apiKey, "Acme", ACME_TAGS);
  const globex = await queryReport(apiKey, "Globex", GLOBEX_TAGS);

  console.log("\n=== Interpretation ===");
  if (globex.requestCount === 0) {
    console.log("Globex still empty. Wait and rerun this checker.");
  } else if (acme.requestCount > 0) {
    console.log(
      "Both clients have distinct filtered totals. Separation looks good if Acme did not absorb the Globex request count.",
    );
  } else {
    console.log("Globex visible, Acme empty. Unexpected for today's earlier Acme proof — investigate.");
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
