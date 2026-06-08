import { fetchPage } from '../crawler/crawler.js';
import { extractPage } from '../crawler/extract.js';
import { buildScopeMatcher, describeScope } from '../crawler/scope.js';
import { loadRobots } from '../crawler/robots.js';
import { discoverFromSitemap, classifyUrl } from '../crawler/sitemap.js';
import { normalizeUrl, canonicalKey, parse } from '../utils/url.js';

const HARD_MAX_PAGES = 1000;
const HARD_MAX_DEPTH = 10;

/**
 * Resolve crawl settings with safe defaults/clamps for a given scope.
 */
export function resolveSettings(scope, settings = {}) {
  const isSingle = scope === 'exact';
  return {
    maxDepth: clamp(num(settings.maxDepth, isSingle ? 0 : 4), 0, HARD_MAX_DEPTH),
    maxPages: clamp(num(settings.maxPages, isSingle ? 1 : 50), 1, HARD_MAX_PAGES),
    concurrency: clamp(num(settings.concurrency, 5), 1, 10),
    timeoutMs: num(settings.timeoutMs, 30000),
    retries: clamp(num(settings.retries, 1), 0, 3),
    includeQuery: settings.includeQuery !== false,
    respectRobots: settings.respectRobots !== false,
    includeNoindex: settings.includeNoindex === true,
    // Seed the crawl from sitemap.xml (finds orphan pages; default on for multi-page).
    useSitemap: isSingle ? false : settings.useSitemap !== false,
    // Include taxonomy/archive sitemaps (category/tag/author). Off = content pages only.
    includeArchives: settings.includeArchives === true,
    // DataForSEO market overrides (optional passthrough; falls back to config defaults)
    locationCode: settings.locationCode ? Number(settings.locationCode) : undefined,
    languageCode: settings.languageCode || undefined,
  };
}

/**
 * Async BFS crawl with concurrency, depth/page limits, dedup, retry,
 * robots awareness, canonical + noindex handling and broken-link tracking.
 *
 * @param {object} o
 * @param {string} o.seedUrl
 * @param {string} o.scope
 * @param {object} o.settings        resolved settings (see resolveSettings)
 * @param {(p:object)=>void} [o.onProgress]  called after each page
 * @param {(page:object, meta:object)=>Promise<void>|void} [o.onPage]  analyze a page as it's crawled (enables bounded memory)
 * @param {{aborted:boolean}} [o.signal]     cooperative cancellation flag
 * @returns {Promise<object>} crawl result
 */
export async function crawlSite({ seedUrl, scope = 'exact', settings, onProgress, onPage, signal }) {
  const seed = normalizeUrl(seedUrl);
  const cfg = settings || resolveSettings(scope);
  const inScope = buildScopeMatcher(seed, scope);
  const robots = cfg.respectRobots ? await loadRobots(seed) : { isAllowed: () => true, rules: { fetched: false } };

  const seen = new Set();                 // canonical keys already queued/visited
  const discoveredInternal = new Set();   // unique in-scope links discovered
  const pages = [];                       // lightweight per-page records (model discarded when onPage is used)
  const brokenLinks = [];                 // { url, status, foundOn }
  const skipped = { robots: 0, noindex: 0, outOfScope: 0 };
  const pageTypeCounts = {}; // { page: n, blog: n, team: n, ... }
  let depthReached = 0;
  let sitemapSeeded = 0;

  const startKey = canonicalKey(seed, { includeQuery: cfg.includeQuery });
  const queue = [{ url: seed, depth: 0, foundOn: null }];
  seen.add(startKey);

  // Seed from sitemap.xml so we reach every published page (incl. orphans).
  if (cfg.useSitemap && scope !== 'exact') {
    try {
      const smUrls = await discoverFromSitemap(seed, robots.rules.sitemaps || [], {
        includeArchives: cfg.includeArchives === true,
      });
      for (const { url: u, type } of smUrls) {
        if (queue.length >= HARD_MAX_PAGES) break;
        if (!inScope(u)) continue;
        const key = canonicalKey(u, { includeQuery: cfg.includeQuery });
        if (seen.has(key)) continue;
        seen.add(key);
        discoveredInternal.add(key);
        queue.push({ url: u, depth: 1, foundOn: 'sitemap.xml', type });
        sitemapSeeded++;
      }
    } catch {
      /* sitemap optional — ignore failures */
    }
  }

  // When the sitemap provides the page list, treat it as authoritative: crawl
  // exactly those URLs and DON'T expand via internal links (avoids picking up
  // pagination, ?query variants and archive pages that aren't in the sitemap).
  const sitemapDriven = cfg.useSitemap && sitemapSeeded > 0;
  // In sitemap-driven mode crawl the whole sitemap (bounded by the hard cap);
  // otherwise honor the user's maxPages for link-discovery crawls.
  const effectiveMaxPages = sitemapDriven
    ? Math.min(HARD_MAX_PAGES, sitemapSeeded + 1)
    : cfg.maxPages;

  let active = 0;
  let index = 0;

  const emit = (extra = {}) =>
    onProgress?.({
      crawled: pages.length,
      queued: queue.length,
      depthReached,
      maxPages: effectiveMaxPages,
      lastUrl: extra.lastUrl,
      lastStatus: extra.lastStatus,
      lastScore: extra.lastScore,
      ...extra,
    });

  async function worker() {
    while (true) {
      if (signal?.aborted) return;
      if (pages.length >= effectiveMaxPages) return;
      if (index >= queue.length) {
        if (active > 0) {
          await delay(40); // wait for in-flight workers to enqueue more
          continue;
        }
        return; // queue drained and nothing in flight
      }
      const item = queue[index++];
      active++;
      try {
        await visit(item);
      } finally {
        active--;
      }
    }
  }

  async function visit({ url, depth, foundOn, type }) {
    if (pages.length >= effectiveMaxPages) return;
    depthReached = Math.max(depthReached, depth);

    if (cfg.respectRobots && !robots.isAllowed(url)) {
      skipped.robots++;
      return;
    }

    const fetched = await fetchWithRetry(url, cfg);
    if (!fetched.ok) {
      brokenLinks.push({ url, status: fetched.status || 0, foundOn });
      emit({ lastUrl: url, lastStatus: fetched.status || 'error' });
      return;
    }

    const page = extractPage(fetched.html, fetched.finalUrl);

    // noindex handling
    const noindex = /noindex/i.test(page.robots || '');
    if (noindex && !cfg.includeNoindex) {
      skipped.noindex++;
      emit({ lastUrl: url, lastStatus: 'noindex' });
      // still mine links so the crawl can reach allowed pages
      enqueueLinks(page, depth, fetched.finalUrl);
      return;
    }

    // Mine links before (optionally) discarding the heavy page model.
    if (depth < cfg.maxDepth) enqueueLinks(page, depth, fetched.finalUrl);

    const pageType = type || classifyUrl(fetched.finalUrl);
    pageTypeCounts[pageType] = (pageTypeCounts[pageType] || 0) + 1;

    const meta = {
      url: fetched.finalUrl,
      depth,
      statusCode: fetched.statusCode,
      renderedWithJs: fetched.renderedWithJs,
      timings: fetched.timings,
      type: pageType,
    };

    if (onPage) {
      // Incremental analysis: hand off the page, then keep only lightweight metadata.
      try {
        await onPage(page, meta);
      } catch {
        /* analysis failure on one page must not abort the crawl */
      }
      pages.push(meta);
    } else {
      pages.push({ ...meta, page });
    }
    emit({ lastUrl: fetched.finalUrl, lastStatus: fetched.statusCode });
  }

  function enqueueLinks(page, depth, fromUrl) {
    for (const link of page.internalLinks || []) {
      // canonical preference: if the page declares a canonical, dedupe to it
      const target = link.href;
      if (!parse(target)) continue;
      if (inScope(target)) discoveredInternal.add(canonicalKey(target, { includeQuery: cfg.includeQuery }));
      else {
        skipped.outOfScope++;
        continue;
      }
      // Sitemap is authoritative — don't expand the crawl via links (still counts above).
      if (sitemapDriven) continue;
      if (pages.length + queue.length - index >= effectiveMaxPages * 3) continue; // queue backpressure
      const key = canonicalKey(target, { includeQuery: cfg.includeQuery });
      if (seen.has(key)) continue;
      seen.add(key);
      queue.push({ url: target, depth: depth + 1, foundOn: fromUrl, type: classifyUrl(target) });
    }
  }

  // Launch the worker pool.
  const workers = Array.from({ length: cfg.concurrency }, () => worker());
  await Promise.all(workers);

  return {
    seedUrl: seed,
    scope,
    scopeDescription: describeScope(seed, scope),
    settings: cfg,
    pages,
    brokenLinks,
    skipped,
    depthReached,
    internalLinksDiscovered: discoveredInternal.size,
    totalDiscovered: seen.size,
    pageTypeCounts,
    robotsFetched: robots.rules.fetched,
    sitemapSeeded,
    sitemapDriven,
    truncated: pages.length >= effectiveMaxPages,
  };
}

async function fetchWithRetry(url, cfg) {
  let lastStatus = 0;
  for (let attempt = 0; attempt <= cfg.retries; attempt++) {
    try {
      const fetched = await fetchPage(url);
      if (fetched.statusCode >= 400) {
        lastStatus = fetched.statusCode;
        if (fetched.statusCode >= 500 && attempt < cfg.retries) {
          await delay(250 * (attempt + 1));
          continue;
        }
        return { ok: false, status: fetched.statusCode };
      }
      return { ok: true, ...fetched };
    } catch (err) {
      lastStatus = 0;
      if (attempt < cfg.retries) await delay(250 * (attempt + 1));
    }
  }
  return { ok: false, status: lastStatus };
}

const num = (v, d) => (v === undefined || v === null || Number.isNaN(Number(v)) ? d : Number(v));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
