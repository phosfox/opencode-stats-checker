// Pricing data for opencode-stats-checker.
// All prices are USD per 1,000,000 tokens (1 MTok), as published by the
// respective provider. See README.md for sources & retrieval dates.
//
// A `null` price means the provider does not charge for that token kind
// (e.g. OpenAI does not bill cache-write separately).

export const GO_MODELS = {
  'glm-5.2':         { input: 1.40, output: 4.40, cacheRead: 0.26,   cacheWrite: null },
  'glm-5.1':         { input: 1.40, output: 4.40, cacheRead: 0.26,   cacheWrite: null },
  'kimi-k2.7':       { input: 0.95, output: 4.00, cacheRead: 0.19,   cacheWrite: null },
  'kimi-k2.6':       { input: 0.95, output: 4.00, cacheRead: 0.16,   cacheWrite: null },
  'mimo-v2.5':       { input: 0.14, output: 0.28, cacheRead: 0.0028, cacheWrite: null },
  'mimo-v2.5-pro':   { input: 1.74, output: 3.48, cacheRead: 0.0145, cacheWrite: null },
  'minimax-m3':      { input: 0.30, output: 1.20, cacheRead: 0.06,   cacheWrite: null },
  'minimax-m2.7':    { input: 0.30, output: 1.20, cacheRead: 0.06,   cacheWrite: 0.375 },
  'minimax-m2.5':    { input: 0.30, output: 1.20, cacheRead: 0.06,   cacheWrite: 0.375 },
  'qwen3.7-max':     { input: 2.50, output: 7.50, cacheRead: 0.50,   cacheWrite: 3.125 },
  // Qwen Plus models are tier-priced (<=256K vs >256K context). We default
  // to the short-context price; the long-context tier is exposed in
  // GO_MODELS_LONG_CONTEXT for future use.
  'qwen3.7-plus':    { input: 0.40, output: 1.60, cacheRead: 0.04,   cacheWrite: 0.50 },
  'qwen3.6-plus':    { input: 0.50, output: 3.00, cacheRead: 0.05,   cacheWrite: 0.625 },
  'deepseek-v4-pro': { input: 1.74, output: 3.48, cacheRead: 0.0145, cacheWrite: null },
  'deepseek-v4-flash': { input: 0.14, output: 0.28, cacheRead: 0.0028, cacheWrite: null },
};

// Long-context tiers (>256K), kept for reference / future toggle.
export const GO_MODELS_LONG_CONTEXT = {
  'qwen3.7-plus':    { input: 1.20, output: 4.80, cacheRead: 0.12, cacheWrite: 1.50 },
  'qwen3.6-plus':    { input: 2.00, output: 6.00, cacheRead: 0.20, cacheWrite: 2.50 },
};

// Comparison models — real, current API prices per 1 MTok.
// cacheWrite === null means "free / not billed" (OpenAI caches automatically).
export const COMPARISON_MODELS = [
  {
    id: 'claude-sonnet-4-6',
    name: 'Claude Sonnet 4.6',
    vendor: 'Anthropic',
    input: 3,
    output: 15,
    cacheRead: 0.30,
    cacheWrite: 3.75,
    url: 'https://www.anthropic.com/pricing',
  },
  {
    id: 'claude-opus-4-8',
    name: 'Claude Opus 4.8',
    vendor: 'Anthropic',
    input: 5,
    output: 25,
    cacheRead: 0.50,
    cacheWrite: 6.25,
    url: 'https://www.anthropic.com/pricing',
  },
  {
    id: 'gpt-5-5',
    name: 'GPT-5.5',
    vendor: 'OpenAI',
    input: 5,
    output: 30,
    cacheRead: 0.50,
    cacheWrite: null,
    url: 'https://platform.openai.com/docs/pricing',
  },
];

export const PRICING_AS_OF = '2026-06-20';
