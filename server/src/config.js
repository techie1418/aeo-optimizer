import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');

const bool = (v, fallback = false) => {
  if (v === undefined) return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(v).toLowerCase());
};

export const config = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),

  ai: {
    provider: (process.env.AI_PROVIDER || 'anthropic').toLowerCase(),
    anthropic: {
      apiKey: process.env.ANTHROPIC_API_KEY || '',
      model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY || '',
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    },
  },

  crawler: {
    usePuppeteer: bool(process.env.USE_PUPPETEER, true),
    timeoutMs: Number(process.env.CRAWL_TIMEOUT_MS) || 30000,
    // Use a real browser UA by default so sites don't 403-block the audit
    // (same approach as Lighthouse/PageSpeed). Override via CRAWL_USER_AGENT.
    userAgent:
      process.env.CRAWL_USER_AGENT ||
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  },

  storage: {
    reportsDir: path.resolve(serverRoot, process.env.REPORTS_DIR || './data/reports'),
  },

  app: {
    // If set, the whole app requires this password (protects your API credits).
    password: process.env.APP_PASSWORD || '',
    sessionSecret: process.env.SESSION_SECRET || 'aeo-dev-secret-change-me',
  },

  dataforseo: {
    login: process.env.DATAFORSEO_LOGIN || '',
    password: process.env.DATAFORSEO_PASSWORD || '',
    locationCode: Number(process.env.DATAFORSEO_LOCATION_CODE) || 2840, // US
    languageCode: process.env.DATAFORSEO_LANGUAGE_CODE || 'en',
  },
};

/** Returns true if DataForSEO credentials are configured. */
export function hasDataForSEO() {
  return Boolean(config.dataforseo.login && config.dataforseo.password);
}

/** True if a password gate is enabled. */
export function authRequired() {
  return Boolean(config.app.password);
}

/** Returns true if an AI key is configured for the active provider. */
export function hasAIKey() {
  const p = config.ai.provider;
  if (p === 'openai') return Boolean(config.ai.openai.apiKey);
  return Boolean(config.ai.anthropic.apiKey);
}
