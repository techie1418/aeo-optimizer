import { result, issue, PRIORITY } from './helpers.js';

const RECOMMENDED_PROPS = {
  Article: ['headline', 'author', 'datePublished', 'image'],
  FAQPage: ['mainEntity'],
  Organization: ['name', 'url', 'logo'],
  BreadcrumbList: ['itemListElement'],
  HowTo: ['name', 'step'],
  LocalBusiness: ['name', 'address', 'telephone'],
  Product: ['name', 'image', 'offers'],
  WebSite: ['name', 'url'],
};

const VALUABLE_TYPES = Object.keys(RECOMMENDED_PROPS);

/**
 * Module 5 — Schema Markup Analyzer.
 * Validates JSON-LD: detects parse errors, flags missing recommended properties,
 * and rewards rich-result-eligible types.
 */
export function analyzeSchema(page) {
  let score = 0;
  const issues = [];
  const recs = [];
  const warnings = [];

  const parseErrors = page.jsonLd.filter((n) => n && n.__parseError);
  const valid = page.jsonLd.filter((n) => n && !n.__parseError);

  if (parseErrors.length) {
    issues.push(
      issue(
        'Invalid JSON-LD',
        `${parseErrors.length} JSON-LD block(s) failed to parse and will be ignored by search engines.`,
        PRIORITY.HIGH
      )
    );
    recs.push('Fix malformed JSON-LD (validate with Google Rich Results Test).');
  }

  // Any structured data at all
  if (valid.length || page.microdataTypes.length) score += 25;
  else {
    issues.push(
      issue(
        'No structured data',
        'No JSON-LD or microdata found. Schema is foundational for rich results and AI grounding.',
        PRIORITY.HIGH
      )
    );
    recs.push('Add JSON-LD structured data (start with Organization + WebSite + the page’s primary type).');
  }

  // Reward valuable types (capped)
  const presentValuable = page.schemaTypes.filter((t) => VALUABLE_TYPES.includes(t));
  score += Math.min(presentValuable.length * 12, 40);

  // Property completeness check
  for (const node of valid) {
    const types = node['@type'] ? [].concat(node['@type']) : [];
    for (const t of types) {
      const recommended = RECOMMENDED_PROPS[t];
      if (!recommended) continue;
      const missing = recommended.filter((p) => node[p] === undefined);
      if (missing.length) {
        warnings.push(`${t} is missing: ${missing.join(', ')}`);
      }
    }
  }
  if (warnings.length === 0 && presentValuable.length) score += 20;
  else if (warnings.length) {
    issues.push(
      issue(
        'Incomplete schema properties',
        warnings.slice(0, 6).join('; '),
        PRIORITY.MEDIUM
      )
    );
    recs.push('Fill in recommended properties so the markup is rich-result eligible.');
  }

  // Suggest high-value missing types
  if (!page.schemaTypes.some((t) => /FAQPage/i.test(t)) && page.faqCandidates.length) {
    recs.push('You have visible FAQ content but no FAQPage schema — add it.');
  }
  if (!presentValuable.includes('Organization')) {
    recs.push('Add Organization schema to establish brand identity for AI engines.');
  }

  const richResultEligible = presentValuable.length > 0 && parseErrors.length === 0;

  return result({
    key: 'schema',
    label: 'Schema Markup',
    score,
    weight: 1.0,
    summary: `${valid.length} valid block(s), types: ${
      page.schemaTypes.join(', ') || 'none'
    }. ${warnings.length} warning(s).`,
    signals: {
      types: page.schemaTypes,
      microdataTypes: page.microdataTypes,
      validBlocks: valid.length,
      parseErrors: parseErrors.length,
      warnings,
      richResultEligible,
    },
    issues,
    recommendations: recs,
  });
}
