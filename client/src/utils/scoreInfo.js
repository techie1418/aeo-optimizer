/**
 * Human-readable explanations of HOW each score is calculated, mirroring the
 * rules in the server analyzers (server/src/analyzers/*). Each entry: a one-line
 * summary + the weighted checks that make up the 0–100 score.
 */
export const SCORE_INFO = {
  overall: {
    label: 'Overall AEO Score',
    summary: 'A weighted average of every factor below — higher-weighted factors (AI Readability, Featured Snippet, E-E-A-T, FAQ) count more.',
    factors: [
      'AI Readability ×1.2, Featured Snippet ×1.1, FAQ ×1.1, E-E-A-T ×1.1',
      'Schema ×1.0, Semantic ×1.0, Voice Search ×0.9, Internal Linking ×0.8',
      'AI Visibility is a prediction and is shown separately (not averaged in).',
      'For multi-page audits each factor is the average across all crawled pages.',
    ],
  },
  featuredSnippet: {
    label: 'Featured Snippet Optimization',
    summary: 'Measures how "snippet-ready" the page is for position-zero / AI answer boxes.',
    factors: [
      'Question-based headings (What/How/Why…): up to 25 pts',
      'Concise 25–65 word answer paragraphs: up to 20 pts',
      'Bulleted / numbered lists: up to 15 pts',
      'Comparison/spec tables: 12 pts',
      'Disciplined paragraph length (≤80 words): 13 pts',
      'A short, direct opening sentence: 15 pts',
    ],
  },
  aiReadability: {
    label: 'AI Readability & LLM Optimization',
    summary: 'How easily an LLM can parse, lift and cite the content.',
    factors: [
      'Flesch Reading Ease in the 55–80 sweet spot: up to 25 pts',
      'Average sentence ≤22 words: 18 pts',
      'Named-entity richness (people/places/brands): up to 20 pts',
      'Topic depth — word count ≥900: up to 20 pts',
      'Clear H2/H3 structure (≥3): 17 pts',
    ],
  },
  faq: {
    label: 'FAQ & Question Optimization',
    summary: 'Presence and quality of FAQ / question-answer content for AI surfaces.',
    factors: [
      'FAQPage structured data present: 40 pts',
      'Visible Q/A content (≥3 blocks): up to 30 pts',
      'Natural-language questions (What/How/Why/Can…): up to 30 pts',
    ],
  },
  schema: {
    label: 'Schema Markup',
    summary: 'Validity and richness of structured data (JSON-LD / microdata).',
    factors: [
      'Any valid structured data present: 25 pts',
      'High-value types (Article, FAQPage, Organization, HowTo…): +12 each, max 40',
      'Recommended properties complete (no warnings): 20 pts',
      'Invalid/parse-error JSON-LD is penalised and flagged.',
    ],
  },
  voiceSearch: {
    label: 'Voice Search Optimization',
    summary: 'Readiness for spoken queries on Alexa/Siri/Google Assistant.',
    factors: [
      'Conversational question phrasing: up to 22 pts',
      'Mobile viewport present: 20 pts',
      '~30-word spoken-length answers: 20 pts',
      'Simple reading level (Flesch ≥60): up to 18 pts',
      'Local intent signals (LocalBusiness / address / hours): 20 pts',
    ],
  },
  eeat: {
    label: 'E-E-A-T',
    summary: 'Blended average of four trust sub-scores.',
    factors: [
      'Experience — author byline, first-hand signals, case studies',
      'Expertise — credentials, depth, structure, word count',
      'Authoritativeness — outbound citations to .gov/.edu/reputable sources, Organization schema',
      'Trustworthiness — HTTPS, About/Contact/Privacy pages',
      'Final score = average of the four sub-scores.',
    ],
  },
  semantic: {
    label: 'Semantic SEO',
    summary: 'Topical breadth, entity grounding and keyword focus.',
    factors: [
      'Distinct concepts / topic breadth: up to 25 pts',
      'Healthy primary-term density (~0.5–3.5%, no stuffing): 20 pts',
      'Entity grounding (named entities): up to 25 pts',
      'Title ↔ body topic alignment: 15 pts',
      'Depth bonus (≥1200 words): 15 pts',
    ],
  },
  internalLinking: {
    label: 'Internal Linking',
    summary: 'Quality and distribution of internal links.',
    factors: [
      'Reasonable internal-link volume: up to 25 pts',
      'Healthy link density per 1000 words: 20 pts',
      'Descriptive anchors (not "click here"): up to 30 pts',
      'Anchor diversity: 15 pts',
      'At least one outbound authority link: 10 pts',
    ],
  },
  aiVisibility: {
    label: 'AI Search Visibility Prediction',
    summary: 'A predicted probability of being surfaced/cited, blended per engine.',
    factors: [
      'Google AI Overviews — featured-snippet + schema + E-E-A-T + semantic + readability',
      'ChatGPT — readability + semantic + FAQ + featured snippet',
      'Gemini — readability + schema + semantic + E-E-A-T',
      'Perplexity — E-E-A-T + semantic + readability + internal linking',
      'Voice assistants — voice search + FAQ + featured snippet',
    ],
  },
};

export function scoreInfo(key) {
  return SCORE_INFO[key] || null;
}
