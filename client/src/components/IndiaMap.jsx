import { useEffect, useMemo, useState } from 'react';

const APP_CODES = {
  'IN-MH': 'MH', 'IN-UP': 'UP', 'IN-KA': 'KA', 'IN-GJ': 'GJ', 'IN-TN': 'TN',
  'IN-AP': 'AP', 'IN-TG': 'TG', 'IN-PB': 'PB', 'IN-HR': 'HR', 'IN-BR': 'BR',
  'IN-MP': 'MP', 'IN-RJ': 'RJ', 'IN-WB': 'WB', 'IN-OR': 'OD', 'IN-CT': 'CG',
  'IN-AS': 'AS', 'IN-KL': 'KL', 'IN-JH': 'JH', 'IN-UT': 'UK', 'IN-HP': 'HP',
  'IN-AN': 'AN', 'IN-CH': 'CH', 'IN-DH': 'DN', 'IN-DL': 'DL', 'IN-GA': 'GA',
  'IN-JK': 'JK', 'IN-LA': 'LA', 'IN-LD': 'LD', 'IN-ML': 'ML', 'IN-MN': 'MN',
  'IN-MZ': 'MZ', 'IN-NL': 'NL', 'IN-AR': 'AR', 'IN-PY': 'PY', 'IN-SK': 'SK',
  'IN-TR': 'TR'
};
const BOUNDARY_NAMES = {
  MH: 'Maharashtra', NL: 'Nagaland', UP: 'Uttar Pradesh', TN: 'Tamil Nadu', CG: 'Chhattisgarh',
  GJ: 'Gujarat', WB: 'West Bengal', OD: 'Odisha', BR: 'Bihar', RJ: 'Rajasthan', TG: 'Telangana',
  AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', JH: 'Jharkhand', AS: 'Assam', MN: 'Manipur',
  KA: 'Karnataka', UK: 'Uttarakhand', MP: 'Madhya Pradesh', KL: 'Kerala', HP: 'Himachal Pradesh',
  JK: 'Jammu and Kashmir', PB: 'Punjab', HR: 'Haryana', PY: 'Puducherry', LD: 'Lakshadweep',
  DL: 'Delhi', SK: 'Sikkim', TR: 'Tripura', MZ: 'Mizoram', ML: 'Meghalaya',
  DN: 'Dadra and Nagar Haveli and Daman and Diu', GA: 'Goa', CH: 'Chandigarh',
  AN: 'Andaman and Nicobar Islands', LA: 'Ladakh'
};
const WIDTH = 520, HEIGHT = 560, PADDING = 18;

const coordinatesOf = geometry => geometry.type === 'Polygon'
  ? geometry.coordinates
  : geometry.coordinates.flat();

function buildFeatures(boundaries) {
  const rings = boundaries.features.flatMap(feature => coordinatesOf(feature.geometry));
  const points = rings.flat();
  const meanLatitude = points.reduce((sum, point) => sum + point[1], 0) / points.length;
  const longitudeScale = Math.cos(meanLatitude * Math.PI / 180);
  const projectRaw = ([longitude, latitude]) => [longitude * longitudeScale, -latitude];
  const projected = points.map(projectRaw);
  const bounds = projected.reduce((acc, [x, y]) => ({
    minX: Math.min(acc.minX, x), maxX: Math.max(acc.maxX, x),
    minY: Math.min(acc.minY, y), maxY: Math.max(acc.maxY, y)
  }), { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity });
  const scale = Math.min((WIDTH - PADDING * 2) / (bounds.maxX - bounds.minX), (HEIGHT - PADDING * 2) / (bounds.maxY - bounds.minY));
  const offsetX = (WIDTH - (bounds.maxX - bounds.minX) * scale) / 2;
  const offsetY = (HEIGHT - (bounds.maxY - bounds.minY) * scale) / 2;
  const project = point => {
    const [x, y] = projectRaw(point);
    return [offsetX + (x - bounds.minX) * scale, offsetY + (y - bounds.minY) * scale];
  };
  return boundaries.features.map(feature => {
    const featureRings = coordinatesOf(feature.geometry);
    const path = featureRings.map(ring => ring.map((point, index) => {
      const [x, y] = project(point);
      return `${index ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ') + 'Z').join(' ');
    const featurePoints = featureRings.flat();
    const label = featurePoints.reduce(([sumX, sumY], point) => {
      const [x, y] = project(point);
      return [sumX + x, sumY + y];
    }, [0, 0]).map(value => value / featurePoints.length);
    const code = APP_CODES[feature.properties.iso];
    return { ...feature, code, properties: { ...feature.properties, name: BOUNDARY_NAMES[code] || feature.properties.name }, path, label };
  });
}
export const getBoundaryName = code => BOUNDARY_NAMES[code];

export default function IndiaMap({ states, selected, onSelect }) {
  const [boundaries, setBoundaries] = useState(), [error, setError] = useState();
  useEffect(() => {
    let active = true;
    fetch('/india-states.json')
      .then(response => response.ok ? response.json() : Promise.reject(`HTTP ${response.status}`))
      .then(data => { if (active) setBoundaries(data); })
      .catch(reason => { if (active) setError(`Map boundaries could not be loaded: ${reason}`); });
    return () => { active = false; };
  }, []);
  const features = useMemo(() => boundaries ? buildFeatures(boundaries) : [], [boundaries]);
  const stateByCode = new Map(states.map(state => [state.code, state]));
  const maxReadiness = Math.max(...states.map(state => state.readiness), 1);

  if (error) return <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>;
  if (!boundaries) return <p className="p-8 text-center text-sm text-slate-500">Loading India state boundaries…</p>;

  return (
    <div className="w-full">
      <div className="mx-auto max-w-[520px]">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Map of India showing state and union territory boundaries" className="w-full h-auto">
          <title>India state boundaries. Select a state to view its data.</title>
          {features.map(feature => {
            const state = stateByCode.get(feature.code);
            const active = selected === feature.code;
            const lightness = state ? 94 - (state.readiness / maxReadiness) * 35 : 96;
            return (
              <g key={feature.properties.iso}>
                <path
                  d={feature.path}
                  fill={active ? '#8b7cf6' : state ? `hsl(${246 - lightness * 0.2} 75% ${lightness}%)` : '#1f2937'}
                  stroke={active ? '#7da7d9' : '#64748b'}
                  strokeWidth={active ? 1.7 : 0.8}
                  vectorEffect="non-scaling-stroke"
                  className={state ? 'cursor-pointer transition-colors hover:fill-violet-400' : 'cursor-pointer transition-colors hover:fill-slate-300'}
                  onClick={() => onSelect?.(feature.code, feature.properties.name, Boolean(state))}
                  role="button"
                  tabIndex={0}
                  aria-label={`${feature.properties.name}${state ? `, readiness ${state.readiness} out of 100` : ', readiness data unavailable'}`}
                  onKeyDown={event => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onSelect?.(feature.code, feature.properties.name, Boolean(state));
                    }
                  }}
                >
                  <title>{feature.properties.name}{state ? ` · Readiness ${state.readiness}/100` : ' · No readiness data'}</title>
                </path>
                {state && <text x={feature.label[0]} y={feature.label[1]} textAnchor="middle" dominantBaseline="central" className={`pointer-events-none select-none text-[8px] font-semibold ${active ? 'fill-white' : 'fill-slate-800'}`}>{state.code}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-violet-400" />Ethanol readiness data available</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm border border-slate-600 bg-slate-800" />No readiness data for this state/UT</span>
      </div>
    </div>
  );
}
