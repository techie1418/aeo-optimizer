import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Table2, ChevronRight, ChevronDown, FileText, Newspaper, ExternalLink } from 'lucide-react';
import { scoreColor } from '../utils/score.js';

/**
 * Factors shown in the summary table. `evidence(signals)` returns a short string
 * describing where the data comes from for that factor, on a given page.
 */
const FACTORS = [
  { key: 'schema', label: 'Schema / Structured Data', evidence: (s) => (s.schemaTypes?.length ? `${s.schemaTypes.length} types: ${s.schemaTypes.slice(0, 4).join(', ')}` : 'no schema') },
  { key: 'semantic', label: 'Semantic / Entities', evidence: (s) => `${s.entityCount || 0} concepts${s.topKeywords?.length ? ` · ${s.topKeywords.slice(0, 4).join(', ')}` : ''}` },
  { key: 'faq', label: 'FAQ Optimization', evidence: (s) => (s.hasFaqSchema ? 'FAQ schema ✓' : `${s.questionCount || 0} question blocks`) },
  { key: 'featuredSnippet', label: 'Featured Snippet', evidence: (s) => `${s.conciseAnswers || 0} concise answers` },
  { key: 'aiReadability', label: 'AI Readability', evidence: (s) => `${s.wordCount || 0} words` },
  { key: 'eeat', label: 'E-E-A-T / Trust', evidence: () => 'trust & authority signals' },
  { key: 'voiceSearch', label: 'Voice Search', evidence: () => 'conversational readiness' },
  { key: 'internalLinking', label: 'Internal Linking', evidence: () => 'anchors & link depth' },
];

const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : 0);

function PageList({ title, icon: Icon, pages, factorKey, evidence, onPageClick }) {
  if (!pages.length) {
    return (
      <div>
        <h5 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
          <Icon className="h-4 w-4" /> {title} (0)
        </h5>
        <p className="rounded-lg bg-white/5 px-3 py-2 text-xs text-slate-500">No pages of this type.</p>
      </div>
    );
  }
  const sorted = [...pages].sort((a, b) => (b.scores?.[factorKey] ?? 0) - (a.scores?.[factorKey] ?? 0));
  return (
    <div>
      <h5 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
        <Icon className="h-4 w-4 text-brand-400" /> {title} ({pages.length})
      </h5>
      <ul className="max-h-72 space-y-1.5 overflow-auto pr-1">
        {sorted.map((p) => {
          const sc = p.scores?.[factorKey] ?? 0;
          const c = scoreColor(sc);
          return (
            <li
              key={p.url}
              onClick={() => onPageClick?.(p)}
              title="Click for this page's full report"
              className="cursor-pointer rounded-lg bg-white/5 p-2.5 transition hover:bg-white/10 hover:ring-1 hover:ring-brand-500/30"
            >
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-9 shrink-0 items-center justify-center rounded text-xs font-bold"
                  style={{ background: `${c.hex}22`, color: c.hex }}>{sc}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-slate-200">{p.title || p.url}</span>
                <a href={p.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                  className="shrink-0 text-slate-500 hover:text-brand-400">
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <p className="mt-1 truncate text-[11px] text-slate-500">{path(p.url)}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">{evidence(p.signals || {})}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Clickable factor summary table. Click any factor row to drill into exactly
 * which pages contribute that data — split into Blog posts vs Service pages.
 */
export default function FactorBreakdown({ site, focus, onPageClick }) {
  const [open, setOpen] = useState(null); // factor key
  const ref = useRef(null);
  const pages = site?.pages || [];

  // Open + scroll to a factor when the header bars deep-link into this table.
  useEffect(() => {
    if (!focus || !focus.key) return;
    setOpen(focus.key);
    ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [focus]);

  const rows = useMemo(
    () =>
      FACTORS.map((f) => ({
        ...f,
        score: avg(pages.map((p) => p.scores?.[f.key] ?? 0)),
      })),
    [pages]
  );

  const blog = pages.filter((p) => p.type === 'blog');
  const servicePages = pages.filter((p) => p.type !== 'blog');

  if (!pages.length) return null;

  return (
    <div ref={ref} className="card p-5">
      <div className="mb-4 flex items-center gap-2">
        <Table2 className="h-5 w-5 text-brand-400" />
        <h3 className="font-semibold text-slate-100">Factor Breakdown</h3>
        <span className="text-xs text-slate-500">click a factor to see which pages it comes from</span>
      </div>

      <div className="overflow-hidden rounded-xl border border-white/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-white/5 text-xs text-slate-400">
            <tr>
              <th className="px-4 py-2.5 font-medium">Factor</th>
              <th className="px-4 py-2.5 text-right font-medium">Site avg</th>
              <th className="px-4 py-2.5 text-right font-medium">Pages</th>
              <th className="w-8" />
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {rows.map((r) => {
              const c = scoreColor(r.score);
              const isOpen = open === r.key;
              return (
                <Fragment key={r.key}>
                  <tr
                    onClick={() => setOpen(isOpen ? null : r.key)}
                    className={`cursor-pointer transition hover:bg-white/5 ${isOpen ? 'bg-brand-600/10' : ''}`}
                  >
                    <td className="px-4 py-3 font-medium text-slate-200">{r.label}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-bold tabular-nums" style={{ color: c.hex }}>{r.score}</span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-400">{pages.length}</td>
                    <td className="px-2 text-slate-500">
                      {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                    </td>
                  </tr>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <tr>
                        <td colSpan={4} className="bg-ink-900/40 px-4 py-4">
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                          >
                            <p className="mb-3 text-xs text-slate-400">
                              Pages contributing to <strong className="text-slate-200">{r.label}</strong>, split by type:
                            </p>
                            <div className="grid gap-5 lg:grid-cols-2">
                              <PageList title="Service / Pages" icon={FileText} pages={servicePages} factorKey={r.key} evidence={r.evidence} onPageClick={onPageClick} />
                              <PageList title="Blog Posts" icon={Newspaper} pages={blog} factorKey={r.key} evidence={r.evidence} onPageClick={onPageClick} />
                            </div>
                          </motion.div>
                        </td>
                      </tr>
                    )}
                  </AnimatePresence>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function path(url) {
  try { return new URL(url).pathname || '/'; } catch { return url; }
}
