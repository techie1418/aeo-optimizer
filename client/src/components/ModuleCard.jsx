import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, ChevronRight, AlertTriangle, Lightbulb, Info, FileText, Newspaper } from 'lucide-react';
import { scoreColor, priorityColor } from '../utils/score.js';
import { scoreInfo } from '../utils/scoreInfo.js';

/** Expandable card for a single analyzer module. */
export default function ModuleCard({ module, sitePages = [], onPageClick }) {
  const [open, setOpen] = useState(false);
  const [openIssue, setOpenIssue] = useState(null);
  const [showHow, setShowHow] = useState(false);
  const color = scoreColor(module.score);
  const info = scoreInfo(module.key);

  // Pages affected by a given issue title (for the per-issue page list).
  const pagesForIssue = (title) =>
    sitePages.filter((p) =>
      (p.modules?.[module.key]?.issues || []).some((i) => i.title === title)
    );

  return (
    <div className="card overflow-hidden">
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center gap-4 p-4 text-left">
        <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-sm font-bold ring-1 ${color.bg} ${color.ring}`}>
          <span style={{ color: color.hex }}>{module.score}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate font-semibold text-slate-100">{module.label}</h3>
            <span className={`chip ${color.bg}`} style={{ color: color.hex }}>{color.label}</span>
          </div>
          <p className="truncate text-sm text-slate-400">{module.summary}</p>
        </div>
        {(module.issues?.length > 0 || module.recommendations?.length > 0) && (
          <div className="hidden shrink-0 items-center gap-3 text-xs text-slate-400 sm:flex">
            {module.issues?.length > 0 && (
              <span className="inline-flex items-center gap-1"><AlertTriangle className="h-3.5 w-3.5 text-amber-400" />{module.issues.length}</span>
            )}
            {module.recommendations?.length > 0 && (
              <span className="inline-flex items-center gap-1"><Lightbulb className="h-3.5 w-3.5 text-brand-400" />{module.recommendations.length}</span>
            )}
          </div>
        )}
        <ChevronDown className={`h-5 w-5 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <div className="h-1 w-full bg-white/5">
        <div className="h-full rounded-r-full" style={{ width: `${module.score}%`, background: color.hex }} />
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }} className="overflow-hidden"
          >
            <div className="space-y-4 border-t border-white/10 p-4">
              {/* How this score is calculated */}
              {info && (
                <div>
                  <button onClick={() => setShowHow((v) => !v)}
                    className="flex w-full items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400 hover:text-slate-200">
                    <Info className="h-3.5 w-3.5 text-brand-400" />
                    How this score is calculated
                    <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showHow ? 'rotate-180' : ''}`} />
                  </button>
                  <AnimatePresence initial={false}>
                    {showHow && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                        <div className="mt-2 rounded-lg border border-white/10 bg-white/[0.03] p-3">
                          <p className="mb-2 text-sm text-slate-300">{info.summary}</p>
                          <ul className="space-y-1">
                            {info.factors.map((f, i) => (
                              <li key={i} className="flex items-start gap-2 text-xs text-slate-400">
                                <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400/70" />{f}
                              </li>
                            ))}
                          </ul>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Problems detected — each clickable to list affected pages */}
              {module.issues?.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Problems detected</h4>
                  <ul className="space-y-2">
                    {module.issues.map((i, idx) => {
                      const p = priorityColor(i.priority);
                      const affected = pagesForIssue(i.title);
                      const isOpen = openIssue === idx;
                      return (
                        <li key={idx} className="rounded-lg bg-white/5 p-3">
                          <button
                            onClick={() => affected.length && setOpenIssue(isOpen ? null : idx)}
                            className={`flex w-full items-start gap-2 text-left ${affected.length ? 'cursor-pointer' : 'cursor-default'}`}
                          >
                            <span className={`chip ${p.bg} ${p.text} shrink-0`}>{p.label}</span>
                            <span className="min-w-0 flex-1">
                              <span className="font-medium text-slate-200">{i.title}</span>
                              <span className="mt-0.5 block text-sm text-slate-400">{i.detail}</span>
                            </span>
                            {affected.length > 0 && (
                              <span className="shrink-0 text-xs text-brand-300">
                                {isOpen ? <ChevronDown className="inline h-3.5 w-3.5" /> : <ChevronRight className="inline h-3.5 w-3.5" />} {affected.length} page(s)
                              </span>
                            )}
                          </button>

                          <AnimatePresence initial={false}>
                            {isOpen && affected.length > 0 && (
                              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}>
                                <div className="mt-2.5 rounded-lg bg-ink-900/50 p-2.5">
                                  <p className="mb-1.5 text-[11px] uppercase tracking-wide text-slate-500">
                                    Pages with this issue — click to open the page report
                                  </p>
                                  <ul className="max-h-56 space-y-1 overflow-auto">
                                    {affected.map((pg) => {
                                      const c = scoreColor(pg.overall);
                                      const TIcon = pg.type === 'blog' ? Newspaper : FileText;
                                      return (
                                        <li key={pg.url}>
                                          <button onClick={() => onPageClick?.(pg)}
                                            className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left transition hover:bg-white/10">
                                            <span className="flex h-5 w-8 shrink-0 items-center justify-center rounded text-[11px] font-bold"
                                              style={{ background: `${c.hex}22`, color: c.hex }}>{pg.overall}</span>
                                            <TIcon className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                                            <span className="min-w-0 flex-1 truncate text-xs text-slate-300">{pg.title || pg.url}</span>
                                            <span className="shrink-0 text-[10px] capitalize text-slate-500">{pg.type}</span>
                                          </button>
                                        </li>
                                      );
                                    })}
                                  </ul>
                                  {module.recommendations?.length > 0 && (
                                    <p className="mt-2 flex items-start gap-1.5 border-t border-white/5 pt-2 text-xs text-brand-200">
                                      <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-300" />
                                      <span><strong>Fix:</strong> {module.recommendations[0]}</span>
                                    </p>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              {module.recommendations?.length > 0 && (
                <div>
                  <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Fix recommendations</h4>
                  <ul className="space-y-1.5">
                    {module.recommendations.map((r, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-sm text-slate-300">
                        <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" /><span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {module.signals && (
                <details className="text-xs text-slate-500">
                  <summary className="cursor-pointer select-none hover:text-slate-300">Raw signals</summary>
                  <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-ink-900/60 p-3 text-[11px] leading-relaxed text-slate-400">
                    {JSON.stringify(module.signals, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
