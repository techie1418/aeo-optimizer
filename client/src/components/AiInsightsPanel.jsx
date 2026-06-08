import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip,
} from 'recharts';
import {
  Sparkles, BadgeCheck, Gauge, Layers, FileText, Boxes, Link2, Zap, AlertTriangle, CheckCircle2,
} from 'lucide-react';
import {
  aiBadges, aiReadabilityScore, contentDepth, answerBlocks, alerts, quickWins,
  aiSummary, scoreBreakdown, entityInfo, internalLinkSuggestions,
} from '../utils/insights.js';
import { scoreColor } from '../utils/score.js';

/* ---------- tiny shared bits ---------- */
const SectionTitle = ({ icon: Icon, children, hint }) => (
  <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400" title={hint}>
    <Icon className="h-4 w-4 text-brand-400" /> {children}
  </h4>
);

const qColor = { good: 'text-emerald-400', warn: 'text-amber-400', bad: 'text-red-400' };

function MiniScore({ score, label }) {
  const c = scoreColor(score);
  return (
    <div className="rounded-xl bg-white/5 p-3 text-center">
      <div className="text-2xl font-bold tabular-nums" style={{ color: c.hex }}>{score}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}

/**
 * AI Insights — an optional, read-only panel derived entirely from the existing
 * report. Each sub-section self-hides when its data is unavailable, so it can
 * never break an audit.
 */
export default function AiInsightsPanel({ report }) {
  if (!report || !report.modules) return null;

  const badges = aiBadges(report);
  const readability = aiReadabilityScore(report);
  const depth = contentDepth(report);
  const blocks = answerBlocks(report);
  const alertList = alerts(report);
  const wins = quickWins(report);
  const summary = aiSummary(report);
  const radar = scoreBreakdown(report);
  const entities = entityInfo(report);
  const links = internalLinkSuggestions(report);

  return (
    <div className="card border-brand-500/20 p-5">
      {/* header */}
      <div className="mb-4 flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600/20">
          <Sparkles className="h-5 w-5 text-brand-300" />
        </div>
        <div>
          <h3 className="font-semibold text-slate-100">AI Insights</h3>
          <p className="text-xs text-slate-500">Lightweight signals derived from this audit · no extra calls</p>
        </div>
      </div>

      {/* #8 summary */}
      {summary && (
        <div className="mb-4 rounded-xl border border-white/10 bg-white/5 p-3 text-sm leading-relaxed text-slate-200">
          {summary}
        </div>
      )}

      {/* #5 badges */}
      <div className="mb-5 flex flex-wrap gap-2">
        {badges.map((b) => (
          <span
            key={b.label}
            title={b.hint}
            className={`chip ${b.active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-white/5 text-slate-500'}`}
          >
            <BadgeCheck className={`h-3.5 w-3.5 ${b.active ? '' : 'opacity-40'}`} /> {b.label}
          </span>
        ))}
      </div>

      {/* #13 alerts */}
      {alertList.length > 0 && (
        <div className="mb-5">
          <SectionTitle icon={AlertTriangle} hint="Issues detected from existing audit data">Alerts</SectionTitle>
          <ul className="space-y-1.5">
            {alertList.map((a, i) => (
              <li key={i} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm ${a.level === 'critical' ? 'bg-red-500/10 text-red-200' : 'bg-amber-500/10 text-amber-200'}`}>
                <AlertTriangle className="h-4 w-4 shrink-0" /> {a.title}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        {/* #10 radar */}
        <div>
          <SectionTitle icon={Gauge} hint="Category scores from the existing audit">AI Score Breakdown</SectionTitle>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radar} outerRadius="72%">
                <PolarGrid stroke="rgba(255,255,255,0.12)" />
                <PolarAngleAxis dataKey="axis" tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Radar dataKey="score" stroke="#6366f1" fill="#6366f1" fillOpacity={0.35} />
                <Tooltip contentStyle={{ background: '#11162a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#e6e9f2' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* #1 + #6 readability & depth */}
        <div>
          <SectionTitle icon={FileText} hint="Heuristic, computed locally">AI Readability & Content Depth</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <MiniScore score={readability.score} label={`AI Readability · ${readability.level}`} />
            <MiniScore score={depth.score} label={`Content Depth · ${depth.label}`} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
            <span>{depth.factors.wordCount} words · {depth.factors.subheads} subheads</span>
            <span>{depth.factors.faqQ} Q-blocks · {depth.factors.uniqueTopics} topics</span>
          </div>
          {readability.suggestions.length > 0 && (
            <ul className="mt-2 space-y-1">
              {readability.suggestions.map((s, i) => (
                <li key={i} className="flex items-start gap-2 text-xs text-slate-400">
                  <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />{s}
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* #2 answer blocks */}
        <div>
          <SectionTitle icon={Layers} hint="Detected from existing snippet/FAQ signals">Answer Blocks</SectionTitle>
          <ul className="space-y-1.5">
            {blocks.items.map((it, i) => (
              <li key={i} className="flex items-center justify-between rounded-lg bg-white/5 px-3 py-2 text-sm">
                <span className="text-slate-300">{it.label}</span>
                <span className={`font-bold tabular-nums ${qColor[it.quality]}`}>{it.count}</span>
              </li>
            ))}
          </ul>
          {blocks.note && <p className="mt-2 text-xs text-amber-300/80">{blocks.note}</p>}
        </div>

        {/* #3 entities */}
        <div>
          <SectionTitle icon={Boxes} hint="Extracted with compromise (already in the audit)">Entities ({entities.count})</SectionTitle>
          <div className="flex flex-wrap gap-1.5">
            {['organizations', 'people', 'places', 'topics'].flatMap((type) =>
              (entities.entities?.[type] || []).slice(0, 6).map((e, i) => (
                <span key={`${type}-${i}`} className="chip bg-white/5 text-slate-300">{e}</span>
              ))
            )}
            {entities.count === 0 && <span className="text-xs text-slate-500">No named entities detected.</span>}
          </div>
          {entities.missing.length > 0 && (
            <div className="mt-3">
              <p className="mb-1 text-[11px] uppercase tracking-wide text-slate-500">Missing semantic terms</p>
              <div className="flex flex-wrap gap-1.5">
                {entities.missing.map((m, i) => (
                  <span key={i} className="chip bg-amber-500/10 text-amber-300/90">{m}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* #4 internal link suggestions */}
      {links.length > 0 && (
        <div className="mt-5">
          <SectionTitle icon={Link2} hint="Suggestions only — nothing is auto-inserted">Internal Link Suggestions</SectionTitle>
          <ul className="space-y-1.5">
            {links.map((l, i) => (
              <li key={i} className="rounded-lg bg-white/5 p-3 text-sm">
                <div className="flex items-center gap-2">
                  <span className="chip bg-brand-500/15 text-brand-300">{l.anchor}</span>
                  {l.to && <span className="truncate text-xs text-slate-500">→ {l.to}</span>}
                </div>
                <p className="mt-1 text-xs text-slate-400">{l.reason}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* #7 quick wins */}
      {wins.length > 0 && (
        <div className="mt-5">
          <SectionTitle icon={Zap} hint="Highest-impact fixes from this audit">Quick Wins</SectionTitle>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {wins.map((w, i) => (
              <li key={i} className="flex items-start gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-300">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" /> {w}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
