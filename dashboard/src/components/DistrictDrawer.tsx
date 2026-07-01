import { useEffect, useState } from 'react';
import type { DistrictRisk, Case, WaterReport, RiskLevel } from '@jalrakshak/shared';
import { api, type LanguageResult } from '../api';
import { RiskBadge, SourceBadge } from './RiskBadge';
import { TrendChart } from './TrendChart';

/** Slide-over drill-down for a selected district: current risk, factors, trend,
 * and the underlying recent cases + latest water report. */
export function DistrictDrawer({
  district,
  onClose,
  onReassessed,
}: {
  district: string;
  onClose: () => void;
  onReassessed: () => void;
}) {
  const [history, setHistory] = useState<DistrictRisk[]>([]);
  const [cases, setCases] = useState<Case[]>([]);
  const [water, setWater] = useState<WaterReport[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const load = () => {
    Promise.all([api.riskHistory(district), api.cases(district), api.water(district)])
      .then(([h, c, w]) => {
        setHistory(h);
        setCases(c);
        setWater(w);
        setError(undefined);
      })
      .catch((e: Error) => setError(e.message));
  };

  useEffect(load, [district]);

  const current = history.length ? [...history].sort((a, b) => b.week.localeCompare(a.week))[0] : undefined;

  const reassess = async () => {
    setBusy(true);
    try {
      await api.assess(district);
      load();
      onReassessed();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1000] flex">
      <div className="flex-1 bg-black/30" onClick={onClose} />
      <aside className="w-[440px] max-w-full bg-white h-full shadow-xl p-4 overflow-auto">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-semibold text-brand">{district}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        {error && <p className="text-red-600 text-sm mb-2">{error}</p>}

        {current ? (
          <div className="mb-4">
            <div className="flex items-center gap-2 mb-1">
              <RiskBadge level={current.riskLevel} />
              <span className="font-medium">{(current.probability * 100).toFixed(0)}%</span>
              <SourceBadge isFallback={current.isFallback} />
              <span className="text-xs text-slate-400">{current.week}</span>
            </div>
            <ul className="text-xs text-slate-600 list-disc pl-5">
              {current.topFactors.map((f, i) => <li key={i}>{f}</li>)}
            </ul>
            <p className="text-[11px] text-slate-400 mt-1">Model: {current.modelVersion}. Advisory only.</p>
          </div>
        ) : (
          <p className="text-slate-400 text-sm mb-4">No risk assessment yet for this district.</p>
        )}

        <button
          onClick={reassess}
          disabled={busy}
          className="mb-4 bg-brand text-white text-sm px-3 py-1.5 rounded disabled:opacity-60"
        >
          {busy ? 'Re-assessing…' : 'Re-assess now'}
        </button>

        <h3 className="font-medium text-sm mb-1">Probability trend</h3>
        <TrendChart history={history} />

        <h3 className="font-medium text-sm mt-4 mb-1">Recent cases ({cases.length})</h3>
        <ul className="text-xs text-slate-600 space-y-1 max-h-40 overflow-auto">
          {cases.slice(0, 15).map((c) => (
            <li key={c.id} className="border-b pb-1">
              {c.village} · {c.patientAgeBand} · {c.suspectedDisease ?? '—'} ·{' '}
              {new Date(c.reportedAt).toLocaleDateString()}
            </li>
          ))}
          {cases.length === 0 && <li className="text-slate-400">none</li>}
        </ul>

        <h3 className="font-medium text-sm mt-4 mb-1">Latest water report</h3>
        {water[0] ? (
          <p className="text-xs text-slate-600">
            {water[0].sourceType} · turbidity {water[0].turbidity ?? '—'} · pH {water[0].ph ?? '—'} · E.coli{' '}
            {water[0].ecoliPresent === undefined ? '—' : water[0].ecoliPresent ? 'present' : 'absent'}
          </p>
        ) : (
          <p className="text-xs text-slate-400">none</p>
        )}
      </aside>
    </div>
  );
}
