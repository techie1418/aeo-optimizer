import axios from 'axios';
import { config } from '../config.js';
import { normalizeUrl } from '../utils/url.js';

// Re-export so existing importers (pipeline.js) keep working.
export { normalizeUrl };

let puppeteerModule = null; // lazy-loaded only when needed

/**
 * Fetch raw HTML for a URL.
 * Strategy: fast static fetch with axios first. If the page looks
 * client-rendered (little body text, lots of script) and Puppeteer is
 * enabled, re-fetch with a headless browser so JS-rendered content is captured.
 *
 * @param {string} url
 * @returns {Promise<{ html: string, finalUrl: string, statusCode: number,
 *   renderedWithJs: boolean, fetchedAt: string, timings: object, headers: object }>}
 */
export async function fetchPage(url) {
  const startedAt = Date.now();
  const normalized = normalizeUrl(url);

  let html = '';
  let finalUrl = normalized;
  let statusCode = 0;
  let headers = {};
  let staticMs = 0;

  // 1) Static fetch
  try {
    const t0 = Date.now();
    const res = await axios.get(normalized, {
      timeout: config.crawler.timeoutMs,
      maxRedirects: 5,
      headers: {
        'User-Agent': config.crawler.userAgent,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      validateStatus: () => true,
    });
    staticMs = Date.now() - t0;
    html = typeof res.data === 'string' ? res.data : '';
    statusCode = res.status;
    headers = res.headers || {};
    finalUrl = res.request?.res?.responseUrl || normalized;
  } catch (err) {
    if (!config.crawler.usePuppeteer) {
      throw new Error(`Failed to fetch ${normalized}: ${err.message}`);
    }
  }

  // 2) Decide whether JS rendering is needed
  let renderedWithJs = false;
  let renderMs = 0;
  const needsJs = looksClientRendered(html);

  if (config.crawler.usePuppeteer && (needsJs || statusCode === 0)) {
    try {
      const t0 = Date.now();
      const rendered = await fetchWithPuppeteer(normalized);
      renderMs = Date.now() - t0;
      if (rendered.html && rendered.html.length > html.length) {
        html = rendered.html;
        finalUrl = rendered.finalUrl || finalUrl;
        statusCode = rendered.statusCode || statusCode;
        renderedWithJs = true;
      }
    } catch {
      // Puppeteer failed (e.g. Chromium not installed) — fall back to static html.
    }
  }

  if (!html) {
    throw new Error(`No HTML retrieved for ${normalized} (status ${statusCode}).`);
  }

  return {
    html,
    finalUrl,
    statusCode: statusCode || 200,
    renderedWithJs,
    fetchedAt: new Date(startedAt).toISOString(),
    headers,
    timings: { staticMs, renderMs, totalMs: Date.now() - startedAt },
  };
}

/** Heuristic: does the HTML look like an empty SPA shell needing JS? */
function looksClientRendered(html) {
  if (!html) return true;
  const textApprox = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const scriptCount = (html.match(/<script/gi) || []).length;
  const hasRoot = /id=["'](root|app|__next)["']/.test(html);
  return textApprox.length < 600 && (scriptCount > 3 || hasRoot);
}

async function fetchWithPuppeteer(url) {
  if (!puppeteerModule) {
    puppeteerModule = (await import('puppeteer')).default;
  }
  const browser = await puppeteerModule.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent(config.crawler.userAgent);
    const response = await page.goto(url, {
      waitUntil: 'networkidle2',
      timeout: config.crawler.timeoutMs,
    });
    const html = await page.content();
    return {
      html,
      finalUrl: page.url(),
      statusCode: response ? response.status() : 0,
    };
  } finally {
    await browser.close();
  }
}

