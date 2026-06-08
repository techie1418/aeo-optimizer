import nlp from 'compromise';
import natural from 'natural';

const { SentenceTokenizer, WordTokenizer, TfIdf, PorterStemmer } = natural;
const sentenceTokenizer = new SentenceTokenizer();
const wordTokenizer = new WordTokenizer();

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'for', 'on', 'in',
  'to', 'of', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'with', 'as',
  'at', 'by', 'from', 'this', 'that', 'these', 'those', 'it', 'its', 'their',
  'our', 'your', 'you', 'we', 'they', 'he', 'she', 'his', 'her', 'them', 'i',
  'me', 'my', 'us', 'so', 'not', 'no', 'do', 'does', 'did', 'has', 'have', 'had',
  'will', 'would', 'can', 'could', 'should', 'may', 'might', 'must', 'about',
  'into', 'over', 'after', 'more', 'most', 'such', 'than', 'too', 'very', 'just',
  'up', 'out', 'down', 'off', 'all', 'any', 'each', 'how', 'what', 'when',
  'where', 'who', 'why', 'which', 'there', 'here', 'also', 'one', 'two', 'get',
]);

/**
 * Extract named entities (people, places, organizations) using compromise.
 * @param {string} text
 */
export function extractEntities(text) {
  if (!text) return { people: [], places: [], organizations: [], topics: [] };
  const doc = nlp(text.slice(0, 50000)); // cap for performance
  const dedupe = (arr) =>
    [...new Set(arr.map((s) => s.trim()).filter((s) => s.length > 1))].slice(0, 25);
  return {
    people: dedupe(doc.people().out('array')),
    places: dedupe(doc.places().out('array')),
    organizations: dedupe(doc.organizations().out('array')),
    topics: dedupe(doc.topics().out('array')),
  };
}

/**
 * Top keywords/phrases by frequency (single words + noun phrases), stopword-filtered.
 */
export function extractKeywords(text, limit = 20) {
  if (!text) return [];
  const tokens = wordTokenizer
    .tokenize(text.toLowerCase())
    .filter((w) => /^[a-z][a-z'-]+$/.test(w) && w.length > 2 && !STOPWORDS.has(w));

  const freq = new Map();
  for (const t of tokens) {
    const stem = PorterStemmer.stem(t);
    const entry = freq.get(stem) || { count: 0, surface: t };
    entry.count += 1;
    freq.set(stem, entry);
  }

  const total = tokens.length || 1;
  return [...freq.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((e) => ({
      term: e.surface,
      count: e.count,
      density: Number(((e.count / total) * 100).toFixed(2)),
    }));
}

/** Noun-phrase topic clusters via compromise. */
export function extractNounPhrases(text, limit = 25) {
  if (!text) return [];
  const doc = nlp(text.slice(0, 50000));
  const phrases = doc.nouns().out('array');
  const freq = new Map();
  for (const p of phrases) {
    const norm = p.toLowerCase().trim();
    if (norm.length < 4 || STOPWORDS.has(norm)) continue;
    freq.set(norm, (freq.get(norm) || 0) + 1);
  }
  return [...freq.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([phrase, count]) => ({ phrase, count }));
}

/**
 * Readability metrics: Flesch Reading Ease + Flesch-Kincaid Grade Level,
 * plus sentence/word stats. Implemented locally (no extra dependency).
 */
export function readability(text) {
  const clean = (text || '').trim();
  if (!clean) {
    return {
      sentences: 0, words: 0, syllables: 0,
      avgWordsPerSentence: 0, avgSyllablesPerWord: 0,
      fleschReadingEase: 0, fleschKincaidGrade: 0, level: 'unknown',
    };
  }
  const sentences = Math.max(sentenceTokenizer.tokenize(clean).length, 1);
  const words = wordTokenizer.tokenize(clean).filter((w) => /[a-z]/i.test(w));
  const wordCount = Math.max(words.length, 1);
  const syllables = words.reduce((sum, w) => sum + countSyllables(w), 0);

  const avgWordsPerSentence = wordCount / sentences;
  const avgSyllablesPerWord = syllables / wordCount;

  const fleschReadingEase =
    206.835 - 1.015 * avgWordsPerSentence - 84.6 * avgSyllablesPerWord;
  const fleschKincaidGrade =
    0.39 * avgWordsPerSentence + 11.8 * avgSyllablesPerWord - 15.59;

  return {
    sentences,
    words: wordCount,
    syllables,
    avgWordsPerSentence: round(avgWordsPerSentence),
    avgSyllablesPerWord: round(avgSyllablesPerWord),
    fleschReadingEase: round(clamp(fleschReadingEase, 0, 121)),
    fleschKincaidGrade: round(Math.max(fleschKincaidGrade, 0)),
    level: easeToLevel(fleschReadingEase),
  };
}

function countSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (w.length <= 3) return 1;
  const groups = w
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '')
    .match(/[aeiouy]{1,2}/g);
  return groups ? groups.length : 1;
}

function easeToLevel(ease) {
  if (ease >= 90) return 'very easy';
  if (ease >= 70) return 'easy';
  if (ease >= 60) return 'standard';
  if (ease >= 50) return 'fairly difficult';
  if (ease >= 30) return 'difficult';
  return 'very confusing';
}

/** Split into sentences (exported for analyzers that inspect answer length). */
export function toSentences(text) {
  if (!text) return [];
  return sentenceTokenizer.tokenize(text);
}

/** Build a TF-IDF model over a set of documents (used for semantic coverage). */
export function tfidf(documents) {
  const model = new TfIdf();
  documents.forEach((d) => model.addDocument(d || ''));
  return model;
}

const round = (n) => Number((n || 0).toFixed(2));
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
