import type { RiskLevel } from '@jalrakshak/shared';

const CLASSES: Record<RiskLevel, string> = {
  low: 'bg-risklow',
  medium: 'bg-riskmed',
  high: 'bg-riskhigh',
};

export function RiskBadge({ level }: { level: RiskLevel }) {
  return (
    <span className={`${CLASSES[level]} text-white text-xs font-semibold px-2 py-0.5 rounded uppercase`}>
      {level}
    </span>
  );
}

/** Small pill indicating whether a score came from the model or the rule fallback. */
export function SourceBadge({ isFallback }: { isFallback: boolean }) {
  return (
    <span
      className={`text-[10px] px-1.5 py-0.5 rounded border ${
        isFallback ? 'border-amber-500 text-amber-700 bg-amber-50' : 'border-slate-400 text-slate-600 bg-slate-50'
      }`}
      title={isFallback ? 'Transparent rule-layer estimate (model unavailable or data sparse)' : 'Trained model score'}
    >
      {isFallback ? 'rule fallback' : 'model'}
    </span>
  );
}
