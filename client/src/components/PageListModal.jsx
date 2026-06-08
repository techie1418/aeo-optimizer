import { useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, FileText, Newspaper, ExternalLink } from 'lucide-react';
import { scoreColor } from '../utils/score.js';

/**
 * Lists all pages of a given type (e.g. all "page" or all "blog" URLs).
 * Clicking a row opens that page's full report.
 */
export default function PageListModal({ title, pages, onSelect, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);

  if (!pages) return null;
  const sorted = [...pages].sort((a, b) => a.overall - b.overall); // weakest first
  const avg = pages.length ? Math.round(pages.reduce((s, p) => s + p.overall, 0) / pages.length) : 0;

  return (
    <motion.div
      className="fixed inset-0 z-[100] flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose}
    >
      <motion.div
        className="card my-8 w-full max-w-2xl p-5"
        initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold text-slate-100">{title} ({pages.length})</h3>
          <div className="flex items-center gap-2">
            <span className="chip bg-white/5 text-slate-300">avg {avg}</span>
            <button onClick={onClose} className="btn-ghost px-2 py-2"><X className="h-4 w-4" /></button>
          </div>
        </div>
        <p className="mb-2 text-xs text-slate-500">Sorted weakest first · click a page for its full report</p>
        <ul className="max-h-[65vh] space-y-1.5 overflow-auto">
          {sorted.map((p) => {
            const c = scoreColor(p.overall);
            const TIcon = p.type === 'blog' ? Newspaper : FileText;
            return (
              <li key={p.url}>
                <button onClick={() => onSelect(p)}
                  className="flex w-full items-center gap-3 rounded-lg bg-white/5 p-2.5 text-left transition hover:bg-white/10 hover:ring-1 hover:ring-brand-500/30">
                  <span className="flex h-7 w-10 shrink-0 items-center justify-center rounded text-xs font-bold"
                    style={{ background: `${c.hex}22`, color: c.hex }}>{p.overall}</span>
                  <TIcon className="h-4 w-4 shrink-0 text-slate-500" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-slate-200">{p.title || p.url}</span>
                    <span className="block truncate text-xs text-slate-500">{path(p.url)}</span>
                  </span>
                  <a href={p.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                    className="shrink-0 text-slate-500 hover:text-brand-400"><ExternalLink className="h-3.5 w-3.5" /></a>
                </button>
              </li>
            );
          })}
        </ul>
      </motion.div>
    </motion.div>
  );
}

function path(url) {
  try { return new URL(url).pathname || '/'; } catch { return url; }
}
