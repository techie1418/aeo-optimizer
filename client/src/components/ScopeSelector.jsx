import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, FileText, FolderTree, Globe, Network, Layers, Check } from 'lucide-react';

export const SCOPE_OPTIONS = [
  { value: 'exact', label: 'Exact URL', desc: 'Analyze only the submitted page', icon: FileText, example: 'example.com/blog/post' },
  { value: 'path', label: 'Path', desc: 'All URLs under this folder', icon: FolderTree, example: 'example.com/blog/*' },
  { value: 'domain', label: 'Domain', desc: 'Root domain only (no subdomains)', icon: Globe, example: 'example.com' },
  { value: 'subdomains', label: 'Subdomains', desc: 'Include all subdomains', icon: Network, example: 'blog. / app. / docs.' },
  { value: 'full', label: 'Full Website', desc: 'Crawl the entire site', icon: Layers, example: 'follow internal links' },
];

/** Ahrefs-style scope selector dropdown. */
export default function ScopeSelector({ scope, setScope, disabled }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const current = SCOPE_OPTIONS.find((o) => o.value === scope) || SCOPE_OPTIONS[0];
  const Icon = current.icon;

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className="flex h-full w-full items-center gap-2 rounded-xl border border-white/10 bg-ink-900/60 px-3 py-3 text-sm text-slate-200 outline-none transition hover:border-white/20 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 disabled:opacity-50 sm:w-48"
      >
        <Icon className="h-4 w-4 shrink-0 text-brand-400" />
        <span className="flex-1 truncate text-left font-medium">{current.label}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 z-50 mt-2 w-72 overflow-hidden rounded-xl border border-white/15 bg-[#161d36] ring-1 ring-black/40 shadow-2xl"
          >
            <p className="border-b border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-300">
              Analysis scope
            </p>
            <ul className="divide-y divide-white/5 p-1">
              {SCOPE_OPTIONS.map((o) => {
                const OIcon = o.icon;
                const active = o.value === scope;
                return (
                  <li key={o.value}>
                    <button
                      type="button"
                      onClick={() => { setScope(o.value); setOpen(false); }}
                      className={`flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition ${active ? 'bg-brand-600/30 ring-1 ring-brand-500/40' : 'hover:bg-white/10'}`}
                    >
                      <OIcon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? 'text-brand-200' : 'text-brand-400'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="font-semibold text-white">{o.label}</span>
                          {active && <Check className="h-3.5 w-3.5 text-brand-200" />}
                        </span>
                        <span className="block text-xs text-slate-300">{o.desc}</span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-slate-500">{o.example}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
