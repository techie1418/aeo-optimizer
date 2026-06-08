import { result, issue, PRIORITY } from './helpers.js';
import { toSentences } from '../nlp/nlp.js';

/**
 * Module 2 — Featured Snippet Optimization.
 * Rewards question headings, concise answers, lists, tables and snippet-ready formatting.
 */
export function analyzeFeaturedSnippet(page) {
  let score = 0;
  const issues = [];
  const recs = [];

  // Question-based headings (40-word snippet trigger)
  const allHeadings = [...page.headings.h2, ...page.headings.h3, ...page.headings.h4];
  const questionHeadings = allHeadings.filter((h) => h.trim().endsWith('?'));
  if (questionHeadings.length >= 3) score += 25;
  else if (questionHeadings.length >= 1) score += 15;
  else {
    issues.push(
      issue(
        'No question-based headings',
        'Featured snippets are commonly triggered by question headings (e.g. "What is…", "How to…"). None were found.',
        PRIORITY.HIGH
      )
    );
    recs.push('Add 2–3 question-style H2/H3 headings that match real user queries.');
  }

  // Concise answer paragraphs (40-60 words right after a heading is ideal)
  const conciseAnswers = page.paragraphs.filter((p) => {
    const w = p.split(/\s+/).length;
    return w >= 25 && w <= 65;
  }).length;
  if (conciseAnswers >= 3) score += 20;
  else if (conciseAnswers >= 1) score += 12;
  else {
    issues.push(
      issue(
        'No snippet-sized answer paragraphs',
        'Google pulls 40–60 word answers for paragraph snippets. No paragraphs fell in that range.',
        PRIORITY.HIGH
      )
    );
    recs.push('Write a 40–60 word direct answer immediately under each question heading.');
  }

  // Lists
  const totalLists = page.lists.ul + page.lists.ol;
  if (totalLists >= 2) score += 15;
  else if (totalLists === 1) score += 8;
  else {
    issues.push(
      issue('No lists detected', 'Bulleted/numbered lists win list-type snippets.', PRIORITY.MEDIUM)
    );
    recs.push('Convert step-by-step or itemized content into <ul>/<ol> lists.');
  }

  // Tables
  if (page.tables >= 1) score += 12;
  else {
    issues.push(
      issue(
        'No tables',
        'Comparison or spec data formatted as a <table> can win table snippets.',
        PRIORITY.LOW
      )
    );
    recs.push('Use a table for any comparison, pricing, or spec data.');
  }

  // Paragraph length discipline
  if (page.avgParagraphWords > 0 && page.avgParagraphWords <= 80) score += 13;
  else if (page.avgParagraphWords > 80) {
    issues.push(
      issue(
        'Paragraphs run long',
        `Average paragraph is ~${page.avgParagraphWords} words. Long blocks are rarely lifted as snippets.`,
        PRIORITY.MEDIUM
      )
    );
    recs.push('Break long paragraphs into 2–4 sentence chunks.');
  }

  // A clear, short first answer sentence
  const firstSentenceShort =
    page.paragraphs[0] && toSentences(page.paragraphs[0])[0]?.split(/\s+/).length <= 30;
  if (firstSentenceShort) score += 15;

  return result({
    key: 'featuredSnippet',
    label: 'Featured Snippet Optimization',
    score,
    weight: 1.1,
    summary: `${questionHeadings.length} question heading(s), ${conciseAnswers} snippet-sized answer(s), ${totalLists} list(s), ${page.tables} table(s).`,
    signals: {
      questionHeadings: questionHeadings.length,
      conciseAnswers,
      lists: totalLists,
      tables: page.tables,
      avgParagraphWords: page.avgParagraphWords,
    },
    issues,
    recommendations: recs,
  });
}
