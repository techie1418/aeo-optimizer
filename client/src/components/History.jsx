import { Clock, Trash2, ArrowUp, ArrowDown } from 'lucide-react';
import { scoreColor } from '../utils/score.js';

/** Sidebar of previously saved reports. */
export default function History({ reports, deltas = {}, activeId, onSelect, onDelete }) {
  if (!reports?.length) {
    return (
      <div className="card p-4 text-sm text-slate-500">
        <Clock className="mb-2 h-5 w-5" />
        No audits yet. Run your first analysis above.
      </div>
    );
  }
  return (
    <div className="card p-4">
      <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
        <Clock className="h-4 w-4 text-brand-400" /> Recent audits
      </h3>
      <ul className="space-y-1.5">
        {reports.map((r) => {
          const color = scoreColor(r.overall);
          const active = r.id === activeId;
          const delta = deltas[r.id];
          return (
            <li key={r.id}>
              <div
                className={`group flex items-center gap-3 rounded-lg p-2 ${active ? 'bg-brand-600/20 ring-1 ring-brand-500/40' : 'hover:bg-white/5'}`}
              >
                <button onClick={() => onSelect(r.id)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold"
                    style={{ background: `${color.hex}22`, color: color.hex }}
                  >
                    {r.overall}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm text-slate-200">{r.title || r.url}</span>
                      {typeof delta === 'number' && delta !== 0 && (
                        <span
                          title={`${delta > 0 ? '+' : ''}${delta} vs previous audit`}
                          className={`flex shrink-0 items-center text-[11px] font-semibold ${delta > 0 ? 'text-emerald-400' : 'text-red-400'}`}
                        >
                          {delta > 0 ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
                          {Math.abs(delta)}
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-xs text-slate-500">{hostname(r.url)}</span>
                  </span>
                </button>
                <button
                  onClick={() => onDelete(r.id)}
                  className="shrink-0 rounded p-1 text-slate-600 opacity-0 transition hover:text-red-400 group-hover:opacity-100"
                  title="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function hostname(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}
