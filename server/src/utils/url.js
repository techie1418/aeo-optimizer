/**
 * URL utilities shared by the crawler, scope matchers and queue.
 */

// A small set of multi-part public suffixes so apex detection works for the
// common cases (example.co.uk → example.co.uk, not co.uk). Not exhaustive.
const MULTI_TLD = new Set([
  'co.uk', 'org.uk', 'gov.uk', 'ac.uk', 'co.jp', 'co.in', 'com.au', 'com.br',
  'co.nz', 'co.za', 'com.sg', 'com.mx',
]);

export function normalizeUrl(url) {
  let u = String(url || '').trim();
  if (!u) throw new Error('URL is required.');
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    return new URL(u).toString();
  } catch {
    throw new Error(`Invalid URL: ${url}`);
  }
}

/** Parse to a URL object, returning null on failure. */
export function parse(url) {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** Hostname without a leading "www." */
export function bareHost(host) {
  return String(host || '').replace(/^www\./i, '').toLowerCase();
}

/** Registrable apex domain (handles a few common multi-part TLDs). */
export function apexDomain(host) {
  const h = bareHost(host);
  const parts = h.split('.');
  if (parts.length <= 2) return h;
  const lastTwo = parts.slice(-2).join('.');
  const lastThree = parts.slice(-3).join('.');
  if (MULTI_TLD.has(lastTwo)) return lastThree;
  return lastTwo;
}

/** Is `host` a subdomain (i.e. has labels in front of the apex)? */
export function isSubdomain(host) {
  return bareHost(host) !== apexDomain(host);
}

/** Two hosts share the same registrable domain. */
export function sameRegistrableDomain(a, b) {
  return apexDomain(a) === apexDomain(b);
}

/**
 * The "directory" of a path, used for PATH scope.
 * /blog/post      → /blog/
 * /blog/          → /blog/
 * /blog           → /blog/      (treat a trailing segment as its own folder root)
 * /               → /
 */
export function dirPath(pathname) {
  if (!pathname || pathname === '/') return '/';
  if (pathname.endsWith('/')) return pathname;
  // If the last segment looks like a file (has an extension), drop it.
  const segs = pathname.split('/');
  const last = segs[segs.length - 1];
  if (last.includes('.')) {
    segs.pop();
    return `${segs.join('/')}/` || '/';
  }
  return `${pathname}/`;
}

/**
 * Canonicalize a URL for de-duplication:
 * - lower-case host
 * - drop hash
 * - optionally strip the query string
 * - remove trailing slash (except root)
 */
export function canonicalKey(url, { includeQuery = true } = {}) {
  const u = parse(url);
  if (!u) return url;
  u.hash = '';
  if (!includeQuery) u.search = '';
  u.hostname = u.hostname.toLowerCase();
  let key = u.toString();
  // normalize trailing slash
  key = key.replace(/\/(\?|$)/, '$1');
  return key || url;
}

export const isHttp = (url) => /^https?:\/\//i.test(url);
