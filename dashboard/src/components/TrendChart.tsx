import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import type { DistrictRisk } from '@jalrakshak/shared';

/** Probability trend over weeks for one district. Reference lines mark the
 * medium (0.3) and high (0.6) risk bands so officials read the trajectory. */
export function TrendChart({ history }: { history: DistrictRisk[] }) {
  const data = [...history]
    .sort((a, b) => a.week.localeCompare(b.week))
    .map((r) => ({ week: r.week, probability: Math.round(r.probability * 100) }));

  if (data.length === 0) {
    return <p className="text-slate-400 text-sm">No history for this district yet.</p>;
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -20 }}>
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="week" tick={{ fontSize: 11 }} />
        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
        <Tooltip formatter={(v: number) => `${v}%`} />
        <ReferenceLine y={30} stroke="#b26a00" strokeDasharray="4 4" />
        <ReferenceLine y={60} stroke="#c62828" strokeDasharray="4 4" />
        <Line type="monotone" dataKey="probability" stroke="#0b4f6c" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
