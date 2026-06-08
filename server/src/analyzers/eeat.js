import { result, issue, PRIORITY } from './helpers.js';

/**
 * Module 7 — E-E-A-T Analysis.
 * Experience, Expertise, Authoritativeness, Trustworthiness — scored from
 * author signals, about/contact presence, citations, HTTPS and trust markers.
 * Returns the blended score plus the four sub-scores.
 */
export function analyzeEeat(page) {
  const issues = [];
  const recs = [];
  const text = page.bodyText.slice(0, 8000).toLowerCase();
  const links = page.links;

  // --- Experience ---
  let experience = 0;
  const hasAuthorSchema = page.schemaTypes.some((t) => /Person|author/i.test(t)) ||
    page.jsonLd.some((n) => n && n.author);
  const authorWords = /\b(written by|author|by\s+[A-Z]|reviewed by|our team)\b/i.test(
    page.bodyText.slice(0, 4000)
  );
  if (hasAuthorSchema) experience += 50;
  if (authorWords) experience += 30;
  if (/\b(case study|in our experience|we tested|hands-on|first-hand)\b/i.test(text)) experience += 20;
  if (experience < 40) {
    issues.push(
      issue('Weak experience signals', 'No clear author/byline or first-hand experience markers.', PRIORITY.MEDIUM)
    );
    recs.push('Add a visible author byline and first-hand experience ("we tested…", case studies).');
  }

  // --- Expertise ---
  let expertise = 0;
  if (hasAuthorSchema) expertise += 30;
  if (page.wordCount >= 800) expertise += 30;
  if (page.headingCounts.h2 + page.headingCounts.h3 >= 4) expertise += 20;
  if (/\b(phd|md|certified|expert|specialist|credential|degree)\b/i.test(text)) expertise += 20;
  if (expertise < 40) {
    recs.push('Surface author credentials and demonstrate depth with thorough, well-structured coverage.');
  }

  // --- Authoritativeness ---
  let authority = 0;
  const externalAuthority = page.externalLinks.filter((l) =>
    /\.(gov|edu)\b/i.test(l.href) ||
    /(wikipedia|nih|who\.int|nature|sciencedirect|forbes|reuters)/i.test(l.href)
  ).length;
  const citations = page.externalLinks.length;
  if (citations >= 3) authority += 25;
  if (externalAuthority >= 1) authority += 35;
  const hasOrgSchema = page.schemaTypes.includes('Organization');
  if (hasOrgSchema) authority += 20;
  if (Object.keys(page.openGraph).length) authority += 20;
  if (authority < 40) {
    issues.push(
      issue('Low authority signals', 'Few outbound citations to authoritative (.gov/.edu/reputable) sources.', PRIORITY.MEDIUM)
    );
    recs.push('Cite authoritative external sources (.gov, .edu, established publications).');
  }

  // --- Trustworthiness ---
  let trust = 0;
  if (page.isHttps) trust += 25;
  else {
    issues.push(issue('Not served over HTTPS', 'HTTPS is a baseline trust requirement.', PRIORITY.HIGH));
    recs.push('Serve the site over HTTPS.');
  }
  const hasAbout = links.some((l) => /about/i.test(l.href) || /about/i.test(l.anchor));
  const hasContact = links.some((l) => /contact/i.test(l.href) || /contact/i.test(l.anchor));
  const hasPrivacy = links.some((l) => /privacy|terms|policy/i.test(l.href));
  if (hasAbout) trust += 25; else recs.push('Add/link an About page.');
  if (hasContact) trust += 25; else recs.push('Add/link a Contact page.');
  if (hasPrivacy) trust += 25; else recs.push('Add Privacy/Terms links (trust + compliance).');
  if (!hasAbout && !hasContact) {
    issues.push(
      issue('Missing trust pages', 'No About or Contact links found — key trust signals for E-E-A-T.', PRIORITY.HIGH)
    );
  }

  const subScores = {
    experience: clamp(experience),
    expertise: clamp(expertise),
    authority: clamp(authority),
    trust: clamp(trust),
  };
  const score = Math.round(
    (subScores.experience + subScores.expertise + subScores.authority + subScores.trust) / 4
  );

  return result({
    key: 'eeat',
    label: 'E-E-A-T',
    score,
    weight: 1.1,
    summary: `Experience ${subScores.experience}, Expertise ${subScores.expertise}, Authority ${subScores.authority}, Trust ${subScores.trust}.`,
    signals: {
      ...subScores,
      hasAuthorSchema,
      hasAbout,
      hasContact,
      hasPrivacy,
      isHttps: page.isHttps,
      externalAuthorityLinks: externalAuthority,
      citations,
    },
    issues,
    recommendations: dedupe(recs),
  });
}

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
const dedupe = (arr) => [...new Set(arr)];
