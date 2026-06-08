/**
 * Extra feature — SERP snippet preview + search-intent classification.
 * Produces the data a Google-result preview card and intent badge need.
 */
export function buildSerpPreview(page) {
  const title = truncate(page.title || page.headings.h1[0] || page.url, 60);
  const description = truncate(
    page.metaDescription || page.bodyExcerpt || page.paragraphSample?.[0] || '',
    160
  );
  const displayUrl = breadcrumbUrl(page.url);

  return {
    title,
    titleTruncated: (page.title || '').length > 60,
    description,
    descriptionMissing: !page.metaDescription,
    displayUrl,
    intent: classifyIntent(page),
  };
}

function classifyIntent(page) {
  const hay = `${page.title} ${page.headings.h1.join(' ')} ${page.headings.h2.join(' ')}`.toLowerCase();
  const checks = [
    { intent: 'transactional', re: /\b(buy|price|pricing|order|shop|deal|discount|coupon|checkout|sale)\b/ },
    { intent: 'commercial', re: /\b(best|top|review|compare|vs|alternative|cheapest)\b/ },
    { intent: 'informational', re: /\b(how|what|why|guide|tutorial|tips|learn|examples?)\b/ },
    { intent: 'navigational', re: /\b(login|sign in|download|contact|about|home)\b/ },
  ];
  const matched = checks.find((c) => c.re.test(hay));
  return matched ? matched.intent : 'informational';
}

function breadcrumbUrl(url) {
  try {
    const u = new URL(url);
    const parts = u.pathname.split('/').filter(Boolean).slice(0, 3);
    return [u.hostname, ...parts].join(' › ');
  } catch {
    return url;
  }
}

function truncate(str, n) {
  const s = String(str || '').trim();
  return s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s;
}
