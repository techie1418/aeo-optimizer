import { config, hasAIKey } from '../config.js';

/**
 * Provider-agnostic chat interface. Lazily imports whichever SDK is active so
 * the unused one never needs to load. Returns parsed JSON when `json` is true.
 *
 * @param {object} o
 * @param {string} o.system   system prompt
 * @param {string} o.user     user prompt
 * @param {boolean} [o.json]  request/parse a JSON object response
 * @param {number} [o.maxTokens]
 * @returns {Promise<string|object|null>} null when no key is configured
 */
export async function chat({ system, user, json = false, maxTokens = 1500 }) {
  if (!hasAIKey()) return null;
  const provider = config.ai.provider;
  const raw =
    provider === 'openai'
      ? await callOpenAI({ system, user, json, maxTokens })
      : await callAnthropic({ system, user, json, maxTokens });

  if (!json) return raw;
  return safeParseJson(raw);
}

export function aiStatus() {
  return {
    provider: config.ai.provider,
    enabled: hasAIKey(),
    model:
      config.ai.provider === 'openai'
        ? config.ai.openai.model
        : config.ai.anthropic.model,
  };
}

async function callAnthropic({ system, user, json, maxTokens }) {
  const { default: Anthropic } = await import('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: config.ai.anthropic.apiKey });
  const sys = json
    ? `${system}\n\nRespond with a single valid JSON object and nothing else.`
    : system;
  const res = await client.messages.create({
    model: config.ai.anthropic.model,
    max_tokens: maxTokens,
    system: sys,
    messages: [{ role: 'user', content: user }],
  });
  return res.content
    .filter((b) => b.type === 'text')
    .map((b) => b.text)
    .join('\n');
}

async function callOpenAI({ system, user, json, maxTokens }) {
  const { default: OpenAI } = await import('openai');
  const client = new OpenAI({ apiKey: config.ai.openai.apiKey });
  const res = await client.chat.completions.create({
    model: config.ai.openai.model,
    max_tokens: maxTokens,
    response_format: json ? { type: 'json_object' } : undefined,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  });
  return res.choices[0]?.message?.content || '';
}

function safeParseJson(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    // Tolerate fenced or prefixed output by extracting the first {...} block.
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return null;
      }
    }
    return null;
  }
}
