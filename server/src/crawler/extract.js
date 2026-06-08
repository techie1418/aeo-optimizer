import * as cheerio from 'cheerio';

/**
 * Parse raw HTML into a structured "page model" consumed by every analyzer.
 * @param {string} html
 * @param {string} baseUrl  the final (post-redirect) URL, used to resolve links
 * @returns {object} page model
 */
export function extractPage(html, baseUrl) {
  const $ = cheerio.load(html);
  const origin = safeOrigin(baseUrl);

  // ---- Title & meta ----
  const title = text($('title').first());
  const metaDescription = $('meta[name="description"]').attr('content')?.trim() || '';
  const canonical = $('link[rel="canonical"]').attr('href')?.trim() || '';
  const robots = $('meta[name="robots"]').attr('content')?.trim() || '';
  const viewport = $('meta[name="viewport"]').attr('content')?.trim() || '';
  const charset =
    $('meta[charset]').attr('charset') ||
    $('meta[http-equiv="Content-Type"]').attr('content') ||
    '';
  const lang = $('html').attr('lang')?.trim() || '';

  // ---- Open Graph & Twitter ----
  const openGraph = {};
  $('meta[property^="og:"]').each((_, el) => {
    const k = $(el).attr('property');
    const v = $(el).attr('content');
    if (k && v) openGraph[k] = v.trim();
  });
  const twitter = {};
  $('meta[name^="twitter:"]').each((_, el) => {
    const k = $(el).attr('name');
    const v = $(el).attr('content');
    if (k && v) twitter[k] = v.trim();
  });

  // ---- Headings ----
  const headings = { h1: [], h2: [], h3: [], h4: [], h5: [], h6: [] };
  for (const level of Object.keys(headings)) {
    $(level).each((_, el) => {
      const t = text($(el));
      if (t) headings[level].push(t);
    });
  }
  const headingOutline = [];
  $('h1,h2,h3,h4,h5,h6').each((_, el) => {
    const t = text($(el));
    if (t) headingOutline.push({ level: Number(el.tagName.replace('h', '')), text: t });
  });

  // ---- Paragraphs & body text ----
  const paragraphs = [];
  $('p').each((_, el) => {
    const t = text($(el));
    if (t && t.length > 1) paragraphs.push(t);
  });
  const bodyText = extractMainText($);
  const wordCount = countWords(bodyText);

  // ---- Images ----
  const images = [];
  $('img').each((_, el) => {
    const $el = $(el);
    images.push({
      src: abs($el.attr('src') || $el.attr('data-src') || '', baseUrl),
      alt: ($el.attr('alt') ?? '').trim(),
      hasAlt: $el.attr('alt') !== undefined,
      width: $el.attr('width') || null,
      height: $el.attr('height') || null,
    });
  });

  // ---- Links ----
  const links = [];
  $('a[href]').each((_, el) => {
    const $el = $(el);
    const href = $el.attr('href') || '';
    if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
    const absolute = abs(href, baseUrl);
    if (!absolute) return;
    const internal = isInternal(absolute, origin);
    links.push({
      href: absolute,
      anchor: text($el).slice(0, 200),
      internal,
      rel: $el.attr('rel') || '',
      nofollow: /nofollow/i.test($el.attr('rel') || ''),
    });
  });
  const internalLinks = links.filter((l) => l.internal);
  const externalLinks = links.filter((l) => !l.internal);

  // ---- Structured data (JSON-LD) ----
  const jsonLd = [];
  // Match any <script> whose type contains "ld+json" (tolerates casing,
  // charset params, extra whitespace). Read inner content via .html() which is
  // the most reliable for <script> bodies in cheerio.
  $('script')
    .filter((_, el) => /ld\+json/i.test($(el).attr('type') || ''))
    .each((_, el) => {
      const raw = $(el).html() ?? $(el).contents().text() ?? '';
      const parsed = parseJsonLd(raw);
      if (parsed === null) {
        if (raw.trim()) jsonLd.push({ __parseError: true, __raw: raw.trim().slice(0, 300) });
        return;
      }
      const items = Array.isArray(parsed) ? parsed : [parsed];
      for (const item of items) {
        if (item && Array.isArray(item['@graph'])) jsonLd.push(...item['@graph']);
        else if (item) jsonLd.push(item);
      }
    });
  const schemaTypes = collectSchemaTypes(jsonLd);

  // ---- Microdata (lightweight) ----
  const microdataTypes = [];
  $('[itemtype]').each((_, el) => {
    const t = $(el).attr('itemtype');
    if (t) microdataTypes.push(t.split('/').pop());
  });

  // ---- Tables & lists ----
  const tables = $('table').length;
  const lists = { ul: $('ul').length, ol: $('ol').length };
  const listItems = $('li').length;

  // ---- FAQ detection (DOM heuristic) ----
  const faqCandidates = detectFaqDom($);

  // ---- Headers (HTTP) signal: HTTPS ----
  const isHttps = /^https:/i.test(baseUrl);

  return {
    url: baseUrl,
    origin,
    isHttps,
    lang,
    charset,
    viewport,
    title,
    titleLength: title.length,
    metaDescription,
    metaDescriptionLength: metaDescription.length,
    canonical,
    robots,
    openGraph,
    twitter,
    headings,
    headingOutline,
    headingCounts: Object.fromEntries(
      Object.entries(headings).map(([k, v]) => [k, v.length])
    ),
    paragraphs,
    paragraphCount: paragraphs.length,
    avgParagraphWords: avg(paragraphs.map(countWords)),
    bodyText,
    wordCount,
    images,
    imageCount: images.length,
    imagesMissingAlt: images.filter((i) => !i.alt).length,
    links,
    internalLinks,
    externalLinks,
    internalLinkCount: internalLinks.length,
    externalLinkCount: externalLinks.length,
    jsonLd,
    schemaTypes,
    microdataTypes,
    tables,
    lists,
    listItems,
    faqCandidates,
  };
}

// ---------- helpers ----------

function text($el) {
  return $el.text().replace(/\s+/g, ' ').trim();
}

function extractMainText($) {
  // Prefer <main>/<article> if present, else <body>.
  const main = $('main').first();
  const article = $('article').first();
  const target = main.length ? main : article.length ? article : $('body');

  // IMPORTANT: work on a CLONE so we never mutate the shared document.
  // (Removing nodes from `$` here would also wipe JSON-LD scripts, nav/footer
  // links, etc. that other extractors read afterwards.)
  const $clone = cheerio.load(target.html() || '');
  $clone('script, style, noscript, nav, footer, header, aside, svg').remove();
  return $clone.root().text().replace(/\s+/g, ' ').trim();
}

function countWords(str) {
  if (!str) return 0;
  return str.split(/\s+/).filter(Boolean).length;
}

function avg(nums) {
  if (!nums.length) return 0;
  return Math.round(nums.reduce((a, b) => a + b, 0) / nums.length);
}

function abs(href, baseUrl) {
  if (!href) return '';
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return '';
  }
}

function safeOrigin(url) {
  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

function isInternal(absolute, origin) {
  if (!origin) return false;
  try {
    return new URL(absolute).origin === origin;
  } catch {
    return false;
  }
}

/**
 * Tolerant JSON-LD parser. Strips BOM, HTML/JS comments and CDATA wrappers,
 * then falls back to removing trailing commas before giving up. Returns the
 * parsed value or null.
 */
function parseJsonLd(raw) {
  if (!raw || !raw.trim()) return null;
  const cleaned = raw
    .replace(/^﻿/, '')
    .replace(/<!\[CDATA\[/g, '')
    .replace(/\]\]>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    try {
      return JSON.parse(cleaned.replace(/,(\s*[}\]])/g, '$1')); // drop trailing commas
    } catch {
      return null;
    }
  }
}

function collectSchemaTypes(jsonLd) {
  const types = new Set();
  const walk = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) return node.forEach(walk);
    const t = node['@type'];
    if (t) (Array.isArray(t) ? t : [t]).forEach((x) => types.add(String(x)));
    for (const v of Object.values(node)) {
      if (v && typeof v === 'object') walk(v);
    }
  };
  jsonLd.forEach(walk);
  return [...types];
}

/** Detect FAQ-like Q/A blocks in the DOM (details/summary, or heading-as-question). */
function detectFaqDom($) {
  const candidates = [];
  $('details summary').each((_, el) => {
    const q = $(el).text().replace(/\s+/g, ' ').trim();
    if (q.includes('?')) candidates.push({ question: q, source: 'details' });
  });
  $('h2,h3,h4').each((_, el) => {
    const q = $(el).text().replace(/\s+/g, ' ').trim();
    if (q.endsWith('?') && q.length < 160) {
      candidates.push({ question: q, source: 'heading' });
    }
  });
  return candidates.slice(0, 50);
}
