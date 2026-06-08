import { result, issue, PRIORITY } from './helpers.js';
import { extractKeywords, extractNounPhrases, extractEntities } from '../nlp/nlp.js';

/**
 * Module 8 — Semantic SEO Analysis.
 * Extracts entities, keyword clusters and topic coverage to estimate topical authority.
 */
export function analyzeSemantic(page) {
  let score = 0;
  const issues = [];
  const recs = [];

  const keywords = extractKeywords(page.bodyText, 20);
  const nounPhrases = extractNounPhrases(page.bodyText, 25);
  const entities = extractEntities(page.bodyText);
  const uniqueTopics = new Set([
    ...keywords.map((k) => k.term),
    ...nounPhrases.map((n) => n.phrase),
  ]).size;

  // Topic breadth
  if (uniqueTopics >= 25) score += 25;
  else if (uniqueTopics >= 12) score += 15;
  else {
    issues.push(
      issue('Narrow topic coverage', 'Few distinct concepts detected — limited topical breadth.', PRIORITY.MEDIUM)
    );
    recs.push('Cover related subtopics and entities to build topical depth.');
  }

  // Keyword focus (a clear primary term without keyword stuffing)
  const top = keywords[0];
  if (top && top.density >= 0.5 && top.density <= 3.5) score += 20;
  else if (top && top.density > 3.5) {
    issues.push(
      issue('Possible keyword stuffing', `"${top.term}" density is ${top.density}%. Keep primary terms under ~3%.`, PRIORITY.MEDIUM)
    );
    recs.push('Reduce repetition; use synonyms and related entities instead.');
  } else {
    recs.push('Establish a clear primary topic (target ~1–2% density for the main term).');
  }

  // Entity grounding
  const entityTotal = entities.people.length + entities.places.length + entities.organizations.length + entities.topics.length;
  if (entityTotal >= 10) score += 25;
  else if (entityTotal >= 4) score += 15;
  else {
    recs.push('Name more concrete entities to strengthen semantic grounding.');
  }

  // Title/heading alignment with body (does the page stay on-topic?)
  const titleTerms = (page.title || '').toLowerCase();
  const aligned = keywords.slice(0, 5).filter((k) => titleTerms.includes(k.term)).length;
  if (aligned >= 1) score += 15;
  else {
    issues.push(
      issue('Title/content mismatch', 'The page title shares few top terms with the body — weak topical signal.', PRIORITY.LOW)
    );
    recs.push('Ensure the title reflects the dominant body topic.');
  }

  // Depth bonus
  if (page.wordCount >= 1200) score += 15;

  // Suggest missing subtopics (lightweight gap surfacing)
  const missingSubtopics = nounPhrases
    .filter((n) => !titleTerms.includes(n.phrase))
    .slice(0, 8)
    .map((n) => n.phrase);

  return result({
    key: 'semantic',
    label: 'Semantic SEO',
    score,
    weight: 1.0,
    summary: `${uniqueTopics} distinct concepts, ${entityTotal} entities, primary term "${top?.term || 'n/a'}" (${top?.density ?? 0}%).`,
    signals: {
      keywords,
      nounPhrases,
      entities,
      uniqueTopics,
      topicalAuthority: Math.max(0, Math.min(100, Math.round(score))),
      coverageMap: missingSubtopics,
    },
    issues,
    recommendations: recs,
  });
}
