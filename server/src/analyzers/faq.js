import { result, issue, PRIORITY } from './helpers.js';

/**
 * Module 4 — FAQ & Question Optimization.
 * Detects FAQ schema, Q/A formatting and PAA-style content.
 */
export function analyzeFaq(page) {
  let score = 0;
  const issues = [];
  const recs = [];

  const hasFaqSchema = page.schemaTypes.some((t) => /FAQPage|Question/i.test(t));
  const domQuestions = page.faqCandidates.length;
  const questionHeadings = [
    ...page.headings.h2,
    ...page.headings.h3,
    ...page.headings.h4,
  ].filter((h) => h.trim().endsWith('?'));

  // FAQ schema present
  if (hasFaqSchema) score += 40;
  else {
    issues.push(
      issue(
        'No FAQ schema',
        'FAQPage structured data makes Q/A eligible for rich results and AI answer surfaces.',
        PRIORITY.HIGH
      )
    );
    recs.push('Add FAQPage JSON-LD wrapping your question/answer pairs.');
  }

  // Visible Q/A content
  if (domQuestions >= 3 || questionHeadings.length >= 3) score += 30;
  else if (domQuestions >= 1 || questionHeadings.length >= 1) score += 18;
  else {
    issues.push(
      issue(
        'No FAQ-style content',
        'No question/answer blocks detected. PAA-style Q/A is a primary AEO surface.',
        PRIORITY.HIGH
      )
    );
    recs.push('Add a FAQ section answering the top 5–8 questions users ask about this topic.');
  }

  // Natural-language question phrasing (5W1H)
  const naturalQuestions = [...page.faqCandidates.map((c) => c.question), ...questionHeadings].filter(
    (q) => /\b(what|how|why|when|where|who|can|is|are|does|do)\b/i.test(q)
  ).length;
  if (naturalQuestions >= 3) score += 30;
  else if (naturalQuestions >= 1) score += 15;
  else {
    recs.push('Phrase questions the way users actually speak/type (What/How/Why/Can…).');
  }

  return result({
    key: 'faq',
    label: 'FAQ & Question Optimization',
    score,
    weight: 1.1,
    summary: `${hasFaqSchema ? 'FAQ schema present' : 'No FAQ schema'}; ${
      domQuestions + questionHeadings.length
    } question block(s) detected.`,
    signals: {
      hasFaqSchema,
      domQuestions,
      questionHeadings: questionHeadings.length,
      naturalQuestions,
      detectedQuestions: page.faqCandidates.slice(0, 10).map((c) => c.question),
    },
    issues,
    recommendations: recs,
  });
}
