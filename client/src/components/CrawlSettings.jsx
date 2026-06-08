import { motion, AnimatePresence } from 'framer-motion';
import { Settings2 } from 'lucide-react';

export const DEFAULT_SETTINGS = {
  maxDepth: 4,
  maxPages: 50,
  includeQuery: true,
  respectRobots: true,
  includeNoindex: false,
  useSitemap: true,
  includeArchives: false,
};

function NumberField({ label, value, onChange, min, max, hint }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-slate-400">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Math.max(min, Math.min(max, Number(e.target.value) || min)))}
        className="w-full rounded-lg border border-white/10 bg-ink-900/60 px-3 py-2 text-sm text-slate-100 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
      />
      {hint && <span className="mt-1 block text-[11px] text-slate-600">{hint}</span>}
    </label>
  );
}

function Toggle({ label, checked, onChange, hint }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-lg bg-white/5 p-3">
      <span>
        <span className="block text-sm text-slate-200">{label}</span>
        {hint && <span className="block text-[11px] text-slate-500">{hint}</span>}
      </span>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`relative mt-0.5 h-5 w-9 shrink-0 rounded-full transition ${checked ? 'bg-brand-600' : 'bg-white/15'}`}
        aria-pressed={checked}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${checked ? 'left-4' : 'left-0.5'}`} />
      </button>
    </label>
  );
}

/** Collapsible advanced crawl settings panel. */
export default function CrawlSettings({ open, settings, setSettings, singlePage }) {
  const update = (patch) => setSettings((s) => ({ ...s, ...patch }));

  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="overflow-hidden"
        >
          <div className="mt-3 rounded-xl border border-white/10 bg-ink-900/40 p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <Settings2 className="h-4 w-4 text-brand-400" /> Advanced crawl settings
            </div>

            {singlePage && (
              <p className="mb-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                Depth & max-pages apply to multi-page scopes. In <strong>Exact URL</strong> mode only the single page is analyzed.
              </p>
            )}

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <NumberField label="Crawl depth" value={settings.maxDepth} min={0} max={10}
                onChange={(v) => update({ maxDepth: v })} hint="0–10 clicks from start" />
              <NumberField label="Max pages" value={settings.maxPages} min={1} max={1000}
                onChange={(v) => update({ maxPages: v })} hint="up to 1000" />
              <Toggle label="Include query params" checked={settings.includeQuery}
                onChange={(v) => update({ includeQuery: v })} hint="treat ?a=1 as distinct" />
              <Toggle label="Respect robots.txt" checked={settings.respectRobots}
                onChange={(v) => update({ respectRobots: v })} hint="skip disallowed paths" />
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Toggle label="Use sitemap.xml" checked={settings.useSitemap !== false}
                onChange={(v) => update({ useSitemap: v })} hint="crawl exactly the sitemap's pages" />
              <Toggle label="Include archive pages" checked={settings.includeArchives === true}
                onChange={(v) => update({ includeArchives: v })} hint="category / tag / author listing pages" />
              <Toggle label="Include noindex pages" checked={settings.includeNoindex}
                onChange={(v) => update({ includeNoindex: v })} hint="analyze pages marked noindex" />
            </div>
            {settings.useSitemap !== false && (
              <p className="mt-3 rounded-lg bg-brand-500/10 px-3 py-2 text-xs text-brand-200">
                When <strong>Use sitemap.xml</strong> is on, the crawl analyzes exactly the pages listed in your
                sitemap (no pagination/query duplicates) — so the page count matches your sitemap.
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
