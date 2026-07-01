import type { DistrictRisk } from '@jalrakshak/shared';
import { RiskBadge, SourceBadge } from './RiskBadge';

/** Districts ranked by risk probability (highest first). Rows are clickable. */
export function HotspotTable({
  risks,
  onSelect,
}: {
  risks: DistrictRisk[];
  onSelect: (district: string) => void;
}) {
  const sorted = [...risks].sort((a, b) => b.probability - a.probability);

  return (
    <div className="overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-slate-500 border-b">
            <th className="py-2 pr-2">District</th>
            <th className="py-2 pr-2">Risk</th>
            <th className="py-2 pr-2">Prob.</th>
            <th className="py-2 pr-2">Week</th>
            <th className="py-2 pr-2">Source</th>
            <th className="py-2">Top factors</th>
          </tr>
        </thead>
        <tbody>
          {sorted.length === 0 && (
            <tr>
              <td colSpan={6} className="py-4 text-slate-400">
                No assessments yet. Report data via the mobile app or seed the backend.
              </td>
            </tr>
          )}
          {sorted.map((r) => (
            <tr
              key={r.district}
              className="border-b hover:bg-slate-50 cursor-pointer"
              onClick={() => onSelect(r.district)}
            >
              <td className="py-2 pr-2 font-medium">{r.district}</td>
              <td className="py-2 pr-2"><RiskBadge level={r.riskLevel} /></td>
              <td className="py-2 pr-2">{(r.probability * 100).toFixed(0)}%</td>
              <td className="py-2 pr-2 text-slate-500">{r.week}</td>
              <td className="py-2 pr-2"><SourceBadge isFallback={r.isFallback} /></td>
              <td className="py-2 text-slate-600 text-xs">{r.topFactors.slice(0, 3).join('; ')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
