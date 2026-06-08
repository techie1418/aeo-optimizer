import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar, ResponsiveContainer, Tooltip,
} from 'recharts';
import { Bot } from 'lucide-react';
import { scoreColor } from '../utils/score.js';

const LABELS = {
  googleAiOverviews: 'Google AI',
  chatGpt: 'ChatGPT',
  gemini: 'Gemini',
  perplexity: 'Perplexity',
  voiceAssistants: 'Voice',
};

/** AI Search Visibility prediction — radar of surfaces + roadmap. */
export default function AiVisibilityCard({ aiVisibility }) {
  if (!aiVisibility) return null;
  const { probability, surfaces, roadmap } = aiVisibility.signals;
  const color = scoreColor(probability);
  const data = Object.entries(surfaces).map(([k, v]) => ({ surface: LABELS[k] || k, value: v }));

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center gap-2">
        <Bot className="h-5 w-5 text-brand-400" />
        <h3 className="font-semibold text-slate-100">AI Search Visibility Prediction</h3>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="flex flex-col items-center justify-center rounded-xl bg-white/5 p-4">
          <span className="text-5xl font-extrabold" style={{ color: color.hex }}>
            {probability}%
          </span>
          <span className="mt-1 text-sm text-slate-400">likelihood across AI answer surfaces</span>
        </div>

        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={data} outerRadius="75%">
              <PolarGrid stroke="rgba(255,255,255,0.12)" />
              <PolarAngleAxis dataKey="surface" tick={{ fill: '#94a3b8', fontSize: 12 }} />
              <Radar dataKey="value" stroke={color.hex} fill={color.hex} fillOpacity={0.35} />
              <Tooltip
                contentStyle={{ background: '#11162a', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 12, color: '#e6e9f2' }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {roadmap?.length > 0 && (
        <div className="mt-4">
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
            Improvement roadmap
          </h4>
          <ol className="space-y-1.5">
            {roadmap.map((r) => (
              <li key={r.step} className="flex items-center gap-3 rounded-lg bg-white/5 px-3 py-2 text-sm">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white">
                  {r.step}
                </span>
                <span className="flex-1 text-slate-200">{r.area}</span>
                <span className="text-slate-400">{r.currentScore}/100</span>
                <span className={`chip ${r.impact === 'high' ? 'bg-red-500/15 text-red-300' : r.impact === 'medium' ? 'bg-amber-500/15 text-amber-300' : 'bg-sky-500/15 text-sky-300'}`}>
                  {r.impact}
                </span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
