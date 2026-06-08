import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Network, ChevronDown, TrendingUp, TrendingDown, Unlink, FileSearch } from 'lucide-react';
import { scoreColor } from '../utils/score.js';

function Stat({ label, value, sub }) {
  return (
    <div className="rounded-xl bg-white/5 p-3 text-center">
      <div className="text-2xl font-bold text-slate-100 tabular-nums">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
      {sub && <div className="text-[11px] text-slate-600">{sub}</div>}
    </div>
  );
}

function PageRow({ p, onPageClick }) {
  const c = scoreColor(p.overall);
  return (
    <li
      onClick={() => onPageClick?.(p)}
      title={onPageClick ? "Click for this page's full report" : undefined}
      className={`flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2 ${onPageClick ? 'cursor-pointer transition hover:bg-white/10 hover:ring-1 hover:ring-brand-500/30' : ''}`}
    >
      <span className="flex h-7 w-9 shrink-0 items-center justify-center rounded text-xs font-bold"
        style={{ background: `${c.hex}22`, color: c.hex }}>
        {p.overall}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm text-slate-200">{p.title || p.url}</span>
        <span className="block truncate text-xs text-slate-500">{p.url}</span>
      </span>
      <span className="shrink-0 text-xs text-slate-500">d{p.depth}</span>
    </li>
  );
}

/** Site-wide crawl overview — only rendered for multi-page reports. */
export default function SiteOverview({ site, onPageClick, onTypeClick }) {
  const [showUrls, setShowUrls] = useState(false);
  if (!site) return null;
  const crawl = site.crawlability;
  const cColor = scoreColor(crawl.score);

  return (
    <div className="card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Network className="h-5 w-5 text-brand-400" />
          <h3 className="font-semibold text-slate-100">Site Crawl Overview</h3>
        </div>
        <span className="chip bg-white/5 text-slate-300">{site.scopeDescription}</span>
      </div>

      {site.truncated && (
        <p className="mb-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
          Crawl hit the max-pages limit ({site.settings.maxPages}). Increase it in advanced settings for fuller coverage.
        </p>
      )}

      {/* key stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Pages crawled" value={site.pagesCrawled} />
        <Stat label="Crawl depth" value={site.depthReached} />
        <Stat label="Internal links" value={site.internalLinksDiscovered} />
        <Stat label="Broken links" value={site.brokenLinkCount} />
        <div className="rounded-xl p-3 text-center ring-1" style={{ background: `${cColor.hex}14`, borderColor: cColor.ring }}>
          <div className="text-2xl font-bold tabular-nums" style={{ color: cColor.hex }}>{crawl.score}</div>
          <div className="text-xs text-slate-400">Crawlability</div>
        </div>
        <Stat label="Site-wide AEO" value={site.siteWideScore} />
      </div>

      {/* page-type breakdown — clickable */}
      {site.pageTypes && Object.keys(site.pageTypes).length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs uppercase tracking-wide text-slate-500">Page types:</span>
          {Object.entries(site.pageTypes)
            .sort((a, b) => b[1] - a[1])
            .map(([type, count]) => (
              <button
                key={type}
                onClick={() => onTypeClick?.(type)}
                title={onTypeClick ? `View all ${type} pages` : undefined}
                className={`chip bg-white/5 text-slate-300 capitalize ${onTypeClick ? 'cursor-pointer transition hover:bg-white/10 hover:ring-1 hover:ring-brand-500/30' : ''}`}
              >
                {type === 'blog' ? '📝' : type === 'team' ? '👤' : type === 'product' ? '🛍️' : '📄'} {type}: <strong className="ml-1 text-slate-100">{count}</strong>
              </button>
            ))}
        </div>
      )}

      {/* top / weakest pages */}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <TrendingUp className="h-4 w-4 text-emerald-400" /> Top performing pages
          </h4>
          <ul className="space-y-1.5">
            {site.topPages.map((p) => <PageRow key={p.url} p={p} onPageClick={onPageClick} />)}
          </ul>
        </div>
        <div>
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <TrendingDown className="h-4 w-4 text-red-400" /> Weakest AEO pages
          </h4>
          <ul className="space-y-1.5">
            {site.weakestPages.map((p) => <PageRow key={p.url} p={p} onPageClick={onPageClick} />)}
          </ul>
        </div>
      </div>

      {/* broken links */}
      {site.brokenLinks.length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <Unlink className="h-4 w-4 text-red-400" /> Broken links
          </h4>
          <ul className="space-y-1">
            {site.brokenLinks.slice(0, 10).map((b, i) => (
              <li key={i} className="flex items-center gap-2 rounded bg-red-500/5 px-2 py-1 text-xs">
                <span className="font-mono text-red-400">{b.status || 'ERR'}</span>
                <span className="truncate text-slate-400">{b.url}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* full crawled list */}
      <div className="mt-4">
        <button
          onClick={() => setShowUrls((v) => !v)}
          className="flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-slate-200"
        >
          <FileSearch className="h-4 w-4" />
          <ChevronDown className={`h-3.5 w-3.5 transition-transform ${showUrls ? 'rotate-180' : ''}`} />
          All crawled URLs ({site.crawledUrls.length})
        </button>
        <AnimatePresence initial={false}>
          {showUrls && (
            <motion.ul
              initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              className="mt-2 max-h-64 space-y-1 overflow-auto rounded-lg bg-ink-900/50 p-2"
            >
              {site.crawledUrls.map((u, i) => {
                const c = scoreColor(u.overall);
                return (
                  <li key={i} className="flex items-center gap-2 text-xs">
                    <span className="w-7 shrink-0 font-bold tabular-nums" style={{ color: c.hex }}>{u.overall}</span>
                    <span className="w-8 shrink-0 text-slate-600">d{u.depth}</span>
                    <span className="truncate text-slate-400">{u.url}</span>
                  </li>
                );
              })}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
