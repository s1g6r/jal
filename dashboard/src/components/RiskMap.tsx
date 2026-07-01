import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet';
import type { DistrictRisk } from '@jalrakshak/shared';
import { DISTRICT_CENTROIDS, MAP_CENTER, riskColor } from '../geo';

/**
 * District risk map: OpenStreetMap tiles (free) with a color-coded circle per
 * assessed district. Circle radius scales gently with probability. Clicking a
 * marker selects that district for drill-down.
 */
export function RiskMap({
  risks,
  onSelect,
}: {
  risks: DistrictRisk[];
  onSelect: (district: string) => void;
}) {
  return (
    <MapContainer center={MAP_CENTER} zoom={7} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      {risks.map((r) => {
        const pos = DISTRICT_CENTROIDS[r.district];
        if (!pos) return null;
        return (
          <CircleMarker
            key={r.district}
            center={pos}
            radius={10 + r.probability * 18}
            pathOptions={{ color: riskColor(r.riskLevel), fillColor: riskColor(r.riskLevel), fillOpacity: 0.6 }}
            eventHandlers={{ click: () => onSelect(r.district) }}
          >
            <Tooltip>
              <div className="text-xs">
                <strong>{r.district}</strong>
                <br />
                {r.riskLevel.toUpperCase()} · {(r.probability * 100).toFixed(0)}%
                <br />
                {r.isFallback ? 'rule fallback' : 'model'} · {r.week}
              </div>
            </Tooltip>
          </CircleMarker>
        );
      })}
    </MapContainer>
  );
}
