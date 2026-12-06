import "dotenv/config";
import { generateText } from "ai";

/**
 * Why this exists:
 * The take-home claim is client-level attribution.
 * We already proved one tagged request is reportable.
 * This proves two clients stay separable in reporting.
 *
 * Pass criteria:
 * 1. Send a Globex request
 * 2. Acme report does not absorb Globex spend
 * 3. Globex report eventually shows Globex on its own
 */

const MODEL = process.env.PROOF_MODEL ?? "openai/gpt-4o-mini";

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
  input_tokens?: number;
  output_tokens?: number;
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

function summarizeRows(rows: ReportRow[]) {
  const requestCount = rows.reduce(
    (sum, row) => sum + (row.request_count ?? 0),
    0,
  );
  const totalCost = rows.reduce((sum, row) => sum + (row.total_cost ?? 0), 0);
  const marketCost = rows.reduce((sum, row) => sum + (row.market_cost ?? 0), 0);
  return { requestCount, totalCost, marketCost, rows };
}

async function queryReport(apiKey: string, tags: readonly string[]) {
  // Why these filters:
  // tags_match=all keeps shared tags like env/demo from collapsing clients together.
  // api_key_id=self keeps this proof scoped to the dedicated demo key.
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
  return {
    ok: response.ok,
    status: response.status,
    day,
    body,
    summary: summarizeRows(rows),
  };
}

async function sendGlobexRequest() {
  const startedAt = new Date();
  const result = await generateText({
    model: MODEL,
    prompt:
      "Draft three checks for a robot on an assembly line. Keep it under 80 words.",
    providerOptions: {
      gateway: {
        tags: [...GLOBEX_TAGS],
      },
    },
  });

  const generationId =
    (
      result.providerMetadata as
        | { gateway?: { generationId?: string } }
        | undefined
    )?.gateway?.generationId ?? null;

  return {
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    generationId,
    text: result.text,
    usage: result.usage,
  };
}

async function main() {
  const apiKey = requireGatewayKey();

  console.log("=== Two-client separation proof ===");
  console.log("Why: show Acme and Globex spend can be filtered independently.\n");

  console.log("1) Baseline Acme report (before Globex request)");
  const acmeBefore = await queryReport(apiKey, ACME_TAGS);
  console.log(`HTTP ${acmeBefore.status}`);
  console.log(
    `Acme before: requests=${acmeBefore.summary.requestCount}, total_cost=${acmeBefore.summary.totalCost}`,
  );
  console.log(JSON.stringify(acmeBefore.summary.rows, null, 2));

  console.log("\n2) Send Globex tagged request");
  const globex = await sendGlobexRequest();
  console.log(`Started: ${globex.startedAt}`);
  console.log(`Finished: ${globex.finishedAt}`);
  console.log(`Tags: ${GLOBEX_TAGS.join(", ")}`);
  console.log(`Generation ID: ${globex.generationId ?? "(not returned)"}`);
  console.log(`Usage: ${JSON.stringify(globex.usage)}`);
  console.log(`Text:\n${globex.text}`);

  console.log("\n3) Re-query Acme immediately after Globex send");
  const acmeAfter = await queryReport(apiKey, ACME_TAGS);
  console.log(`HTTP ${acmeAfter.status}`);
  console.log(
    `Acme after: requests=${acmeAfter.summary.requestCount}, total_cost=${acmeAfter.summary.totalCost}`,
  );
  console.log(JSON.stringify(acmeAfter.summary.rows, null, 2));

  console.log("\n4) Query Globex report");
  const globexReport = await queryReport(apiKey, GLOBEX_TAGS);
  console.log(`HTTP ${globexReport.status}`);
  console.log(
    `Globex: requests=${globexReport.summary.requestCount}, total_cost=${globexReport.summary.totalCost}`,
  );
  console.log(JSON.stringify(globexReport.summary.rows, null, 2));

  console.log("\n=== Interpretation ===");
  if (
    acmeAfter.summary.requestCount === acmeBefore.summary.requestCount &&
    acmeAfter.summary.totalCost === acmeBefore.summary.totalCost
  ) {
    console.log(
      "PASS so far: Acme totals did not jump when Globex was requested.",
    );
  } else {
    console.log(
      "CHECK: Acme totals changed. That can be lag/other Acme traffic; inspect whether Globex tags leaked into Acme.",
    );
  }

  if (globexReport.summary.requestCount === 0) {
    console.log(
      "PENDING: Globex not visible yet. Wait a few minutes, then rerun: npm run proof:separation-check",
    );
  } else {
    console.log(
      "PASS: Globex appears in its own filtered report. Record both client totals in notes/validation-log.md.",
    );
  }
}

main().catch((error) => {
  console.error("Client separation proof failed:");
  console.error(error);
  process.exit(1);
});
