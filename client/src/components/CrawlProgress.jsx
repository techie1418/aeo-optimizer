import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, ChevronDown, X, Globe } from 'lucide-react';

const STATUS_LABEL = {
  queued: 'Queued…',
  crawling: 'Crawling pages',
  analyzing: 'Analyzing content',
  done: 'Done',
  error: 'Error',
};

function statusColor(s) {
  if (typeof s === 'number') return s >= 400 ? 'text-red-400' : 'text-emerald-400';
  if (s === 'noindex') return 'text-amber-400';
  if (s === 'error') return 'text-red-400';
  return 'text-slate-400';
}

/** Real-time crawl status: progress bar, ETA, live URL list, cancel. */
export default function CrawlProgress({ job, onCancel }) {
  const [open, setOpen] = useState(true);
  if (!job) return null;

  const { progress, status } = job;
  const max = progress.maxPages || Math.max(progress.crawled + progress.queued, 1);
  const pct = Math.min(100, Math.round((progress.crawled / max) * 100));
  const eta = progress.etaMs ? `${Math.ceil(progress.etaMs / 1000)}s` : '—';
  const urls = [...(progress.crawledUrls || [])].reverse();

  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-brand-400" />
          <span className="font-semibold text-slate-100">{STATUS_LABEL[status] || status}</span>
          <span className="chip bg-white/5 text-slate-300">{job.scope}</span>
        </div>
        <button onClick={onCancel} className="btn-ghost px-3 py-1.5 text-xs">
          <X className="h-3.5 w-3.5" /> Cancel
        </button>
      </div>

      {/* progress bar */}
      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-xs text-slate-400">
          <span>{progress.crawled} / {progress.maxPages || '?'} pages · depth {progress.depthReached} · {progress.queued} queued</span>
          <span>ETA {eta}</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-white/5">
          <motion.div
            className="h-full rounded-full bg-brand-500"
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </div>

      {progress.lastUrl && (
        <p className="mt-3 truncate text-xs text-slate-500">
          <Globe className="mr-1 inline h-3 w-3" /> {progress.lastUrl}
        </p>
      )}

      {/* live crawled URL list */}
      {urls.length > 0 && (
        <div className="mt-3">
          <button
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-200"
          >
            <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
            Crawled URLs ({urls.length})
          </button>
          <AnimatePresence initial={false}>
            {open && (
              <motion.ul
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-2 max-h-56 space-y-1 overflow-auto rounded-lg bg-ink-900/50 p-2"
              >
                {urls.map((u, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <span className={`font-mono ${statusColor(u.status)}`}>{u.status}</span>
                    <span className="truncate text-slate-400">{u.url}</span>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
