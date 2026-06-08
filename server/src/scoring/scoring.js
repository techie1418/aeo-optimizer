/**
 * Scoring engine — combines weighted module scores into the headline scores
 * shown on the dashboard, and assigns grades + priority ordering.
 */

const GRADES = [
  { min: 90, grade: 'A', label: 'Excellent' },
  { min: 80, grade: 'B', label: 'Good' },
  { min: 70, grade: 'C', label: 'Fair' },
  { min: 55, grade: 'D', label: 'Needs Work' },
  { min: 0, grade: 'F', label: 'Poor' },
];

/**
 * @param {Record<string, object>} modules  keyed analyzer results (incl. aiVisibility)
 */
export function computeScores(modules) {
  const list = Object.values(modules);

  // Overall = weighted average of all scoring modules (weight 0 excluded).
  const scoring = list.filter((m) => m.weight > 0);
  const totalWeight = scoring.reduce((a, m) => a + m.weight, 0) || 1;
  const overall = Math.round(
    scoring.reduce((a, m) => a + m.score * m.weight, 0) / totalWeight
  );

  // Headline category scores expected by the dashboard.
  const categories = {
    overall: { score: overall, ...grade(overall), label: 'Overall AEO Score' },
    technicalAeo: cat('Technical AEO', avg([modules.schema?.score, modules.featuredSnippet?.score, modules.internalLinking?.score])),
    aiReadability: cat('AI Readability', modules.aiReadability?.score),
    voiceSearch: cat('Voice Search', modules.voiceSearch?.score),
    semanticSeo: cat('Semantic SEO', modules.semantic?.score),
    eeat: cat('E-E-A-T', modules.eeat?.score),
    schema: cat('Schema', modules.schema?.score),
    featuredSnippet: cat('Featured Snippet', modules.featuredSnippet?.score),
    faq: cat('FAQ Optimization', modules.faq?.score),
  };

  // Prioritized fix list across all modules.
  const priorityOrder = { high: 0, medium: 1, low: 2 };
  const prioritizedIssues = list
    .flatMap((m) =>
      (m.issues || []).map((i) => ({ ...i, module: m.label, moduleKey: m.key }))
    )
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);

  return { overall, categories, prioritizedIssues };
}

function cat(label, score) {
  const s = Math.round(score || 0);
  return { label, score: s, ...grade(s) };
}

function grade(score) {
  const g = GRADES.find((x) => score >= x.min) || GRADES[GRADES.length - 1];
  const status = score >= 80 ? 'good' : score >= 55 ? 'warning' : 'critical';
  return { grade: g.grade, gradeLabel: g.label, status };
}

function avg(nums) {
  const valid = nums.filter((n) => typeof n === 'number');
  if (!valid.length) return 0;
  return Math.round(valid.reduce((a, b) => a + b, 0) / valid.length);
}
