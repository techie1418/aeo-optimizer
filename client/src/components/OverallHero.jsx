import ScoreGauge from './ScoreGauge.jsx';
import { scoreColor } from '../utils/score.js';
import { FileDown, FileText, ExternalLink, Zap } from 'lucide-react';

const CATEGORY_KEYS = [
  'technicalAeo', 'aiReadability', 'voiceSearch',
  'semanticSeo', 'eeat', 'schema', 'featuredSnippet', 'faq',
];

// Map a header category to the matching factor key in the Factor Breakdown table.
const CATEGORY_TO_FACTOR = {
  technicalAeo: 'schema',
  aiReadability: 'aiReadability',
  voiceSearch: 'voiceSearch',
  semanticSeo: 'semantic',
  eeat: 'eeat',
  schema: 'schema',
  featuredSnippet: 'featuredSnippet',
  faq: 'faq',
};

export default function OverallHero({ report, onExportPdf, onExportCsv, exporting, onCategoryClick }) {
  const { scores, page, crawl } = report;
  const cats = scores.categories;
  const clickable = typeof onCategoryClick === 'function' && report.site?.pages?.length;

  return (
    <div className="card p-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-center">
        <div className="flex items-center gap-6">
          <ScoreGauge
            score={scores.overall}
            grade={cats.overall.grade}
            size={150}
            label="Overall AEO Score"
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-xl font-bold text-slate-100">{page.title || page.url}</h2>
            <a href={report.url} target="_blank" rel="noreferrer" className="text-slate-500 hover:text-brand-400">
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-0.5 truncate text-sm text-slate-400">{report.url}</p>

          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-400">
            {report.scope && <span className="chip bg-brand-500/15 text-brand-300">scope: {report.scope}</span>}
            {report.site?.pagesCrawled > 1 && (
              <span className="chip bg-white/5">{report.site.pagesCrawled} pages</span>
            )}
            <span className="chip bg-white/5">{page.wordCount} words</span>
            <span className="chip bg-white/5">HTTP {crawl.statusCode}</span>
            <span className="chip bg-white/5">{crawl.renderedWithJs ? 'JS-rendered' : 'static'}</span>
            <span className="chip bg-white/5">{Math.round(crawl.timings.totalMs)}ms crawl</span>
            <span className="chip bg-white/5">{page.schemaTypes.length} schema type(s)</span>
          </div>

          {/* category mini-bars */}
          <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
            {CATEGORY_KEYS.map((k) => {
              const c = cats[k];
              if (!c) return null;
              const color = scoreColor(c.score);
              const onClick = clickable ? () => onCategoryClick(CATEGORY_TO_FACTOR[k]) : undefined;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={onClick}
                  title={clickable ? `See which pages drive ${c.label}` : undefined}
                  className={`text-left ${clickable ? 'group cursor-pointer rounded-md p-1 -m-1 transition hover:bg-white/5' : ''}`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className={`truncate text-slate-400 ${clickable ? 'group-hover:text-slate-200' : ''}`}>{c.label}</span>
                    <span className="font-semibold tabular-nums" style={{ color: color.hex }}>{c.score}</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                    <div className="h-full rounded-full" style={{ width: `${c.score}%`, background: color.hex }} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-row gap-2 lg:flex-col">
          <button onClick={onExportPdf} className="btn-ghost" disabled={exporting}>
            <FileDown className="h-4 w-4" /> PDF
          </button>
          <button onClick={onExportCsv} className="btn-ghost">
            <FileText className="h-4 w-4" /> CSV
          </button>
        </div>
      </div>

      {report.recommendations?.quickWins?.length > 0 && (
        <div className="mt-5 flex items-start gap-2 rounded-xl border border-brand-500/20 bg-brand-500/10 p-3 text-sm text-brand-100">
          <Zap className="mt-0.5 h-4 w-4 shrink-0 text-brand-300" />
          <span><strong>Top quick win:</strong> {report.recommendations.quickWins[0]}</span>
        </div>
      )}
    </div>
  );
}
