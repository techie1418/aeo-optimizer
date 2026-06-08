import crypto from 'node:crypto';
import { fetchPage, normalizeUrl } from './crawler/crawler.js';
import { extractPage } from './crawler/extract.js';
import { runAnalyzers } from './analyzers/index.js';
import { analyzeAiVisibility } from './analyzers/aiVisibility.js';
import { computeScores } from './scoring/scoring.js';
import { aggregateModules, crawlabilityScore } from './scoring/siteScoring.js';
import { generateRecommendations } from './ai/recommendations.js';
import { buildSerpPreview } from './extras/serpPreview.js';
import { crawlSite, resolveSettings } from './services/crawlQueue.js';
import { enrichWithDataForSEO } from './services/dataforseo.js';
import { describeScope } from './crawler/scope.js';
import { saveReport } from './storage/store.js';

/**
 * On-demand content optimization for ONE url. Re-fetches the page and returns
 * section-by-section optimization suggestions WITH optimized content
 * (heading rewrites, snippet answers, FAQs, schema). Does not persist a report.
 * Uses the LLM when a key is configured, otherwise heuristic templates.
 * @param {string} url
 * @param {{ withAI?: boolean }} [opts]
 */
export async function optimizePage(url, opts = {}) {
  const { withAI = true } = opts;
  const normalized = normalizeUrl(url);
  const fetched = await fetchPage(normalized);
  const page = extractPage(fetched.html, fetched.finalUrl);
  const modules = runAnalyzers(page);
  const scores = computeScores(modules);
  const recommendations = await generateRecommendations(page, modules, scores);
  return {
    url: normalized,
    title: page.title,
    metaDescription: page.metaDescription,
    overall: scores.overall,
    serpPreview: buildSerpPreview(page),
    recommendations,
  };
}

/**
 * Single-page pipeline: crawl → extract → analyze → score → AI recs → persist.
 * Kept for the /compare endpoint and any direct single-page use.
 * @param {string} url
 * @param {{ withAI?: boolean }} [opts]
 */
export async function analyzeUrl(url, opts = {}) {
  const { withAI = true } = opts;
  const normalized = normalizeUrl(url);

  const fetched = await fetchPage(normalized);
  const page = extractPage(fetched.html, fetched.finalUrl);

  const modules = runAnalyzers(page);
  const scores = computeScores(modules);

  const [recommendations, dataforseo] = await Promise.all([
    withAI ? generateRecommendations(page, modules, scores) : Promise.resolve(null),
    enrichWithDataForSEO(normalized, {
      locationCode: opts.locationCode,
      languageCode: opts.languageCode,
    }).catch(() => null),
  ]);

  const report = {
    id: crypto.randomUUID(),
    url: normalized,
    scope: 'exact',
    createdAt: new Date().toISOString(),
    crawl: {
      finalUrl: fetched.finalUrl,
      statusCode: fetched.statusCode,
      renderedWithJs: fetched.renderedWithJs,
      timings: fetched.timings,
      fetchedAt: fetched.fetchedAt,
    },
    page: slimPage(page),
    modules,
    scores,
    recommendations,
    dataforseo,
    serpPreview: buildSerpPreview(page),
  };

  await saveReport(report);
  return report;
}

/**
 * Scope-aware site pipeline: crawl N pages → analyze each → aggregate →
 * site-wide scores + crawlability → AI recs (entry page) → persist.
 *
 * @param {object} o
 * @param {string} o.url
 * @param {string} [o.scope]      exact | path | domain | subdomains | full
 * @param {object} [o.settings]   crawl settings (depth, maxPages, …)
 * @param {boolean} [o.withAI]
 * @param {Function} [o.onProgress]
 * @param {object} [o.signal]     cooperative abort flag
 */
export async function analyzeSite({ url, scope = 'exact', settings, withAI = true, onProgress, signal }) {
  const normalized = normalizeUrl(url);
  const resolved = resolveSettings(scope, settings);

  // Analyze each page AS IT'S CRAWLED so the heavy HTML model can be discarded
  // immediately — memory stays flat regardless of how many pages the site has.
  const perPageModules = []; // trimmed module results (no signals) for aggregation
  const pageRecords = [];
  let entryModel = null;     // only the representative (seed) page model is retained
  let entryModules = null;
  let entryMeta = null;

  const onPage = (page, meta) => {
    const mods = runAnalyzers(page);
    const sc = computeScores(mods);
    const trimmed = trimModules(mods); // {key,label,score,status,issues,recommendations} per module
    perPageModules.push(trimmed);

    // Keep the seed (depth 0) as the representative entry page; fall back to the
    // first analyzed page if the seed itself failed to fetch.
    if (meta.depth === 0) {
      entryModel = page; entryModules = mods; entryMeta = meta;
    } else if (!entryModel) {
      entryModel = page; entryModules = mods; entryMeta = meta;
    }

    const topIssue = sc.prioritizedIssues[0];
    const sched = mods.semantic?.signals || {};
    const faqSig = mods.faq?.signals || {};
    const fsSig = mods.featuredSnippet?.signals || {};
    pageRecords.push({
      url: meta.url,
      depth: meta.depth,
      statusCode: meta.statusCode,
      type: meta.type || 'page',
      title: page.title || '',
      overall: sc.overall,
      grade: sc.categories.overall.grade,
      internalLinkCount: page.internalLinkCount,
      hasCanonical: Boolean(page.canonical),
      wordCount: page.wordCount,
      topIssue: topIssue ? topIssue.title : null,
      // Per-factor scores (for the clickable factor → pages drill-down).
      scores: {
        featuredSnippet: mods.featuredSnippet?.score ?? 0,
        aiReadability: mods.aiReadability?.score ?? 0,
        faq: mods.faq?.score ?? 0,
        schema: mods.schema?.score ?? 0,
        voiceSearch: mods.voiceSearch?.score ?? 0,
        eeat: mods.eeat?.score ?? 0,
        semantic: mods.semantic?.score ?? 0,
        internalLinking: mods.internalLinking?.score ?? 0,
      },
      // Compact per-factor evidence shown in the drill-down.
      signals: {
        schemaTypes: (page.schemaTypes || []).slice(0, 12),
        hasFaqSchema: Boolean(faqSig.hasFaqSchema),
        questionCount: (faqSig.domQuestions || 0) + (faqSig.questionHeadings || 0),
        entityCount: sched.uniqueTopics || 0,
        topKeywords: (sched.keywords || []).slice(0, 6).map((k) => k.term),
        conciseAnswers: fsSig.conciseAnswers || 0,
        wordCount: page.wordCount,
      },
      // Full per-module breakdown (issues + fixes) for this page's own report.
      modules: trimmed,
      prioritizedIssues: sc.prioritizedIssues.slice(0, 20),
    });
  };

  const crawl = await crawlSite({ seedUrl: normalized, scope, settings: resolved, onProgress, onPage, signal });
  if (!pageRecords.length || !entryModel) {
    throw new Error('No crawlable pages found for this URL/scope (all fetches failed or were blocked).');
  }

  const single = pageRecords.length === 1;

  // Site-wide module set + scores.
  let modules;
  if (single) {
    modules = entryModules;
  } else {
    modules = aggregateModules(perPageModules);
    // Aggregated modules carry site-wide scores/issues but lose per-page signals.
    // Re-attach the entry (home) page's real signals so the AI-Insights digest
    // (schema types, entities, readability, etc.) reflects actual page data.
    for (const key of Object.keys(modules)) {
      if (entryModules[key]?.signals) modules[key].signals = entryModules[key].signals;
    }
    // Recompute the AI-visibility meta-module from the aggregated scores.
    modules.aiVisibility = analyzeAiVisibility(entryModel, modules);
  }
  const scores = computeScores(modules);

  // Crawlability + inject site-level categories.
  const crawlability = crawlabilityScore(crawl, pageRecords);
  scores.categories.crawlability = {
    label: 'Crawlability',
    score: crawlability.score,
    status: crawlability.status,
    grade: gradeOf(crawlability.score),
  };
  scores.categories.internalLinking = scores.categories.internalLinking || {
    label: 'Internal Linking',
    score: modules.internalLinking?.score ?? 0,
    status: modules.internalLinking?.status ?? 'critical',
    grade: gradeOf(modules.internalLinking?.score ?? 0),
  };
  // Fold crawlability issues into the prioritized list.
  scores.prioritizedIssues = [
    ...crawlability.issues.map((i) => ({ ...i, module: 'Crawlability', moduleKey: 'crawlability' })),
    ...scores.prioritizedIssues,
  ];

  // Rank pages.
  const byScore = [...pageRecords].sort((a, b) => b.overall - a.overall);
  const topPages = byScore.slice(0, 5);
  const weakestPages = byScore.slice(-5).reverse();

  const [recommendations, dataforseo] = await Promise.all([
    withAI ? generateRecommendations(entryModel, modules, scores) : Promise.resolve(null),
    enrichWithDataForSEO(normalized, {
      locationCode: resolved.locationCode,
      languageCode: resolved.languageCode,
    }).catch(() => null),
  ]);

  const report = {
    id: crypto.randomUUID(),
    url: normalized,
    scope,
    createdAt: new Date().toISOString(),
    crawl: {
      finalUrl: entryMeta?.url || entryModel.url,
      statusCode: entryMeta?.statusCode || 200,
      renderedWithJs: entryMeta?.renderedWithJs || false,
      timings: entryMeta?.timings || {},
      fetchedAt: new Date().toISOString(),
    },
    page: slimPage(entryModel),
    modules,
    scores,
    recommendations,
    dataforseo,
    serpPreview: buildSerpPreview(entryModel),

    // --- multi-page extras ---
    site: {
      scope,
      scopeDescription: crawl.scopeDescription || describeScope(normalized, scope),
      settings: resolved,
      siteWideScore: scores.overall,
      crawlability,
      pagesCrawled: pageRecords.length,
      depthReached: crawl.depthReached,
      internalLinksDiscovered: crawl.internalLinksDiscovered,
      totalDiscovered: crawl.totalDiscovered,
      brokenLinks: crawl.brokenLinks.slice(0, 50),
      brokenLinkCount: crawl.brokenLinks.length,
      skipped: crawl.skipped,
      robotsFetched: crawl.robotsFetched,
      sitemapSeeded: crawl.sitemapSeeded || 0,
      sitemapDriven: Boolean(crawl.sitemapDriven),
      truncated: crawl.truncated,
      // Page-type breakdown (e.g. { page: 43, blog: 29, team: 21 }).
      pageTypes: crawl.pageTypeCounts || {},
      topPages,
      weakestPages,
      crawledUrls: pageRecords.map((p) => ({
        url: p.url, depth: p.depth, overall: p.overall, statusCode: p.statusCode, type: p.type,
      })),
      // Full per-page detail powering the clickable factor → pages drill-down,
      // and the per-page report (issues + fixes) shown when a page is clicked.
      pages: pageRecords.map((p) => ({
        url: p.url, title: p.title, type: p.type, depth: p.depth,
        overall: p.overall, grade: p.grade, scores: p.scores, signals: p.signals,
        modules: p.modules, prioritizedIssues: p.prioritizedIssues,
      })),
    },
  };

  await saveReport(report);
  return report;
}

function gradeOf(score) {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 55) return 'D';
  return 'F';
}

/**
 * Strip the bulky `signals` from per-page module results before aggregation.
 * Aggregation only needs scores/issues/recommendations, so dropping signals
 * keeps memory flat across very large crawls.
 */
function trimModules(mods) {
  const out = {};
  for (const [k, m] of Object.entries(mods)) {
    out[k] = {
      key: m.key,
      label: m.label,
      score: m.score,
      weight: m.weight,
      status: m.status,
      summary: m.summary,
      issues: m.issues,
      recommendations: m.recommendations,
    };
  }
  return out;
}

/** Remove heavy fields the dashboard doesn't need to keep payloads lean. */
function slimPage(page) {
  const { bodyText, links, paragraphs, ...rest } = page;
  return {
    ...rest,
    bodyExcerpt: bodyText.slice(0, 600),
    paragraphSample: paragraphs.slice(0, 3),
  };
}
