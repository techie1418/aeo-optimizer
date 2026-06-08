import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, ExternalLink, AlertTriangle, Lightbulb, FileText, Newspaper, Sparkles, Loader2, Copy, Check, Wand2, MessageSquareQuote, HelpCircle, Code2 } from 'lucide-react';
import ScoreGauge from './ScoreGauge.jsx';
import { scoreColor, priorityColor } from '../utils/score.js';
import { optimizePage } from '../api.js';

const MODULE_ORDER = [
  'featuredSnippet', 'aiReadability', 'faq', 'schema',
  'voiceSearch', 'eeat', 'semantic', 'internalLinking',
];

function Section({ icon: Icon, title, children }) {
  return (
    <div className="mb-3">
      <h5 className="mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
        <Icon className="h-4 w-4 text-brand-400" /> {title}
      </h5>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}

function CopyBtn({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}
      className="btn-ghost px-2 py-1 text-xs">
      {done ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}{done ? 'Copied' : 'Copy'}
    </button>
  );
}

/** Full single-page report shown when a page is clicked. */
export default function PageReportModal({ page, onClose }) {
  const [opt, setOpt] = useState(null);
  const [optLoading, setOptLoading] = useState(false);
  const [optError, setOptError] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);

  async function runOptimize() {
    if (!page?.url) return;
    setOptLoading(true); setOptError('');
    try {
      setOpt(await optimizePage(page.url, true));
    } catch (e) {
      setOptError(e.response?.data?.error || e.message || 'Optimization failed.');
    } finally {
      setOptLoading(false);
    }
  }

  if (!page) return null;
  const modules = page.modules || {};
  const issues = page.prioritizedIssues || [];
  const TypeIcon = page.type === 'blog' ? Newspaper : FileText;

  // Consolidated, de-duplicated fix suggestions for this page (from weakest
  // modules first so the highest-impact fixes lead).
  const suggestions = [
    ...new Set(
      Object.values(modules)
        .filter((m) => m && m.score < 80)
        .sort((a, b) => a.score - b.score)
        .flatMap((m) => m.recommendations || [])
    ),
  ].slice(0, 10);

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
        onClick={onClose}
      >
        <motion.div
          className="card my-8 w-full max-w-3xl p-6"
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.98 }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* header */}
          <div className="flex items-start gap-4">
            <ScoreGauge score={page.overall} grade={page.grade} size={96} stroke={9} />
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex items-center gap-2">
                <span className="chip bg-white/5 capitalize text-slate-300">
                  <TypeIcon className="h-3.5 w-3.5" /> {page.type}
                </span>
                <span className="text-xs text-slate-500">Page report</span>
              </div>
              <h3 className="truncate text-lg font-bold text-slate-100">{page.title || page.url}</h3>
              <a href={page.url} target="_blank" rel="noreferrer"
                className="mt-0.5 inline-flex items-center gap-1 truncate text-sm text-brand-300 hover:underline">
                {page.url} <ExternalLink className="h-3.5 w-3.5 shrink-0" />
              </a>
              {/* per-module score chips */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {MODULE_ORDER.map((k) => modules[k] && (
                  <span key={k} className="chip bg-white/5"
                    style={{ color: scoreColor(modules[k].score).hex }}>
                    {modules[k].label?.split(' ')[0] || k}: {modules[k].score}
                  </span>
                ))}
              </div>
            </div>
            <button onClick={onClose} className="btn-ghost shrink-0 px-2 py-2"><X className="h-4 w-4" /></button>
          </div>

          {/* prioritized issues for this page */}
          {issues.length > 0 && (
            <div className="mt-5">
              <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
                <AlertTriangle className="h-4 w-4 text-amber-400" /> Issues on this page ({issues.length})
              </h4>
              <ul className="space-y-1.5">
                {issues.map((i, idx) => {
                  const p = priorityColor(i.priority);
                  return (
                    <li key={idx} className="flex items-start gap-2 rounded-lg bg-white/5 p-2.5">
                      <span className={`chip ${p.bg} ${p.text} shrink-0`}>{p.label}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-200">{i.title}
                          <span className="ml-1 text-xs text-slate-500">· {i.module}</span></p>
                        <p className="text-xs text-slate-400">{i.detail}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {/* consolidated suggestions for this page */}
          {suggestions.length > 0 && (
            <div className="mt-5 rounded-xl border border-brand-500/20 bg-brand-500/10 p-3">
              <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-brand-100">
                <Lightbulb className="h-4 w-4 text-brand-300" /> Recommended fixes for this page ({suggestions.length})
              </h4>
              <ul className="space-y-1.5">
                {suggestions.map((sug, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm text-slate-200">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[10px] font-bold text-white">{idx + 1}</span>
                    {sug}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* on-demand content optimization for this page */}
          <div className="mt-5">
            {!opt && (
              <button onClick={runOptimize} disabled={optLoading} className="btn-primary w-full py-2.5">
                {optLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {optLoading ? 'Analyzing this page…' : 'Optimize this page — get section-by-section content'}
              </button>
            )}
            {optError && <p className="mt-2 text-sm text-red-300">{optError}</p>}

            {opt && (
              <div className="rounded-xl border border-brand-500/20 bg-brand-500/[0.07] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    <Sparkles className="h-4 w-4 text-brand-300" /> Content optimization
                  </h4>
                  <span className={`chip ${opt.recommendations?.ai?.used ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
                    {opt.recommendations?.ai?.used ? `${opt.recommendations.ai.provider} · ${opt.recommendations.ai.model}` : 'heuristic mode'}
                  </span>
                </div>
                {opt.recommendations?.summary && (
                  <p className="mb-4 text-sm leading-relaxed text-slate-300">{opt.recommendations.summary}</p>
                )}

                {opt.recommendations?.rewrittenHeadings?.length > 0 && (
                  <Section icon={Wand2} title="Headings to optimize">
                    {opt.recommendations.rewrittenHeadings.map((h, i) => (
                      <div key={i} className="rounded-lg bg-white/5 p-2.5 text-sm">
                        <p className="text-slate-500 line-through">{h.original}</p>
                        <p className="mt-1 font-medium text-emerald-300">{h.improved}</p>
                      </div>
                    ))}
                  </Section>
                )}

                {opt.recommendations?.snippetAnswers?.length > 0 && (
                  <Section icon={MessageSquareQuote} title="Snippet-ready answers to add">
                    {opt.recommendations.snippetAnswers.map((s, i) => (
                      <div key={i} className="rounded-lg bg-white/5 p-2.5 text-sm">
                        <p className="font-medium text-slate-200">{s.question}</p>
                        <p className="mt-1 text-slate-400">{s.answer}</p>
                      </div>
                    ))}
                  </Section>
                )}

                {opt.recommendations?.suggestedFaqs?.length > 0 && (
                  <Section icon={HelpCircle} title="FAQ section to add">
                    {opt.recommendations.suggestedFaqs.map((f, i) => (
                      <div key={i} className="rounded-lg bg-white/5 p-2.5 text-sm">
                        <p className="font-medium text-slate-200">{f.question}</p>
                        <p className="mt-1 text-slate-400">{f.answer}</p>
                      </div>
                    ))}
                  </Section>
                )}

                {opt.recommendations?.schemaSuggestion && (
                  <div className="mb-3">
                    <div className="mb-1.5 flex items-center justify-between">
                      <h5 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        <Code2 className="h-4 w-4 text-brand-400" /> Schema markup to add
                      </h5>
                      <CopyBtn text={opt.recommendations.schemaSuggestion} />
                    </div>
                    <pre className="max-h-56 overflow-auto rounded-lg bg-ink-900/70 p-3 text-[11px] leading-relaxed text-slate-300">
                      {opt.recommendations.schemaSuggestion}
                    </pre>
                  </div>
                )}

                {opt.recommendations?.toneImprovements?.length > 0 && (
                  <Section icon={MessageSquareQuote} title="Tone & wording">
                    <ul className="space-y-1">
                      {opt.recommendations.toneImprovements.map((t, i) => (
                        <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                          <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />{t}
                        </li>
                      ))}
                    </ul>
                  </Section>
                )}

                {!opt.recommendations?.ai?.used && (
                  <p className="mt-2 text-[11px] text-slate-500">
                    Tip: add an Anthropic/OpenAI key to get fully AI-written, page-specific copy instead of these templates.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* per-module detail */}
          <div className="mt-5 space-y-3">
            <h4 className="text-sm font-semibold text-slate-200">Module breakdown</h4>
            {MODULE_ORDER.map((k) => {
              const m = modules[k];
              if (!m) return null;
              const c = scoreColor(m.score);
              return (
                <div key={k} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-10 items-center justify-center rounded text-xs font-bold"
                      style={{ background: `${c.hex}22`, color: c.hex }}>{m.score}</span>
                    <span className="font-medium text-slate-200">{m.label}</span>
                  </div>
                  {m.issues?.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {m.issues.map((i, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-400">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400/80" />
                          <span><strong className="text-slate-300">{i.title}</strong> — {i.detail}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {m.recommendations?.length > 0 && (
                    <ul className="mt-2 space-y-1">
                      {m.recommendations.slice(0, 4).map((r, idx) => (
                        <li key={idx} className="flex items-start gap-2 text-xs text-slate-300">
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-400" />{r}
                        </li>
                      ))}
                    </ul>
                  )}
                  {!m.issues?.length && !m.recommendations?.length && (
                    <p className="mt-1 text-xs text-emerald-400/80">No issues detected.</p>
                  )}
                </div>
              );
            })}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
