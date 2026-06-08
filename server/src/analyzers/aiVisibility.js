import { result } from './helpers.js';

/**
 * Module 10 — AI Search Visibility Prediction.
 * Blends the other module scores into a probability that the page surfaces in
 * Google AI Overviews, ChatGPT, Gemini, Perplexity and voice assistants.
 * Runs LAST — it consumes the already-computed module results.
 *
 * @param {object} page
 * @param {Record<string, {score:number}>} modules  keyed analyzer results
 */
export function analyzeAiVisibility(page, modules) {
  const s = (key) => modules[key]?.score ?? 0;

  // Each engine weights AEO signals differently.
  const surfaces = {
    googleAiOverviews: weighted({
      featuredSnippet: 0.3, schema: 0.2, eeat: 0.2, semantic: 0.15, aiReadability: 0.15,
    }, s),
    chatGpt: weighted({
      aiReadability: 0.35, semantic: 0.25, faq: 0.2, featuredSnippet: 0.2,
    }, s),
    gemini: weighted({
      aiReadability: 0.3, schema: 0.2, semantic: 0.25, eeat: 0.25,
    }, s),
    perplexity: weighted({
      eeat: 0.3, internalLinking: 0.15, semantic: 0.25, aiReadability: 0.3,
    }, s),
    voiceAssistants: weighted({
      voiceSearch: 0.5, faq: 0.25, featuredSnippet: 0.25,
    }, s),
  };

  const probability = Math.round(
    Object.values(surfaces).reduce((a, b) => a + b, 0) / Object.keys(surfaces).length
  );

  // Roadmap: surface the highest-impact gaps (lowest module scores, weighted by importance).
  const roadmap = Object.values(modules)
    .filter((m) => m.key !== 'aiVisibility')
    .map((m) => ({ key: m.key, label: m.label, score: m.score, weight: m.weight }))
    .sort((a, b) => a.score * a.weight - b.score * b.weight)
    .slice(0, 5)
    .map((m, i) => ({
      step: i + 1,
      area: m.label,
      currentScore: m.score,
      impact: m.score < 50 ? 'high' : m.score < 75 ? 'medium' : 'low',
    }));

  return result({
    key: 'aiVisibility',
    label: 'AI Search Visibility Prediction',
    score: probability,
    weight: 0, // excluded from the overall average; it's a meta-prediction
    summary: `Estimated ${probability}% likelihood of appearing across AI answer surfaces.`,
    signals: { probability, surfaces, roadmap },
    issues: [],
    recommendations: roadmap.map(
      (r) => `Improve ${r.area} (currently ${r.currentScore}/100) — ${r.impact} impact.`
    ),
  });
}

function weighted(weights, score) {
  let total = 0;
  for (const [key, w] of Object.entries(weights)) total += score(key) * w;
  return Math.round(total);
}
