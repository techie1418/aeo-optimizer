import axios from 'axios';
import { config } from '../config.js';
import { parse } from '../utils/url.js';

const MAX_SITEMAPS = 30;   // how many sitemap files to fetch (incl. nested)
const MAX_URLS = 5000;     // hard cap on URLs returned

// Archive/listing child-sitemaps (Yoast/RankMath naming). These are taxonomy
// pages, not real content, so they're skipped by default.
const ARCHIVE_SITEMAP_RE = /(category|categories|tag|tags|post_tag|author|date)[-_]?sitemap/i;

/**
 * Discover page URLs from a site's sitemap(s). Handles sitemap-index files
 * (nested sitemaps) and plain urlsets. Fully fail-safe: returns whatever it can
 * find, or [] on any error.
 *
 * @param {string} seedUrl
 * @param {string[]} [robotsSitemaps]  sitemap URLs declared in robots.txt
 * @param {{ includeArchives?: boolean }} [opts]
 * @returns {Promise<Array<{url:string, type:string}>>} unique URLs with content type
 */
export async function discoverFromSitemap(seedUrl, robotsSitemaps = [], opts = {}) {
  const includeArchives = opts.includeArchives === true;
  const u = parse(seedUrl);
  if (!u) return [];
  const origin = u.origin;

  // Candidate entry points: robots.txt sitemaps first, then common defaults.
  const candidates = [
    ...robotsSitemaps,
    `${origin}/sitemap.xml`,
    `${origin}/sitemap_index.xml`,
    `${origin}/sitemap-index.xml`,
  ];

  const seenSitemaps = new Set();
  const pageTypes = new Map(); // url -> type
  const queue = [...new Set(candidates)];
  let fetched = 0;

  while (queue.length && fetched < MAX_SITEMAPS && pageTypes.size < MAX_URLS) {
    const sm = queue.shift();
    if (!sm || seenSitemaps.has(sm)) continue;
    seenSitemaps.add(sm);

    const xml = await fetchText(sm);
    if (!xml) continue;
    fetched++;

    const isIndex = /<sitemapindex[\s>]/i.test(xml);
    const locs = extractLocs(xml);
    if (isIndex) {
      for (const child of locs) {
        if (!includeArchives && ARCHIVE_SITEMAP_RE.test(child)) continue; // skip taxonomy archives
        if (!seenSitemaps.has(child) && queue.length + seenSitemaps.size < MAX_SITEMAPS * 2) {
          queue.push(child);
        }
      }
    } else {
      // Type comes from the child sitemap's name; refine generic ones by URL path.
      const smType = sitemapType(sm);
      for (const loc of locs) {
        if (!pageTypes.has(loc)) {
          pageTypes.set(loc, smType === 'page' ? classifyUrl(loc) : smType);
        }
        if (pageTypes.size >= MAX_URLS) break;
      }
    }
  }

  return [...pageTypes.entries()].map(([url, type]) => ({ url, type }));
}

/** Derive a content type from a child-sitemap filename (Yoast/RankMath conventions). */
export function sitemapType(sitemapUrl) {
  const n = String(sitemapUrl).toLowerCase();
  if (/post[-_]?sitemap|\/posts?[-_]|blog[-_]?sitemap/.test(n)) return 'blog';
  if (/page[-_]?sitemap|\/pages?[-_]/.test(n)) return 'page';
  if (/product[-_]?sitemap|\/products?[-_]/.test(n)) return 'product';
  if (/team[s]?[-_]?sitemap/.test(n)) return 'team';
  if (/portfolio|project[s]?[-_]?sitemap/.test(n)) return 'portfolio';
  if (/(category|categories|tag|tags|post_tag|author|date)/.test(n)) return 'archive';
  return 'page';
}

/** Heuristic content type from a URL path (used when the sitemap is generic). */
export function classifyUrl(url) {
  let path = '';
  try { path = new URL(url).pathname.toLowerCase(); } catch { path = String(url).toLowerCase(); }
  if (/\/(blog|news|article|articles|post|posts|insights?|stories)\//.test(path)) return 'blog';
  if (/\/(category|tag|author|archives?)\//.test(path)) return 'archive';
  if (/\/(product|shop|store)\//.test(path)) return 'product';
  if (/\/(team|teams|people|staff)\//.test(path)) return 'team';
  return 'page';
}

async function fetchText(url, attempts = 3) {
  // Retry with backoff so a single slow/aborted sitemap fetch doesn't silently
  // drop a whole section of pages (keeps the page count consistent run-to-run).
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await axios.get(url, {
        timeout: 20000,
        maxRedirects: 5,
        responseType: 'text',
        headers: { 'User-Agent': config.crawler.userAgent, Accept: 'application/xml,text/xml,*/*' },
        validateStatus: () => true,
      });
      if (res.status === 200 && typeof res.data === 'string') return res.data;
      if (res.status >= 400 && res.status < 500) return null; // genuine 4xx — don't retry
    } catch {
      /* network/timeout — retry */
    }
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 400 * (i + 1)));
  }
  return null;
}

/** Extract <loc> values from sitemap XML (tolerant of namespaces/whitespace). */
function extractLocs(xml) {
  const out = [];
  const re = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let m;
  while ((m = re.exec(xml)) !== null) {
    const url = decodeEntities(m[1].trim());
    if (/^https?:\/\//i.test(url)) out.push(url);
  }
  return out;
}

function decodeEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}
