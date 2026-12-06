/**
 * Why two models from different families:
 * The assessment wants meaningful AI-stack use, and the demo should show
 * attribution across providers without turning into a model zoo.
 *
 * Why these two specifically:
 * Both are inexpensive enough for repeated demo runs while still proving
 * multi-provider Gateway routing + reporting.
 */

export const ALLOWED_MODELS = [
  {
    id: "openai/gpt-4o-mini",
    label: "OpenAI GPT-4o mini",
    provider: "openai",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    label: "Anthropic Claude Haiku 5.5",
    provider: "anthropic",
  },
] as const;

export type AllowedModelId = (typeof ALLOWED_MODELS)[number]["id"];

/** Reject arbitrary model strings from the client; only allowlisted IDs can spend. */
export function isAllowedModel(model: string): model is AllowedModelId {
  return ALLOWED_MODELS.some((item) => item.id === model);
}

/** Default keeps the first demo click cheap and predictable. */
export const DEFAULT_MODEL: AllowedModelId = "openai/gpt-4o-mini";
