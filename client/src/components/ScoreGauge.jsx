import { motion } from 'framer-motion';
import { scoreColor } from '../utils/score.js';

/** Animated circular score gauge. */
export default function ScoreGauge({ score = 0, size = 140, stroke = 12, label, grade }) {
  const color = scoreColor(score);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (score / 100) * c;

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2} cy={size / 2} r={r}
            stroke="rgba(255,255,255,0.08)" strokeWidth={stroke} fill="none"
          />
          <motion.circle
            cx={size / 2} cy={size / 2} r={r}
            stroke={color.hex} strokeWidth={stroke} fill="none" strokeLinecap="round"
            strokeDasharray={c}
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.1, ease: 'easeOut' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold tabular-nums" style={{ color: color.hex }}>
            {score}
          </span>
          {grade && <span className="text-xs font-semibold text-slate-400">Grade {grade}</span>}
        </div>
      </div>
      {label && <p className="mt-3 text-sm font-medium text-slate-300">{label}</p>}
    </div>
  );
}
