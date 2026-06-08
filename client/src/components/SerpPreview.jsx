import { Globe } from 'lucide-react';

const INTENT_STYLES = {
  informational: 'bg-sky-500/15 text-sky-300',
  commercial: 'bg-violet-500/15 text-violet-300',
  transactional: 'bg-emerald-500/15 text-emerald-300',
  navigational: 'bg-amber-500/15 text-amber-300',
};

/** Google-style SERP snippet preview + intent badge. */
export default function SerpPreview({ serp }) {
  if (!serp) return null;
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Globe className="h-5 w-5 text-brand-400" />
          <h3 className="font-semibold text-slate-100">SERP Snippet Preview</h3>
        </div>
        <span className={`chip ${INTENT_STYLES[serp.intent] || 'bg-white/10 text-slate-300'}`}>
          {serp.intent} intent
        </span>
      </div>

      <div className="rounded-xl bg-white p-4 text-left">
        <p className="text-xs text-[#202124]">{serp.displayUrl}</p>
        <p className="mt-0.5 text-lg leading-snug text-[#1a0dab]">{serp.title}</p>
        <p className="mt-1 text-sm leading-snug text-[#4d5156]">
          {serp.description || 'No meta description — Google will auto-generate a snippet.'}
        </p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {serp.titleTruncated && (
          <span className="chip bg-amber-500/15 text-amber-300">Title may be truncated (&gt;60 chars)</span>
        )}
        {serp.descriptionMissing && (
          <span className="chip bg-red-500/15 text-red-300">Missing meta description</span>
        )}
      </div>
    </div>
  );
}
