import { parse, bareHost, apexDomain, isSubdomain, sameRegistrableDomain, dirPath } from '../utils/url.js';

export const SCOPES = ['exact', 'path', 'domain', 'subdomains', 'full'];

export const SCOPE_LABELS = {
  exact: 'Exact URL',
  path: 'Path',
  domain: 'Domain',
  subdomains: 'Subdomains',
  full: 'Full Website',
};

/**
 * Build a predicate `(candidateUrl) => boolean` that decides whether a URL is
 * in-scope for crawling, given the seed URL and chosen scope.
 *
 *  - exact       only the seed URL itself
 *  - path        same host, pathname under the seed's directory
 *  - domain      apex host only (www === apex), subdomains excluded
 *  - subdomains  any host on the same registrable domain (incl. subdomains)
 *  - full        same host as the seed (entire site under that host)
 */
export function buildScopeMatcher(seedUrl, scope = 'exact') {
  const seed = parse(seedUrl);
  if (!seed) return () => false;

  const seedHost = seed.hostname.toLowerCase();
  const seedBare = bareHost(seedHost);
  const seedApex = apexDomain(seedHost);
  const seedDir = dirPath(seed.pathname);
  const seedKey = `${seedBare}${seed.pathname}`.replace(/\/$/, '');

  return (candidateUrl) => {
    const c = parse(candidateUrl);
    if (!c || !/^https?:$/.test(c.protocol)) return false;
    const host = c.hostname.toLowerCase();
    const bare = bareHost(host);

    switch (scope) {
      case 'exact':
        return `${bare}${c.pathname}`.replace(/\/$/, '') === seedKey;

      case 'path':
        return bare === seedBare && dirPath(c.pathname).startsWith(seedDir);

      case 'domain':
        // apex only — reject any subdomain
        return bare === seedApex && !isSubdomain(host);

      case 'subdomains':
        return sameRegistrableDomain(host, seedApex);

      case 'full':
        return bare === seedBare;

      default:
        return false;
    }
  };
}

/** Human-readable description of what a scope will crawl, for the report. */
export function describeScope(seedUrl, scope) {
  const u = parse(seedUrl);
  const host = u ? bareHost(u.hostname) : seedUrl;
  switch (scope) {
    case 'exact': return `Single page: ${seedUrl}`;
    case 'path': return `Path: ${host}${dirPath(u?.pathname || '/')}*`;
    case 'domain': return `Domain: ${apexDomain(host)} (subdomains excluded)`;
    case 'subdomains': return `All subdomains of ${apexDomain(host)}`;
    case 'full': return `Full website: ${host}`;
    default: return scope;
  }
}
