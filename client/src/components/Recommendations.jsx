import { useState } from 'react';
import { Sparkles, Copy, Check, Wand2, MessageSquareQuote, HelpCircle, Code2 } from 'lucide-react';

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="btn-ghost px-2 py-1 text-xs"
    >
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  );
}

function Section({ icon: Icon, title, children }) {
  return (
    <div>
      <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200">
        <Icon className="h-4 w-4 text-brand-400" /> {title}
      </h4>
      {children}
    </div>
  );
}

/** AI Recommendation Engine output. */
export default function Recommendations({ rec }) {
  if (!rec) return null;
  const usedAI = rec.ai?.used;

  return (
    <div className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-brand-400" />
          <h3 className="font-semibold text-slate-100">AI Recommendation Engine</h3>
        </div>
        <span className={`chip ${usedAI ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}`}>
          {usedAI ? `${rec.ai.provider} · ${rec.ai.model}` : 'heuristic mode'}
        </span>
      </div>

      {rec.summary && <p className="mb-5 text-sm leading-relaxed text-slate-300">{rec.summary}</p>}

      <div className="grid gap-6 lg:grid-cols-2">
        {rec.quickWins?.length > 0 && (
          <Section icon={Wand2} title="Quick wins">
            <ul className="space-y-1.5">
              {rec.quickWins.map((q, i) => (
                <li key={i} className="flex items-start gap-2 rounded-lg bg-white/5 px-3 py-2 text-sm text-slate-300">
                  <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                  {q}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {rec.rewrittenHeadings?.length > 0 && (
          <Section icon={Wand2} title="Rewritten headings">
            <ul className="space-y-2">
              {rec.rewrittenHeadings.map((h, i) => (
                <li key={i} className="rounded-lg bg-white/5 p-3 text-sm">
                  <p className="text-slate-500 line-through">{h.original}</p>
                  <p className="mt-1 font-medium text-emerald-300">{h.improved}</p>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {rec.snippetAnswers?.length > 0 && (
          <Section icon={MessageSquareQuote} title="Snippet-ready answers">
            <ul className="space-y-2">
              {rec.snippetAnswers.map((s, i) => (
                <li key={i} className="rounded-lg bg-white/5 p-3 text-sm">
                  <p className="font-medium text-slate-200">{s.question}</p>
                  <p className="mt-1 text-slate-400">{s.answer}</p>
                </li>
              ))}
            </ul>
          </Section>
        )}

        {rec.suggestedFaqs?.length > 0 && (
          <Section icon={HelpCircle} title="Suggested FAQs">
            <ul className="space-y-2">
              {rec.suggestedFaqs.map((f, i) => (
                <li key={i} className="rounded-lg bg-white/5 p-3 text-sm">
                  <p className="font-medium text-slate-200">{f.question}</p>
                  <p className="mt-1 text-slate-400">{f.answer}</p>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>

      {rec.schemaSuggestion && (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
              <Code2 className="h-4 w-4 text-brand-400" /> Suggested schema markup
            </h4>
            <CopyButton text={rec.schemaSuggestion} />
          </div>
          <pre className="max-h-72 overflow-auto rounded-xl bg-ink-900/70 p-4 text-xs leading-relaxed text-slate-300">
            {rec.schemaSuggestion}
          </pre>
        </div>
      )}

      {rec.toneImprovements?.length > 0 && (
        <div className="mt-6">
          <Section icon={MessageSquareQuote} title="Tone & conversational improvements">
            <ul className="grid gap-1.5 sm:grid-cols-2">
              {rec.toneImprovements.map((t, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-slate-300">
                  <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
                  {t}
                </li>
              ))}
            </ul>
          </Section>
        </div>
      )}
    </div>
  );
}
