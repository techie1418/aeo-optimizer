import { useState } from 'react';
import { Search, Sparkles, Loader2, SlidersHorizontal } from 'lucide-react';
import ScopeSelector from './ScopeSelector.jsx';
import CrawlSettings from './CrawlSettings.jsx';
import CountrySelector from './CountrySelector.jsx';

export default function UrlForm({
  onAnalyze, loading, withAI, setWithAI,
  scope, setScope, settings, setSettings,
  country, setCountry,
}) {
  const [url, setUrl] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const trimmed = url.trim();
    if (trimmed) onAnalyze(trimmed);
  };

  return (
    <form onSubmit={submit} className="card relative z-30 p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
        {/* Scope dropdown — beside the URL input */}
        <ScopeSelector scope={scope} setScope={setScope} disabled={loading} />

        {/* URL input */}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Enter a URL to audit (e.g. example.com/blog/post)"
            className="h-full w-full rounded-xl border border-white/10 bg-ink-900/60 py-3 pl-11 pr-4 text-slate-100 placeholder-slate-500 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30"
            disabled={loading}
          />
        </div>

        <button type="submit" className="btn-primary px-6 py-3" disabled={loading}>
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />}
          {loading ? 'Analyzing…' : 'Run AEO Audit'}
        </button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500">Market:</span>
          <CountrySelector country={country} setCountry={setCountry} disabled={loading} />
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-400">
          <input
            type="checkbox"
            checked={withAI}
            onChange={(e) => setWithAI(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-ink-900 text-brand-600"
          />
          Generate AI rewrites & recommendations
        </label>
        <button
          type="button"
          onClick={() => setShowSettings((v) => !v)}
          className="inline-flex items-center gap-1.5 text-sm text-slate-400 hover:text-brand-300"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {showSettings ? 'Hide' : 'Advanced'} crawl settings
        </button>
      </div>

      <CrawlSettings
        open={showSettings}
        settings={settings}
        setSettings={setSettings}
        singlePage={scope === 'exact'}
      />
    </form>
  );
}
