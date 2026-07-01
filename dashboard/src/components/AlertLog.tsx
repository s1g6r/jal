import type { Alert } from '@jalrakshak/shared';
import { RiskBadge } from './RiskBadge';

/** Chronological alert log with acknowledge action. */
export function AlertLog({
  alerts,
  onAck,
}: {
  alerts: Alert[];
  onAck: (id: string) => void;
}) {
  if (alerts.length === 0) {
    return <p className="text-slate-400 text-sm">No alerts yet.</p>;
  }
  return (
    <ul className="space-y-2">
      {alerts.map((a) => (
        <li key={a.id} className="border rounded p-2 text-sm">
          <div className="flex items-center justify-between mb-1">
            <span className="flex items-center gap-2">
              <RiskBadge level={a.riskLevel} />
              <span className="font-medium">{a.district}</span>
            </span>
            <span className="text-xs text-slate-400">{new Date(a.createdAt).toLocaleString()}</span>
          </div>
          <p className="text-slate-600 text-xs leading-snug">{a.message}</p>
          <div className="mt-1">
            {a.acknowledged ? (
              <span className="text-xs text-green-700">✓ acknowledged</span>
            ) : (
              <button
                className="text-xs text-brand underline"
                onClick={() => onAck(a.id)}
              >
                Acknowledge
              </button>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}
