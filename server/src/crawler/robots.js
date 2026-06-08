import axios from 'axios';
import { config } from '../config.js';
import { parse } from '../utils/url.js';

/**
 * Minimal robots.txt fetcher + matcher (for User-agent: * rules).
 * Cached per-origin for the duration of a crawl.
 */
export async function loadRobots(seedUrl) {
  const u = parse(seedUrl);
  const origin = u ? u.origin : '';
  const rules = { allow: [], disallow: [], sitemaps: [], fetched: false };
  if (!origin) return makeChecker(rules);

  try {
    const res = await axios.get(`${origin}/robots.txt`, {
      timeout: 8000,
      headers: { 'User-Agent': config.crawler.userAgent },
      validateStatus: () => true,
    });
    if (res.status === 200 && typeof res.data === 'string') {
      parseRobots(res.data, rules);
      rules.fetched = true;
    }
  } catch {
    /* no robots.txt — allow everything */
  }
  return makeChecker(rules);
}

function parseRobots(text, rules) {
  let appliesToStar = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, '').trim();
    if (!line) continue;
    const idx = line.indexOf(':');
    if (idx === -1) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();

    if (field === 'user-agent') {
      appliesToStar = value === '*';
    } else if (field === 'sitemap') {
      rules.sitemaps.push(value);
    } else if (appliesToStar && field === 'disallow' && value) {
      rules.disallow.push(value);
    } else if (appliesToStar && field === 'allow' && value) {
      rules.allow.push(value);
    }
  }
}

function makeChecker(rules) {
  return {
    rules,
    /** Longest-match wins: an Allow that's more specific than a Disallow permits the URL. */
    isAllowed(url) {
      const u = parse(url);
      if (!u) return false;
      const path = u.pathname + u.search;
      const matchLen = (patterns) =>
        patterns.reduce((best, p) => (matchesPattern(path, p) ? Math.max(best, p.length) : best), -1);
      const dis = matchLen(rules.disallow);
      const alw = matchLen(rules.allow);
      if (dis === -1) return true;
      return alw >= dis; // allow ties/over-specific allow
    },
  };
}

function matchesPattern(path, pattern) {
  // Support the `*` wildcard and `$` end-anchor used in robots.txt.
  const end = pattern.endsWith('$');
  const body = end ? pattern.slice(0, -1) : pattern;
  const re = new RegExp(
    '^' + body.split('*').map(escapeRe).join('.*') + (end ? '$' : '')
  );
  return re.test(path);
}

function escapeRe(s) {
  return s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
}
