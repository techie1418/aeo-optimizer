import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Globe, Search, Check } from 'lucide-react';
import { COUNTRIES } from '../utils/countries.js';

/**
 * Country/market selector for DataForSEO lookups. Searchable dropdown,
 * dark-themed, mobile-friendly. Selecting a country sets its location_code
 * + default language_code.
 */
export default function CountrySelector({ country, setCountry, disabled }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const ref = useRef(null);
  const current = country || COUNTRIES[0];

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const filtered = query
    ? COUNTRIES.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))
    : COUNTRIES;

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        title="Market / country used for live SEO data"
        className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-200 outline-none transition hover:border-white/20 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 disabled:opacity-50"
      >
        <Globe className="h-4 w-4 shrink-0 text-brand-400" />
        <span className="text-base leading-none">{current.flag}</span>
        <span className="font-medium">{current.name}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-slate-500 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.15 }}
            className="absolute left-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-white/15 bg-[#161d36] ring-1 ring-black/40 shadow-2xl"
          >
            <div className="border-b border-white/10 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search country…"
                  className="w-full rounded-lg border border-white/10 bg-ink-900/60 py-2 pl-8 pr-2 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-brand-500"
                />
              </div>
            </div>
            <ul className="max-h-64 overflow-auto p-1">
              {filtered.map((c) => {
                const active = c.code === current.code;
                return (
                  <li key={c.code}>
                    <button
                      type="button"
                      onClick={() => { setCountry(c); setOpen(false); setQuery(''); }}
                      className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${active ? 'bg-brand-600/30 ring-1 ring-brand-500/40' : 'hover:bg-white/10'}`}
                    >
                      <span className="text-base leading-none">{c.flag}</span>
                      <span className="flex-1 text-slate-100">{c.name}</span>
                      {active && <Check className="h-4 w-4 text-brand-200" />}
                    </button>
                  </li>
                );
              })}
              {filtered.length === 0 && (
                <li className="px-3 py-3 text-center text-xs text-slate-500">No match</li>
              )}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
