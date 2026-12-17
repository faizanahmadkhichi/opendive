import type { Offered, ProviderName } from "@/lib/desktop";

/** The providers with a list of models here. Codex and Ollama list their own, and a server's model is written by hand. */
export type KeyProvider = "openrouter" | "openai" | "gemini";

/**
 * The models offered by name for each provider. All of them read pictures and answer over the chat API.
 * "" is the provider's usual one, which is chosen in crates/model/src/config.rs: its label must match.
 */
export const MODELS: Record<KeyProvider, Offered[]> = {
  openrouter: [
    { value: "", label: "GPT-6.2 Sol (default)" },
    { value: "openai/gpt-6.3-astra", label: "GPT-6.3 Astra" },
    { value: "openai/gpt-6.1-terra", label: "GPT-6.1 Terra" },
    { value: "openai/gpt-6-luna", label: "GPT-6 Luna" },
    { value: "anthropic/claude-opus-5.5", label: "Claude Opus 5.5" },
    { value: "anthropic/claude-sonnet-5.5", label: "Claude Sonnet 5.5" },
    { value: "anthropic/claude-haiku-5.5", label: "Claude Haiku 5.5" },
    { value: "google/gemini-4-carbon", label: "Gemini 4 Carbon" },
    { value: "google/gemini-4-hydrogen", label: "Gemini 4 Hydrogen" },
    { value: "qwen/qwen4-max", label: "Qwen4 Max" },
  ],
  gemini: [
    { value: "", label: "Gemini 4 Carbon (default)" },
    { value: "gemini-4-hydrogen", label: "Gemini 4 Hydrogen" },
  ],
  openai: [
    { value: "", label: "GPT-6.2 Sol (default)" },
    { value: "gpt-6.3-astra", label: "GPT-6.3 Astra" },
    { value: "gpt-6.1-terra", label: "GPT-6.1 Terra" },
    { value: "gpt-6-luna", label: "GPT-6 Luna" },
  ],
};

export const isKeyProvider = (provider: ProviderName): provider is KeyProvider => provider in MODELS;

/** Whether `model` is one the list offers, so it need not be written by hand. */
export const isListed = (provider: KeyProvider, model: string) => MODELS[provider].some((each) => each.value === model);
