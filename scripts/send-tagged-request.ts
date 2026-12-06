import "dotenv/config";
import { generateText } from "ai";

/**
 * Why this exists:
 * Sends one tagged Gateway request so later reporting can attribute spend
 * to a synthetic client/project.
 *
 * Override client/project with env vars when proving multi-client separation:
 *   PROOF_CLIENT=globex PROOF_PROJECT=assembly-line npm run proof:request
 */

const MODEL = process.env.PROOF_MODEL ?? "openai/gpt-4o-mini";
const CLIENT = process.env.PROOF_CLIENT ?? "acme";
const PROJECT = process.env.PROOF_PROJECT ?? "warehouse";

const TAGS = [
  `client:${CLIENT}`,
  `project:${PROJECT}`,
  "env:development",
  "demo:cost-explorer",
] as const;

const PROMPT =
  process.env.PROOF_PROMPT ??
  `Draft three checks for a robot task for client ${CLIENT} / project ${PROJECT}. Keep it under 80 words.`;

function requireGatewayKey(): string {
  const key = process.env.AI_GATEWAY_API_KEY;
  if (!key || key === "your_ai_gateway_api_key_here") {
    throw new Error(
      "Missing AI_GATEWAY_API_KEY. Copy .env.example to .env and add your Gateway key.",
    );
  }
  return key;
}

async function main() {
  requireGatewayKey();

  const startedAt = new Date();
  console.log("Sending tagged AI Gateway request...");
  console.log(`Model: ${MODEL}`);
  console.log(`Client/project: ${CLIENT} / ${PROJECT}`);
  console.log(`Tags: ${TAGS.join(", ")}`);
  console.log(`Started at (UTC): ${startedAt.toISOString()}`);

  const result = await generateText({
    model: MODEL,
    prompt: PROMPT,
    providerOptions: {
      gateway: {
        tags: [...TAGS],
      },
    },
  });

  const finishedAt = new Date();
  const generationId =
    (
      result.providerMetadata as
        | { gateway?: { generationId?: string } }
        | undefined
    )?.gateway?.generationId ?? null;

  console.log("\n--- Result ---");
  console.log(`Finished at (UTC): ${finishedAt.toISOString()}`);
  console.log(`Text:\n${result.text}`);
  console.log(`Generation ID: ${generationId ?? "(not returned)"}`);
  console.log(`Finish reason: ${result.finishReason}`);
  console.log(`Usage: ${JSON.stringify(result.usage)}`);
}

main().catch((error) => {
  console.error("Proof request failed:");
  console.error(error);
  process.exit(1);
});
