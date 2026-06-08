import { result, issue, PRIORITY } from './helpers.js';
import { readability, extractEntities } from '../nlp/nlp.js';

/**
 * Module 3 — AI Readability & LLM Optimization.
 * Scores conversational clarity, entity richness, topic depth and answer completeness —
 * the signals that make content easy for ChatGPT/Gemini to lift and cite.
 */
export function analyzeAiReadability(page) {
  let score = 0;
  const issues = [];
  const recs = [];

  const read = readability(page.bodyText);
  const entities = extractEntities(page.bodyText);
  const entityCount =
    entities.people.length + entities.places.length + entities.organizations.length;

  // Readability sweet spot for LLM extraction: Flesch 50–75
  if (read.fleschReadingEase >= 55 && read.fleschReadingEase <= 80) score += 25;
  else if (read.fleschReadingEase >= 40) score += 15;
  else {
    issues.push(
      issue(
        'Hard to read',
        `Flesch Reading Ease is ${read.fleschReadingEase} (${read.level}). Dense prose is harder for LLMs to parse and summarize.`,
        PRIORITY.HIGH
      )
    );
    recs.push('Shorten sentences and prefer plain language (aim for Flesch 55–80).');
  }

  // Sentence length (conversational = shorter)
  if (read.avgWordsPerSentence > 0 && read.avgWordsPerSentence <= 22) score += 18;
  else if (read.avgWordsPerSentence > 22) {
    issues.push(
      issue(
        'Sentences too long',
        `Average sentence is ${read.avgWordsPerSentence} words. Aim under 20 for conversational tone.`,
        PRIORITY.MEDIUM
      )
    );
    recs.push('Split sentences over 25 words into two.');
  }

  // Entity richness (grounding for LLMs)
  if (entityCount >= 8) score += 20;
  else if (entityCount >= 3) score += 12;
  else {
    issues.push(
      issue(
        'Few named entities',
        'LLMs ground answers in named people, places, products and organizations. This page names very few.',
        PRIORITY.MEDIUM
      )
    );
    recs.push('Reference concrete entities (brands, people, tools, locations) explicitly.');
  }

  // Topic depth (word count)
  if (page.wordCount >= 900) score += 20;
  else if (page.wordCount >= 400) score += 12;
  else {
    issues.push(
      issue(
        'Thin content',
        `Only ~${page.wordCount} words. Shallow pages rarely become the cited source for an AI answer.`,
        PRIORITY.HIGH
      )
    );
    recs.push('Expand to comprehensively cover the topic (900+ words for primary pages).');
  }

  // Answer completeness — has intro + structure
  const hasStructure = page.headingCounts.h2 + page.headingCounts.h3 >= 3;
  if (hasStructure) score += 17;
  else {
    issues.push(
      issue(
        'Weak structure',
        'Few subheadings. Clear H2/H3 structure helps models segment and extract answers.',
        PRIORITY.MEDIUM
      )
    );
    recs.push('Add descriptive H2/H3 subheadings to segment the content.');
  }

  const aiVisibilityScore = score; // alias surfaced in UI
  const chatGptReadiness = Math.round(score * 0.95 + (entityCount >= 5 ? 5 : 0));

  return result({
    key: 'aiReadability',
    label: 'AI Readability & LLM Optimization',
    score,
    weight: 1.2,
    summary: `Flesch ${read.fleschReadingEase} (${read.level}), ${read.avgWordsPerSentence} words/sentence, ${entityCount} entities, ~${page.wordCount} words.`,
    signals: {
      readability: read,
      entityCount,
      entities,
      wordCount: page.wordCount,
      aiVisibilityScore,
      chatGptReadiness: Math.min(chatGptReadiness, 100),
    },
    issues,
    recommendations: recs,
  });
}
