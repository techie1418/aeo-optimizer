/**
 * insights.js — lightweight, READ-ONLY derivations from an existing audit report.
 *
 * Every function is pure and fail-safe: given a partial/missing report it returns
 * sensible empty defaults instead of throwing. Nothing here mutates the report or
 * touches the audit engine — these power optional UI panels only.
 */

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n || 0)));
const num = (v, d = 0) => (typeof v === 'number' && !Number.isNaN(v) ? v : d);

/** Safe accessor for a module's signals. */
function sig(report, key) {
  return report?.modules?.[key]?.signals || {};
}
function modScore(report, key) {
  return num(report?.modules?.[key]?.score, 0);
}
function cat(report, key) {
  return num(report?.scores?.categories?.[key]?.score, 0);
}

/**
 * Schema types present on the audited (entry) page. Always reads from
 * report.page.schemaTypes — which is populated for both single- and multi-page
 * reports — falling back to the schema module signals if needed.
 */
function schemaTypesOf(report) {
  const fromPage = report?.page?.schemaTypes;
  if (Array.isArray(fromPage) && fromPage.length) return fromPage;
  const fromSig = sig(report, 'schema').types;
  return Array.isArray(fromSig) ? fromSig : [];
}
function hasSchema(report) {
  return schemaTypesOf(report).length > 0 || num(sig(report, 'schema').validBlocks) > 0;
}
function hasFaqSchema(report) {
  return (
    schemaTypesOf(report).some((t) => /FAQPage|Question/i.test(String(t))) ||
    Boolean(sig(report, 'faq').hasFaqSchema)
  );
}

/** #5 — AI visibility badges, derived from existing module results only. */
export function aiBadges(report) {
  if (!report) return [];
  const faqSchema = hasFaqSchema(report);
  return [
    {
      label: 'FAQ Ready',
      active: faqSchema || modScore(report, 'faq') >= 60,
      hint: faqSchema ? 'FAQ schema detected' : 'Strong Q/A content',
    },
    {
      label: 'Snippet Friendly',
      active: modScore(report, 'featuredSnippet') >= 60,
      hint: 'Concise answers, lists and question headings present',
    },
    {
      label: 'AI Readable',
      active: aiReadabilityScore(report).score >= 65,
      hint: 'Clear sentences and parse-friendly structure',
    },
    {
      label: 'EEAT Strong',
      active: cat(report, 'eeat') >= 65,
      hint: 'Trust, authority and expertise signals present',
    },
    {
      label: 'Schema Optimized',
      active: hasSchema(report) && modScore(report, 'schema') >= 50,
      hint: 'Valid, rich-result-eligible structured data',
    },
  ];
}

/**
 * #1 — Local AI Readability score from paragraph/sentence length, headings,
 * bullets and FAQ formatting. Heuristic only.
 */
export function aiReadabilityScore(report) {
  if (!report) return { score: 0, level: 'unknown', suggestions: [] };
  const read = sig(report, 'aiReadability').readability || {};
  const fs = sig(report, 'featuredSnippet');
  const headings = report.page?.headingCounts || {};
  const faq = sig(report, 'faq');

  let score = 0;
  const suggestions = [];

  const sentLen = num(read.avgWordsPerSentence);
  if (sentLen && sentLen <= 20) score += 25;
  else if (sentLen <= 25) score += 15;
  else { score += 5; suggestions.push('Shorten sentences to under ~20 words.'); }

  const paraLen = num(fs.avgParagraphWords);
  if (paraLen && paraLen <= 80) score += 25;
  else { score += 10; suggestions.push('Break long paragraphs into 2–4 sentence chunks.'); }

  const flesch = num(read.fleschReadingEase);
  if (flesch >= 55) score += 25;
  else if (flesch >= 40) score += 15;
  else { score += 5; suggestions.push('Use simpler language (aim for Flesch 55–80).'); }

  const subheads = num(headings.h2) + num(headings.h3);
  if (subheads >= 3) score += 15;
  else suggestions.push('Add descriptive H2/H3 subheadings to segment content.');

  const lists = num(fs.lists);
  if (lists >= 1) score += 10;
  else suggestions.push('Use bullet or numbered lists for scannable, AI-liftable content.');

  score = clamp(score);
  const level = score >= 75 ? 'Excellent' : score >= 55 ? 'Good' : score >= 35 ? 'Fair' : 'Poor';
  return { score, level, suggestions: suggestions.slice(0, 4) };
}

/** #6 — Content depth indicator: Thin / Moderate / Strong. */
export function contentDepth(report) {
  if (!report) return { score: 0, label: 'Unknown', factors: {} };
  const wordCount = num(report.page?.wordCount);
  const headings = report.page?.headingCounts || {};
  const subheads = num(headings.h2) + num(headings.h3);
  const faqQ = num(sig(report, 'faq').domQuestions) + num(sig(report, 'faq').questionHeadings);
  const uniqueTopics = num(sig(report, 'semantic').uniqueTopics);

  let score = 0;
  if (wordCount >= 900) score += 35;
  else if (wordCount >= 400) score += 20;
  else score += 5;
  if (subheads >= 4) score += 20;
  else if (subheads >= 2) score += 10;
  if (faqQ >= 3) score += 15;
  else if (faqQ >= 1) score += 8;
  if (uniqueTopics >= 20) score += 30;
  else if (uniqueTopics >= 10) score += 15;

  score = clamp(score);
  const label = score >= 70 ? 'Strong' : score >= 40 ? 'Moderate' : 'Thin';
  return { score, label, factors: { wordCount, subheads, faqQ, uniqueTopics } };
}

/** #2 — Answer block detector (counts only, derived from existing signals). */
export function answerBlocks(report) {
  if (!report) return { strong: 0, snippet: 0, weakSignal: false, items: [], note: '' };
  const fs = sig(report, 'featuredSnippet');
  const faq = sig(report, 'faq');
  const strong = num(fs.conciseAnswers);
  const snippet = num(fs.lists) + num(fs.tables);
  const questions = num(faq.domQuestions) + num(faq.questionHeadings);
  const weakSignal = num(fs.avgParagraphWords) > 80;

  const items = [
    { label: 'Concise answer paragraphs (40–65 words)', count: strong, quality: strong >= 2 ? 'good' : strong >= 1 ? 'warn' : 'bad' },
    { label: 'Snippet-ready blocks (lists / tables)', count: snippet, quality: snippet >= 2 ? 'good' : snippet >= 1 ? 'warn' : 'bad' },
    { label: 'Question / FAQ blocks', count: questions, quality: questions >= 3 ? 'good' : questions >= 1 ? 'warn' : 'bad' },
  ];
  const note = weakSignal
    ? 'Average paragraph runs long (>80 words) — these are weak answer blocks for AI extraction.'
    : '';
  return { strong, snippet, questions, weakSignal, items, note };
}

/** #13 — Lightweight alerts from existing audit data. */
export function alerts(report) {
  if (!report) return [];
  const out = [];
  const headings = report.page?.headingCounts || {};
  const robots = (report.page?.robots || '').toLowerCase();

  if (!hasSchema(report)) {
    out.push({ level: 'critical', title: 'No structured data (schema) detected' });
  }
  if (!hasFaqSchema(report)) {
    out.push({ level: 'warning', title: 'No FAQ schema — missing an AI answer surface' });
  }
  if (num(headings.h1) === 0) {
    out.push({ level: 'critical', title: 'Missing H1 heading' });
  } else if (num(headings.h1) > 1) {
    out.push({ level: 'warning', title: `Multiple H1 headings (${headings.h1})` });
  }
  if (num(headings.h2) + num(headings.h3) < 2) {
    out.push({ level: 'warning', title: 'Weak heading structure (few H2/H3)' });
  }
  if (/noindex/.test(robots)) {
    out.push({ level: 'critical', title: 'Page is set to noindex — excluded from search' });
  }
  if (!report.page?.metaDescription) {
    out.push({ level: 'warning', title: 'Missing meta description' });
  }
  return out;
}

/**
 * #7 — Quick wins: concrete "how to fix" actions from the recommendation engine.
 * Sourced ONLY from recommendations (not the issues list) so it never repeats
 * what the "Prioritized fixes" panel already shows. Falls back to module
 * recommendations when the recommendation engine produced none.
 */
export function quickWins(report) {
  if (!report) return [];
  const fromRecs = report.recommendations?.quickWins || [];
  if (fromRecs.length) return [...new Set(fromRecs)].slice(0, 6);
  // fallback: dedup module recommendations (still "how to fix", not issue titles)
  const fromModules = Object.values(report.modules || {}).flatMap((m) => m.recommendations || []);
  return [...new Set(fromModules)].slice(0, 6);
}

/** #8 — Rule-based AI summary (no LLM). */
export function aiSummary(report) {
  if (!report) return '';
  const tech = cat(report, 'technicalAeo');
  const read = aiReadabilityScore(report).score;
  const eeat = cat(report, 'eeat');
  const schema = modScore(report, 'schema');
  const answer = modScore(report, 'featuredSnippet');
  const faq = modScore(report, 'faq');

  const strengths = [];
  const weaknesses = [];
  const tag = (label, score) => (score >= 65 ? strengths : score < 45 ? weaknesses : null)?.push(label);
  tag('technical SEO', tech);
  tag('AI readability', read);
  tag('E-E-A-T / trust', eeat);
  tag('schema markup', schema);
  tag('concise-answer formatting', answer);
  tag('FAQ optimization', faq);

  const phrase = (arr) => arr.slice(0, 2).join(' and ');
  let s = '';
  if (strengths.length) s += `Strong ${phrase(strengths)}`;
  if (strengths.length && weaknesses.length) s += ', but ';
  else if (weaknesses.length) s += 'Weak ';
  if (weaknesses.length) s += `${strengths.length ? 'weak ' : ''}${phrase(weaknesses)}`;
  if (!strengths.length && !weaknesses.length) s = 'Balanced AEO profile with no standout strengths or weaknesses';
  s += weaknesses.length
    ? ' reduces the likelihood of being referenced in AI-generated search answers.'
    : ' supports strong visibility in AI answer engines.';
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** #10 — Radar data for the AI score breakdown. */
export function scoreBreakdown(report) {
  if (!report) return [];
  return [
    { axis: 'Readability', score: cat(report, 'aiReadability') },
    { axis: 'Structure', score: cat(report, 'featuredSnippet') },
    { axis: 'EEAT', score: cat(report, 'eeat') },
    { axis: 'Schema', score: cat(report, 'schema') },
    { axis: 'FAQ', score: cat(report, 'faq') },
    { axis: 'Semantic', score: cat(report, 'semanticSeo') },
  ];
}

/** #3 — Entity panel from already-extracted entities (compromise, server-side). */
export function entityInfo(report) {
  if (!report) return { entities: {}, count: 0, missing: [], keywords: [] };
  const sem = sig(report, 'semantic');
  const ents = sem.entities || sig(report, 'aiReadability').entities || {};
  const count =
    (ents.people?.length || 0) +
    (ents.places?.length || 0) +
    (ents.organizations?.length || 0) +
    (ents.topics?.length || 0);
  return {
    entities: ents,
    count,
    missing: (sem.coverageMap || []).slice(0, 8),
    keywords: (sem.keywords || []).slice(0, 10),
  };
}

/**
 * #4 — Lightweight internal-link suggestions (suggest only, never auto-insert).
 * Uses top semantic keywords as anchor ideas, and (multi-page) connects weak
 * pages to strong pages.
 */
export function internalLinkSuggestions(report) {
  if (!report) return [];
  const suggestions = [];
  const keywords = (sig(report, 'semantic').keywords || []).slice(0, 5);
  const site = report.site;

  if (site?.topPages?.length && site?.weakestPages?.length) {
    const target = site.topPages[0];
    site.weakestPages.slice(0, 3).forEach((weak) => {
      if (weak.url !== target.url) {
        suggestions.push({
          anchor: keywords[0]?.term || 'related topic',
          from: weak.url,
          to: target.url,
          reason: `Link weak page (score ${weak.overall}) to your strongest page (score ${target.overall}) to share topical authority.`,
        });
      }
    });
  }

  keywords.slice(0, 4).forEach((k) => {
    suggestions.push({
      anchor: k.term,
      reason: `Use "${k.term}" as descriptive anchor text when linking related pages on this topic.`,
    });
  });

  return suggestions.slice(0, 6);
}

/**
 * #12 — Audit-history deltas: map reportId → change vs the previous audit of the
 * same URL. Pure function over the history summary list.
 */
export function historyDeltas(historyList) {
  const map = {};
  if (!Array.isArray(historyList)) return map;
  const byUrl = {};
  // ascending by time so we can compare to the previous one
  const sorted = [...historyList].sort((a, b) =>
    (a.createdAt || '') < (b.createdAt || '') ? -1 : 1
  );
  for (const r of sorted) {
    const key = r.url || r.finalUrl;
    const prev = byUrl[key];
    if (prev != null) map[r.id] = num(r.overall) - num(prev);
    byUrl[key] = num(r.overall);
  }
  return map;
}
