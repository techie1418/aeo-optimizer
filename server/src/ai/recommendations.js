import { chat, aiStatus } from './provider.js';

/**
 * AI Recommendation Engine.
 * Uses the active LLM to produce concrete rewrites: improved headings,
 * snippet-ready answers, suggested FAQs, schema and a tone summary.
 * Falls back to heuristic suggestions when no AI key is configured, so the
 * tool is always usable offline.
 *
 * @param {object} page    page model
 * @param {object} modules keyed analyzer results
 * @param {object} scores  computed scores
 */
export async function generateRecommendations(page, modules, scores) {
  const status = aiStatus();
  if (!status.enabled) {
    return { ...heuristicFallback(page, modules), ai: { ...status, used: false } };
  }

  const context = buildContext(page, modules, scores);
  const system =
    'You are an expert in Answer Engine Optimization (AEO) and how LLM search ' +
    'engines (ChatGPT, Gemini, Perplexity, Google AI Overviews) select and cite content. ' +
    'Give specific, actionable, ready-to-paste improvements. Be concrete, not generic.';

  const user = `Analyze this page and return improvements as JSON.

PAGE CONTEXT:
${context}

Return a JSON object with exactly these keys:
{
  "summary": "2-3 sentence executive summary of the page's AEO health",
  "rewrittenHeadings": [{"original": "...", "improved": "..."}],   // up to 4, question-style where useful
  "snippetAnswers": [{"question": "...", "answer": "40-55 word answer"}],  // up to 3
  "suggestedFaqs": [{"question": "...", "answer": "..."}],          // up to 5 missing FAQs
  "schemaSuggestion": "a JSON-LD snippet (as a string) most worth adding",
  "toneImprovements": ["..."],                                      // up to 4 bullet tips
  "quickWins": ["..."]                                              // up to 5 highest-impact actions
}`;

  try {
    const json = await chat({ system, user, json: true, maxTokens: 2200 });
    if (!json) throw new Error('empty AI response');
    return { ...normalize(json), ai: { ...status, used: true } };
  } catch (err) {
    return {
      ...heuristicFallback(page, modules),
      ai: { ...status, used: false, error: err.message },
    };
  }
}

function buildContext(page, modules, scores) {
  const weak = Object.values(modules)
    .filter((m) => m.weight > 0)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4)
    .map((m) => `- ${m.label}: ${m.score}/100 — ${m.summary}`)
    .join('\n');

  return [
    `URL: ${page.url}`,
    `Title: ${page.title}`,
    `Meta description: ${page.metaDescription || '(none)'}`,
    `Overall AEO score: ${scores.overall}/100`,
    `Word count: ${page.wordCount}`,
    `H1: ${page.headings.h1.join(' | ') || '(none)'}`,
    `H2s: ${page.headings.h2.slice(0, 10).join(' | ') || '(none)'}`,
    `Schema types: ${page.schemaTypes.join(', ') || '(none)'}`,
    `Weakest areas:\n${weak}`,
    `Content excerpt: ${page.bodyText.slice(0, 1500)}`,
  ].join('\n');
}

function normalize(json) {
  return {
    summary: String(json.summary || ''),
    rewrittenHeadings: arr(json.rewrittenHeadings),
    snippetAnswers: arr(json.snippetAnswers),
    suggestedFaqs: arr(json.suggestedFaqs),
    schemaSuggestion:
      typeof json.schemaSuggestion === 'string'
        ? json.schemaSuggestion
        : JSON.stringify(json.schemaSuggestion ?? {}, null, 2),
    toneImprovements: arr(json.toneImprovements),
    quickWins: arr(json.quickWins),
  };
}

const arr = (x) => (Array.isArray(x) ? x : []);

/** Non-AI fallback assembled from the analyzer recommendations. */
function heuristicFallback(page, modules) {
  const allRecs = Object.values(modules).flatMap((m) => m.recommendations || []);
  const quickWins = [...new Set(allRecs)].slice(0, 6);

  const headings = page.headings.h2
    .filter((h) => !h.endsWith('?'))
    .slice(0, 3)
    .map((h) => ({ original: h, improved: toQuestion(h) }));

  return {
    summary:
      'AI suggestions are disabled (no API key configured). Showing rule-based recommendations derived from the analyzers. Add an ANTHROPIC_API_KEY or OPENAI_API_KEY to enable AI rewrites.',
    rewrittenHeadings: headings,
    snippetAnswers: [],
    suggestedFaqs: page.faqCandidates.slice(0, 3).map((c) => ({
      question: c.question,
      answer: 'Add a concise 40–55 word answer here.',
    })),
    schemaSuggestion: defaultSchema(page),
    toneImprovements: [
      'Write in a conversational, direct tone.',
      'Lead each section with the answer, then explain.',
      'Keep sentences under ~20 words.',
    ],
    quickWins,
  };
}

function toQuestion(heading) {
  const h = heading.trim();
  return `What is ${h.charAt(0).toLowerCase()}${h.slice(1)}?`;
}

function defaultSchema(page) {
  return JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: page.openGraph['og:site_name'] || page.title || 'Your brand',
      url: page.origin,
    },
    null,
    2
  );
}
