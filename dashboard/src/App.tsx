import { useCallback, useEffect, useState } from 'react';
import type { DistrictRisk, Alert } from '@jalrakshak/shared';
import { api } from './api';
import { RiskMap } from './components/RiskMap';
import { HotspotTable } from './components/HotspotTable';
import { AlertLog } from './components/AlertLog';
import { DistrictDrawer } from './components/DistrictDrawer';

const REFRESH_MS = 15000;

export default function App() {
  const [risks, setRisks] = useState<DistrictRisk[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [selected, setSelected] = useState<string>();
  const [error, setError] = useState<string>();

  const refresh = useCallback(() => {
    Promise.all([api.risk(), api.alerts()])
      .then(([r, a]) => {
        setRisks(r);
        setAlerts(a);
        setError(undefined);
      })
      .catch((e: Error) => setError(`Cannot reach backend at ${api.base} — ${e.message}`));
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(refresh, REFRESH_MS);
    return () => clearInterval(id);
  }, [refresh]);

  const ack = async (id: string) => {
    await api.ackAlert(id);
    refresh();
  };

  const highCount = risks.filter((r) => r.riskLevel === 'high').length;

  return (
    <div className="min-h-full bg-slate-100 text-slate-800">
      <header className="bg-brand text-white px-5 py-3">
        <div className="flex items-center justify-between">
          <h1 className="text-xl font-semibold">JalRakshak — District Early-Warning Dashboard</h1>
          <span className="text-sm">
            {highCount > 0 ? `${highCount} district(s) at HIGH risk` : 'No high-risk districts'}
          </span>
        </div>
        <p className="text-xs text-sky-100 mt-1">
          Advisory decision support for water-borne outbreak risk. Not a guaranteed predictor; does not
          replace clinical or public-health judgment.
        </p>
      </header>

      {error && <div className="bg-red-100 text-red-700 text-sm px-5 py-2">{error}</div>}

      <main className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section className="lg:col-span-2 bg-white rounded shadow-sm overflow-hidden" style={{ height: 420 }}>
          <RiskMap risks={risks} onSelect={setSelected} />
        </section>

        <section className="bg-white rounded shadow-sm p-3 overflow-auto" style={{ height: 420 }}>
          <h2 className="font-semibold mb-2">Alert log</h2>
          <AlertLog alerts={alerts} onAck={ack} />
        </section>

        <section className="lg:col-span-3 bg-white rounded shadow-sm p-3">
          <h2 className="font-semibold mb-2">Hotspots (ranked by risk)</h2>
          <HotspotTable risks={risks} onSelect={setSelected} />
          <p className="text-[11px] text-slate-400 mt-2">
            Click a district (row or map marker) for trend and underlying reports. Scores tagged
            “rule fallback” came from the transparent rule layer (model unavailable or data sparse).
          </p>
        </section>
      </main>

      {selected && (
        <DistrictDrawer
          district={selected}
          onClose={() => setSelected(undefined)}
          onReassessed={refresh}
        />
      )}
    </div>
  );
}
