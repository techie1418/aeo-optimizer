import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Radar, AlertCircle } from 'lucide-react';
import * as api from './api.js';
import { exportToPdf, exportToCsv } from './utils/export.js';
import { DEFAULT_SETTINGS } from './components/CrawlSettings.jsx';
import { DEFAULT_COUNTRY } from './utils/countries.js';

import UrlForm from './components/UrlForm.jsx';
import CrawlProgress from './components/CrawlProgress.jsx';
import OverallHero from './components/OverallHero.jsx';
import SiteOverview from './components/SiteOverview.jsx';
import DataForSeoCard from './components/DataForSeoCard.jsx';
import FactorBreakdown from './components/FactorBreakdown.jsx';
import PageReportModal from './components/PageReportModal.jsx';
import PageListModal from './components/PageListModal.jsx';
import AiInsightsPanel from './components/AiInsightsPanel.jsx';
import Login from './components/Login.jsx';
import { historyDeltas } from './utils/insights.js';
import { getToken, logout } from './api.js';
import AiVisibilityCard from './components/AiVisibilityCard.jsx';
import PriorityIssues from './components/PriorityIssues.jsx';
import SerpPreview from './components/SerpPreview.jsx';
import Recommendations from './components/Recommendations.jsx';
import ModuleCard from './components/ModuleCard.jsx';
import History from './components/History.jsx';

const MODULE_ORDER = [
  'featuredSnippet', 'aiReadability', 'faq', 'schema',
  'voiceSearch', 'eeat', 'semantic', 'internalLinking',
];

export default function App() {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [job, setJob] = useState(null);
  const [error, setError] = useState('');
  const [withAI, setWithAI] = useState(true);
  const [scope, setScope] = useState('exact');
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [history, setHistory] = useState([]);
  const [health, setHealth] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('all'); // all | issues | good
  const [factorFocus, setFactorFocus] = useState(null); // { key, n } — deep-link from header bars
  const [selectedPage, setSelectedPage] = useState(null); // per-page report modal
  const [pageListType, setPageListType] = useState(null); // page-type list modal
  const [authed, setAuthed] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const reportRef = useRef(null);
  const cancelRef = useRef({ aborted: false });
  const activeJobId = useRef(null);

  useEffect(() => {
    const onUnauth = () => setAuthed(false);
    window.addEventListener('aeo-unauthorized', onUnauth);
    api.getHealth()
      .then((h) => {
        setHealth(h);
        if (!h.authRequired || getToken()) setAuthed(true);
      })
      .catch(() => setAuthed(true)) // server unreachable — let the app surface errors
      .finally(() => setAuthChecked(true));
    return () => window.removeEventListener('aeo-unauthorized', onUnauth);
  }, []);

  useEffect(() => {
    if (authed) refreshHistory();
  }, [authed]);

  const refreshHistory = () => api.getHistory().then(setHistory).catch(() => {});

  async function handleAnalyze(url) {
    setLoading(true);
    setError('');
    setReport(null);
    setJob(null);
    cancelRef.current = { aborted: false };
    try {
      const settingsWithMarket = {
        ...settings,
        locationCode: country?.code,
        languageCode: country?.lang,
      };
      const started = await api.startAnalysis({ url, scope, settings: settingsWithMarket, withAI });
      activeJobId.current = started.id;
      setJob(started);
      const finalReport = await api.pollJob(
        started.id,
        (j) => setJob(j),
        { signal: cancelRef.current }
      );
      setReport(finalReport);
      setJob(null);
      refreshHistory();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      if (e.message === 'cancelled') setError('Crawl cancelled.');
      else setError(e.response?.data?.error || e.message || 'Analysis failed.');
      setJob(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleCancel() {
    cancelRef.current.aborted = true;
    if (activeJobId.current) api.cancelJob(activeJobId.current).catch(() => {});
  }

  async function handleSelect(id) {
    setLoading(true);
    setJob(null);
    try {
      setReport(await api.getReport(id));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id) {
    await api.deleteReport(id).catch(() => {});
    if (report?.id === id) setReport(null);
    refreshHistory();
  }

  async function handleExportPdf() {
    setExporting(true);
    try {
      await exportToPdf(reportRef.current, `aeo-${hostname(report.url)}.pdf`);
    } finally {
      setExporting(false);
    }
  }

  const isMultiPage = report?.site && report.site.pagesCrawled > 1;

  // Auth gate: show login when the deployment is password-protected.
  if (!authChecked) return null;
  if (health?.authRequired && !authed) {
    return <Login onSuccess={() => setAuthed(true)} />;
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 shadow-glow">
            <Radar className="h-6 w-6 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight text-slate-50">AEO Optimizer</h1>
            <p className="text-xs text-slate-400">AI Answer Engine Optimization audit</p>
          </div>
        </div>
        {health && (
          <div className="hidden items-center gap-4 text-xs text-slate-400 sm:flex">
            <span className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${health.ai.enabled ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              AI: {health.ai.enabled ? `${health.ai.provider} · ${health.ai.model}` : 'heuristic mode'}
            </span>
            {health.dataforseo?.enabled && (
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                DataForSEO
              </span>
            )}
            {health.authRequired && (
              <button
                onClick={() => { logout(); setAuthed(false); }}
                className="rounded-md border border-white/10 px-2 py-1 text-slate-400 transition hover:bg-white/5 hover:text-slate-200"
              >
                Log out
              </button>
            )}
          </div>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
        <div className="space-y-6">
          <UrlForm
            onAnalyze={handleAnalyze}
            loading={loading}
            withAI={withAI}
            setWithAI={setWithAI}
            scope={scope}
            setScope={setScope}
            settings={settings}
            setSettings={setSettings}
            country={country}
            setCountry={setCountry}
          />

          {error && (
            <div className="card flex items-center gap-3 border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">
              <AlertCircle className="h-5 w-5 shrink-0 text-red-400" />
              {error}
            </div>
          )}

          {job && job.status !== 'done' && <CrawlProgress job={job} onCancel={handleCancel} />}

          {report && (
            <motion.div
              ref={reportRef}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <OverallHero
                report={report}
                onExportPdf={handleExportPdf}
                onExportCsv={() => exportToCsv(report, `aeo-${hostname(report.url)}.csv`)}
                exporting={exporting}
                onCategoryClick={isMultiPage ? (key) => setFactorFocus({ key, n: Date.now() }) : undefined}
              />

              {isMultiPage && <SiteOverview site={report.site} onPageClick={setSelectedPage} onTypeClick={setPageListType} />}

              {isMultiPage && <FactorBreakdown site={report.site} focus={factorFocus} onPageClick={setSelectedPage} />}

              <AiInsightsPanel report={report} />

              {report.dataforseo?.enabled && <DataForSeoCard data={report.dataforseo} />}

              <div className="grid gap-6 lg:grid-cols-2">
                <AiVisibilityCard aiVisibility={report.modules.aiVisibility} />
                <PriorityIssues
                  issues={report.scores.prioritizedIssues}
                  sitePages={report.site?.pages || []}
                  modules={report.modules}
                  onPageClick={setSelectedPage}
                />
              </div>

              <SerpPreview serp={report.serpPreview} />

              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-400">
                    {isMultiPage ? 'Audit modules (site-wide averages)' : 'Audit modules'}
                  </h3>
                  <div className="flex gap-1 rounded-lg border border-white/10 bg-white/5 p-0.5 text-xs">
                    {[
                      { k: 'all', label: 'All' },
                      { k: 'issues', label: 'Needs work' },
                      { k: 'good', label: 'Good' },
                    ].map((f) => (
                      <button
                        key={f.k}
                        onClick={() => setModuleFilter(f.k)}
                        className={`rounded-md px-2.5 py-1 transition ${moduleFilter === f.k ? 'bg-brand-600 text-white' : 'text-slate-400 hover:text-slate-200'}`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid gap-3 lg:grid-cols-2">
                  {MODULE_ORDER.map((k) => report.modules[k])
                    .filter(Boolean)
                    .filter((m) =>
                      moduleFilter === 'all' ? true
                      : moduleFilter === 'good' ? m.status === 'good'
                      : m.status !== 'good'
                    )
                    .map((m) => (
                      <ModuleCard
                        key={m.key}
                        module={m}
                        sitePages={report.site?.pages || []}
                        onPageClick={setSelectedPage}
                      />
                    ))}
                </div>
              </div>

              {report.recommendations && <Recommendations rec={report.recommendations} />}
            </motion.div>
          )}

          {!report && !job && !loading && !error && <EmptyState />}
        </div>

        <aside className="space-y-6">
          <History
            reports={history}
            deltas={historyDeltas(history)}
            activeId={report?.id}
            onSelect={handleSelect}
            onDelete={handleDelete}
          />
        </aside>
      </div>

      <footer className="mt-10 border-t border-white/10 pt-5 text-center text-xs text-slate-500">
        AEO Optimizer · Crawl → Analyze → Score → AI Recommendations
      </footer>

      {pageListType && report?.site?.pages && (
        <PageListModal
          title={`${pageListType[0].toUpperCase()}${pageListType.slice(1)} pages`}
          pages={report.site.pages.filter((p) => p.type === pageListType)}
          onSelect={(p) => { setPageListType(null); setSelectedPage(p); }}
          onClose={() => setPageListType(null)}
        />
      )}

      {selectedPage && (
        <PageReportModal page={selectedPage} onClose={() => setSelectedPage(null)} />
      )}
    </div>
  );
}

function EmptyState() {
  const items = [
    'Featured snippet readiness', 'AI / LLM readability', 'FAQ & question optimization',
    'Schema markup validation', 'Voice search', 'E-E-A-T', 'Semantic SEO', 'AI visibility prediction',
  ];
  return (
    <div className="card p-8 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-600/20">
        <Radar className="h-7 w-7 text-brand-300" />
      </div>
      <h2 className="text-lg font-bold text-slate-100">Audit any page or site for Answer Engine Optimization</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
        Pick a scope (single page → full site), enter a URL, and score it across 8 AEO dimensions
        plus crawlability — with a prediction of its visibility in ChatGPT, Gemini, Perplexity,
        Google AI Overviews and voice assistants.
      </p>
      <div className="mx-auto mt-5 flex max-w-lg flex-wrap justify-center gap-2">
        {items.map((i) => (
          <span key={i} className="chip bg-white/5 text-slate-300">{i}</span>
        ))}
      </div>
    </div>
  );
}

function hostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'report';
  }
}
