import { statusFor } from '../analyzers/helpers.js';

/**
 * Aggregate per-page analyzer results into a single site-wide module map.
 * Scores are averaged; issues are merged by title (with occurrence counts);
 * recommendations are de-duplicated.
 *
 * @param {Array<Record<string, object>>} perPageModules
 */
export function aggregateModules(perPageModules) {
  const keys = new Set();
  perPageModules.forEach((m) => Object.keys(m).forEach((k) => keys.add(k)));

  const aggregated = {};
  for (const key of keys) {
    const entries = perPageModules.map((m) => m[key]).filter(Boolean);
    if (!entries.length) continue;

    const avg = Math.round(entries.reduce((a, e) => a + e.score, 0) / entries.length);
    const label = entries[0].label;
    const weight = entries[0].weight;

    // merge issues by title, count how many pages hit them
    const issueMap = new Map();
    for (const e of entries) {
      for (const iss of e.issues || []) {
        const prev = issueMap.get(iss.title);
        if (prev) prev.pages += 1;
        else issueMap.set(iss.title, { ...iss, pages: 1 });
      }
    }
    const issues = [...issueMap.values()]
      .sort((a, b) => b.pages - a.pages)
      .map((i) => ({
        ...i,
        detail:
          perPageModules.length > 1
            ? `${i.detail} (affects ${i.pages}/${entries.length} pages)`
            : i.detail,
      }));

    const recommendations = [
      ...new Set(entries.flatMap((e) => e.recommendations || [])),
    ].slice(0, 8);

    aggregated[key] = {
      key,
      label,
      score: avg,
      weight,
      status: statusFor(avg),
      summary:
        perPageModules.length > 1
          ? `Average ${avg}/100 across ${entries.length} pages.`
          : entries[0].summary,
      signals: { aggregated: true, pages: entries.length, perPageScores: entries.map((e) => e.score) },
      issues,
      recommendations,
    };
  }
  return aggregated;
}

/**
 * Crawlability score from structural signals across the crawl.
 * @param {object} crawl  result from crawlSite
 * @param {Array<object>} pageRecords  per-page summary records
 */
export function crawlabilityScore(crawl, pageRecords) {
  let score = 100;
  const issues = [];
  const recs = [];

  const pageCount = pageRecords.length || 1;
  const totalLinks = crawl.internalLinksDiscovered || 0;

  // Broken links penalty
  const broken = crawl.brokenLinks.length;
  const brokenRatio = totalLinks ? broken / Math.max(totalLinks, pageCount) : 0;
  if (broken > 0) {
    const penalty = Math.min(35, Math.round(brokenRatio * 100) + broken);
    score -= penalty;
    issues.push({
      title: `${broken} broken link(s)`,
      detail: 'Broken internal links waste crawl budget and break user/AI navigation.',
      priority: broken > 3 ? 'high' : 'medium',
    });
    recs.push('Fix or remove broken internal links.');
  }

  // robots.txt blocking large parts
  if (crawl.skipped.robots > 0) {
    score -= Math.min(15, crawl.skipped.robots);
    recs.push(`${crawl.skipped.robots} URL(s) blocked by robots.txt — confirm that's intended.`);
  }

  // noindex coverage
  if (crawl.skipped.noindex > 0) {
    recs.push(`${crawl.skipped.noindex} page(s) are noindex and excluded from indexing.`);
  }

  // internal link density (orphan risk)
  const avgLinksPerPage = pageRecords.length
    ? pageRecords.reduce((a, p) => a + (p.internalLinkCount || 0), 0) / pageRecords.length
    : 0;
  if (pageRecords.length > 1 && avgLinksPerPage < 2) {
    score -= 15;
    issues.push({
      title: 'Sparse internal linking',
      detail: `~${avgLinksPerPage.toFixed(1)} internal links/page. Pages may be poorly connected (orphan risk).`,
      priority: 'medium',
    });
    recs.push('Add more contextual internal links between related pages.');
  }

  // canonical coverage
  const withCanonical = pageRecords.filter((p) => p.hasCanonical).length;
  if (pageRecords.length > 1 && withCanonical / pageRecords.length < 0.5) {
    score -= 10;
    recs.push('Add canonical tags to reduce duplicate-content ambiguity.');
  }

  // depth
  if (crawl.depthReached >= 5) {
    score -= 8;
    recs.push('Some pages are deep in the structure (5+ clicks). Flatten key content.');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  return {
    key: 'crawlability',
    label: 'Crawlability',
    score,
    status: statusFor(score),
    summary: `${pageCount} page(s) crawled, ${broken} broken link(s), depth ${crawl.depthReached}, ${totalLinks} internal links discovered.`,
    signals: {
      pagesCrawled: pageCount,
      brokenLinks: broken,
      depthReached: crawl.depthReached,
      internalLinksDiscovered: totalLinks,
      avgLinksPerPage: Number(avgLinksPerPage.toFixed(1)),
      robotsBlocked: crawl.skipped.robots,
      noindexPages: crawl.skipped.noindex,
    },
    issues,
    recommendations: [...new Set(recs)],
  };
}
