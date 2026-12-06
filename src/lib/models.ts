/**
 * Why two models from different families:
 * The assessment wants meaningful AI-stack use, and the demo should show
 * attribution across providers without turning into a model zoo.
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

export function isAllowedModel(model: string): model is AllowedModelId {
  return ALLOWED_MODELS.some((item) => item.id === model);
}

export const DEFAULT_MODEL: AllowedModelId = "openai/gpt-4o-mini";
