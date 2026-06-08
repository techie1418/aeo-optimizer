import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, ChevronDown, ChevronRight, Lightbulb, FileText, Newspaper } from 'lucide-react';
import { priorityColor, scoreColor } from '../utils/score.js';

/** Cross-module prioritized fix list, with per-issue drill-down to affected pages. */
export default function PriorityIssues({ issues, sitePages = [], modules = {}, onPageClick }) {
  const [openIdx, setOpenIdx] = useState(null);

  if (!issues?.length) {
    return (
      <div className="card p-5 text-sm text-slate-400">
        <AlertTriangle className="mb-2 h-5 w-5 text-emerald-400" />
        No critical issues detected. 🎉
      </div>
    );
  }

  const pagesForIssue = (issue) =>
    issue.moduleKey
      ? sitePages.filter((p) =>
          (p.modules?.[issue.moduleKey]?.issues || []).some((i) => i.title === issue.title)
        )
      : [];

  return (
    <div className="card p-5">
      <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-100">
        <AlertTriangle className="h-5 w-5 text-amber-400" />
        Prioritized fixes ({issues.length})
      </h3>
      <ul className="space-y-2">
        {issues.slice(0, 12).map((i, idx) => {
          const p = priorityColor(i.priority);
          const affected = pagesForIssue(i);
          const isOpen = openIdx === idx;
          const fix = modules[i.moduleKey]?.recommendations?.[0];
          return (
            <li key={idx} className="rounded-lg bg-white/5 p-3">
              <button
                onClick={() => affected.length && setOpenIdx(isOpen ? null : idx)}
                className={`flex w-full items-start gap-3 text-left ${affected.length ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <span className={`chip ${p.bg} ${p.text} shrink-0`}>{p.label}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-200">
                    {i.title} <span className="text-xs text-slate-500">· {i.module}</span>
                  </p>
                  <p className="text-sm text-slate-400">{i.detail}</p>
                </div>
                {affected.length > 0 && (
                  <span className="shrink-0 whitespace-nowrap text-xs text-brand-300">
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
                      {fix && (
                        <p className="mt-2 flex items-start gap-1.5 border-t border-white/5 pt-2 text-xs text-brand-200">
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-300" />
                          <span><strong>Fix:</strong> {fix}</span>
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
  );
}
