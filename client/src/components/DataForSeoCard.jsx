import { Database, TrendingUp, KeyRound, AlertCircle } from 'lucide-react';
import { COUNTRIES } from '../utils/countries.js';

function marketLabel(loc) {
  const c = COUNTRIES.find((x) => x.code === Number(loc?.location_code));
  return c ? `${c.flag} ${c.name}` : null;
}

function Stat({ label, value }) {
  return (
    <div className="rounded-xl bg-white/5 p-3 text-center">
      <div className="text-2xl font-bold text-slate-100 tabular-nums">{value}</div>
      <div className="text-xs text-slate-400">{label}</div>
    </div>
  );
}

const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString());

/** Live SEO data from DataForSEO (organic traffic, ranked keywords). */
export default function DataForSeoCard({ data }) {
  if (!data || !data.enabled) return null;

  const hasData =
    data.organicTraffic != null || data.organicKeywords != null || data.topKeywords?.length;

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Database className="h-5 w-5 text-brand-400" />
          <h3 className="font-semibold text-slate-100">Live SEO Data</h3>
          <span className="chip bg-white/5 text-slate-400">DataForSEO</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          {marketLabel(data.location) && (
            <span className="chip bg-white/5 text-slate-300">{marketLabel(data.location)}</span>
          )}
          <span>{data.target}</span>
        </div>
      </div>

      {!hasData && (
        <div className="flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          No organic ranking data found for this domain (it may be new, very small, or not indexed in this market).
        </div>
      )}

      {hasData && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat label="Est. organic traffic / mo" value={fmt(data.organicTraffic)} />
            <Stat label="Organic keywords" value={fmt(data.organicKeywords)} />
            <Stat label="Top 3 positions" value={fmt(data.rankPositions?.pos_1 + (data.rankPositions?.pos_2_3 || 0))} />
            <Stat label="Paid keywords" value={fmt(data.paidKeywords)} />
          </div>

          {data.topKeywords?.length > 0 && (
            <div className="mt-4">
              <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400">
                <KeyRound className="h-4 w-4 text-brand-400" /> Top ranking keywords
              </h4>
              <div className="overflow-hidden rounded-lg border border-white/10">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white/5 text-xs text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-medium">Keyword</th>
                      <th className="px-3 py-2 text-right font-medium">Volume</th>
                      <th className="px-3 py-2 text-right font-medium">Pos.</th>
                      <th className="px-3 py-2 text-right font-medium">Traffic</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {data.topKeywords.map((k, i) => (
                      <tr key={i} className="text-slate-300">
                        <td className="px-3 py-2">{k.keyword}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(k.volume)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {k.position != null && (
                            <span className={k.position <= 3 ? 'text-emerald-400' : k.position <= 10 ? 'text-amber-400' : 'text-slate-400'}>
                              #{k.position}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(k.etv)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {data.errors?.length > 0 && (
        <p className="mt-3 text-[11px] text-slate-600">DataForSEO notes: {data.errors.join('; ')}</p>
      )}
    </div>
  );
}
