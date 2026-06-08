import { result, issue, PRIORITY } from './helpers.js';
import { readability } from '../nlp/nlp.js';

/**
 * Module 6 — Voice Search Optimization.
 * Conversational long-tail phrasing, mobile readiness, concise spoken-length answers,
 * and local intent — the signals Alexa/Siri/Google Assistant favor.
 */
export function analyzeVoiceSearch(page) {
  let score = 0;
  const issues = [];
  const recs = [];

  // Conversational question phrasing
  const questions = page.faqCandidates.length +
    [...page.headings.h2, ...page.headings.h3].filter((h) => h.endsWith('?')).length;
  if (questions >= 3) score += 22;
  else if (questions >= 1) score += 12;
  else {
    issues.push(
      issue('Few conversational questions', 'Voice queries are spoken questions. Add natural Q/A.', PRIORITY.MEDIUM)
    );
    recs.push('Target spoken long-tail queries ("how do I…", "what’s the best…").');
  }

  // Mobile readiness (viewport)
  if (page.viewport) score += 20;
  else {
    issues.push(
      issue('No viewport meta', 'Voice results are mobile-first; a responsive viewport is required.', PRIORITY.HIGH)
    );
    recs.push('Add <meta name="viewport" content="width=device-width, initial-scale=1">.');
  }

  // Spoken-length answers (~29 words is the Google voice-answer average)
  const spokenAnswers = page.paragraphs.filter((p) => {
    const w = p.split(/\s+/).length;
    return w >= 15 && w <= 45;
  }).length;
  if (spokenAnswers >= 2) score += 20;
  else {
    recs.push('Provide ~30-word direct answers — the typical length read aloud by assistants.');
  }

  // Readability — voice favors simple language
  const read = readability(page.bodyText);
  if (read.fleschReadingEase >= 60) score += 18;
  else if (read.fleschReadingEase >= 45) score += 10;
  else {
    recs.push('Simplify language; assistants prefer ~grade 6–8 reading level.');
  }

  // Local intent signals
  const localSchema = page.schemaTypes.some((t) => /LocalBusiness|PostalAddress/i.test(t));
  const localWords = /\b(near me|address|directions|hours|location|phone|call us)\b/i.test(
    page.bodyText.slice(0, 5000)
  );
  if (localSchema || localWords) score += 20;
  else {
    recs.push('If location matters, add LocalBusiness schema + address/hours for "near me" queries.');
  }

  const assistantReadiness = Math.round(score * 0.9 + (page.viewport ? 10 : 0));

  return result({
    key: 'voiceSearch',
    label: 'Voice Search Optimization',
    score,
    weight: 0.9,
    summary: `${questions} question(s), ${spokenAnswers} spoken-length answer(s), Flesch ${read.fleschReadingEase}, mobile ${page.viewport ? 'ready' : 'not set'}.`,
    signals: {
      questions,
      spokenAnswers,
      mobileReady: Boolean(page.viewport),
      readingEase: read.fleschReadingEase,
      localIntent: localSchema || localWords,
      assistantReadiness: Math.min(assistantReadiness, 100),
    },
    issues,
    recommendations: recs,
  });
}
