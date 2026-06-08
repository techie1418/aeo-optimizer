import { result, issue, PRIORITY } from './helpers.js';

const GENERIC_ANCHORS = new Set([
  'click here', 'here', 'read more', 'learn more', 'more', 'this', 'link',
  'this page', 'continue', 'see more', 'details',
]);

/**
 * Module 9 — Internal Linking Analysis.
 * Anchor quality, link volume/distribution, and descriptive (vs generic) anchors.
 */
export function analyzeInternalLinking(page) {
  let score = 0;
  const issues = [];
  const recs = [];

  const internal = page.internalLinks;
  const count = internal.length;

  // Volume relative to content length
  const per1000Words = page.wordCount ? (count / page.wordCount) * 1000 : count;
  if (count >= 3 && count <= 150) score += 25;
  else if (count > 0) score += 12;
  else {
    issues.push(
      issue('No internal links', 'Internal links pass topical context and prevent orphan pages.', PRIORITY.HIGH)
    );
    recs.push('Add contextual internal links to related pages.');
  }

  if (per1000Words >= 2 && per1000Words <= 25) score += 20;
  else if (per1000Words > 25) {
    issues.push(issue('Too many internal links', 'Excessive links dilute relevance and crawl signals.', PRIORITY.LOW));
  }

  // Anchor quality
  const genericAnchors = internal.filter((l) =>
    GENERIC_ANCHORS.has(l.anchor.trim().toLowerCase()) || l.anchor.trim().length === 0
  ).length;
  const descriptiveRatio = count ? 1 - genericAnchors / count : 0;
  if (descriptiveRatio >= 0.85) score += 30;
  else if (descriptiveRatio >= 0.6) score += 18;
  else {
    issues.push(
      issue('Generic anchor text', `${genericAnchors} link(s) use vague anchors like "click here".`, PRIORITY.MEDIUM)
    );
    recs.push('Use descriptive, keyword-relevant anchor text instead of "click here"/"read more".');
  }

  // Anchor diversity (avoid every link using the same text)
  const uniqueAnchors = new Set(internal.map((l) => l.anchor.trim().toLowerCase())).size;
  if (count && uniqueAnchors / count >= 0.6) score += 15;

  // Reasonable external linking too
  if (page.externalLinkCount >= 1) score += 10;
  else recs.push('Add a few outbound links to authoritative sources (helps context + trust).');

  return result({
    key: 'internalLinking',
    label: 'Internal Linking',
    score,
    weight: 0.8,
    summary: `${count} internal link(s), ${Math.round(descriptiveRatio * 100)}% descriptive anchors, ${page.externalLinkCount} external.`,
    signals: {
      internalLinkCount: count,
      externalLinkCount: page.externalLinkCount,
      genericAnchors,
      descriptiveRatio: Number(descriptiveRatio.toFixed(2)),
      uniqueAnchors,
      per1000Words: Number(per1000Words.toFixed(1)),
    },
    issues,
    recommendations: recs,
  });
}
