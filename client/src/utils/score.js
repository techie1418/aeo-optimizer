/** Map a 0-100 score to a tailwind-friendly color set. */
export function scoreColor(score) {
  if (score >= 80) return { hex: '#22c55e', text: 'text-emerald-400', bg: 'bg-emerald-500/15', ring: 'ring-emerald-500/30', label: 'Good' };
  if (score >= 55) return { hex: '#f59e0b', text: 'text-amber-400', bg: 'bg-amber-500/15', ring: 'ring-amber-500/30', label: 'Needs Work' };
  return { hex: '#ef4444', text: 'text-red-400', bg: 'bg-red-500/15', ring: 'ring-red-500/30', label: 'Critical' };
}

export function priorityColor(priority) {
  return (
    {
      high: { text: 'text-red-300', bg: 'bg-red-500/15', label: 'High' },
      medium: { text: 'text-amber-300', bg: 'bg-amber-500/15', label: 'Medium' },
      low: { text: 'text-sky-300', bg: 'bg-sky-500/15', label: 'Low' },
    }[priority] || { text: 'text-slate-300', bg: 'bg-white/10', label: priority }
  );
}
