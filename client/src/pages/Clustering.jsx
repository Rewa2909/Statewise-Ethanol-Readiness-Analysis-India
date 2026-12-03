import { useState } from 'react'; import { useApi } from '../api';
import { Page, Card, Async, Stat } from '../components/ui';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, ZAxis, Tooltip, Legend, CartesianGrid } from 'recharts';

const METHODS = [
  ['kmeans', 'K-Means', 'Partitions every state into three groups.'],
  ['hierarchical', 'Hierarchical', 'Builds groups by repeatedly merging the closest pair.'],
  ['dbscan', 'DBSCAN', 'Finds dense groups and marks outliers as noise.']
];
const COLORS = ['#9a8cf5', '#7da7d9', '#d6b36a', '#e48ab5', '#93a4bd'];
const HELP = {
  kmeans: 'K-Means forms three indicator-similar groups. Every state is assigned to a group.',
  hierarchical: 'Average-linkage hierarchical clustering merges the closest standardized state profiles until three groups remain.',
  dbscan: 'DBSCAN groups nearby standardized state profiles. States outside a dense neighborhood are shown separately as noise.'
};

export default function Clustering() {
  const [method, setMethod] = useState('kmeans');
  const r = useApi(`/api/clusters?method=${method}`);
  const data = r.d;
  return <Page title="State clustering" sub="Compare three ways of grouping states with similar ethanol-readiness profiles.">
    <div className="mb-4 flex flex-wrap gap-2">{METHODS.map(([key, title]) => <button key={key} onClick={() => setMethod(key)} aria-pressed={method === key} className={`rounded-xl border px-4 py-2 text-sm font-medium transition ${method === key ? 'border-teal-800 bg-teal-900 text-white shadow-sm' : 'border-slate-200 bg-white text-slate-600 hover:border-teal-300'}`}>{title}</button>)}</div>
    <Async r={r}>{d => <>
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Stat label="Algorithm" value={METHODS.find(item => item[0] === method)[1]} />
        <Stat label="States grouped" value={d.assignments.filter(state => state.cluster !== 'Noise').length} />
      </div>
      <div className="mb-4 rounded-xl border border-sky-100 bg-sky-50 px-4 py-3 text-sm leading-5 text-sky-950">{HELP[method]} {d.settings.distance ? `Distance: ${d.settings.distance.toLowerCase()}.` : ''}{d.settings.epsilon && ` Neighborhood radius: ${d.settings.epsilon}; minimum points: ${d.settings.minPoints}.`}</div>
      <Card title="State clusters · PCA component map">
          <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-700"><span className="font-semibold text-slate-900">How to read:</span> Each dot is a state; its color shows its assigned group. Dots closer together have more similar indicator patterns. PC1 (horizontal) and PC2 (vertical) summarize those patterns. Hover over a dot for its state name and readiness score.</div>
          <ResponsiveContainer width="100%" height={420}>
            <ScatterChart margin={{ top: 34, right: 24, bottom: 42, left: 24 }}>
              <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" />
              <XAxis
                type="number"
                dataKey="pc1"
                name="PC1 · principal component 1"
                tick={{ fontSize: 12, fill: '#a6b0c3' }}
                label={{ value: 'PC1 · Principal component 1', position: 'insideBottom', offset: -24, style: { fill: '#a6b0c3', fontSize: 12 } }}
              />
              <YAxis
                type="number"
                dataKey="pc2"
                name="PC2 · principal component 2"
                tick={{ fontSize: 12, fill: '#a6b0c3' }}
                label={{ value: 'PC2 · Principal component 2', angle: -90, position: 'insideLeft', style: { fill: '#a6b0c3', fontSize: 12 } }}
              />
              <ZAxis range={[65, 65]} />
              <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(value, name) => [value, name]} labelFormatter={(_, payload) => payload?.[0]?.payload?.name || ''} />
              <Legend verticalAlign="top" wrapperStyle={{ fontSize: 12, paddingBottom: 8 }} />
              {d.clusters.map((cluster, index) => <Scatter key={cluster.name} name={`${cluster.name} · ${cluster.count}`} data={cluster.members} fill={COLORS[index % COLORS.length]} />)}
              {d.noise.length > 0 && <Scatter name={`Noise · ${d.noise.length}`} data={d.noise} fill="#98a6b5" shape="cross" />}
            </ScatterChart>
          </ResponsiveContainer>
          <p className="mt-2 text-xs leading-5 text-slate-500">The state lists below show each group’s members. Component axes summarize patterns; they are not individual indicators.</p>
      </Card>
      <div className={`mt-4 grid gap-4 ${d.clusters.length === 3 ? 'xl:grid-cols-3' : 'md:grid-cols-2'}`}>
        {d.clusters.map((cluster, index) => <Card key={cluster.name}>
          <div className="mb-3 flex items-center justify-between gap-2"><h3 className="font-semibold" style={{ color: COLORS[index % COLORS.length] }}>{cluster.name}</h3><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{cluster.count} states</span></div>
          <div className="flex flex-wrap gap-2">{cluster.members.map(state => <span key={state.code} title={`${state.name} · readiness ${state.readiness}/100`} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700">{state.name}</span>)}</div>
          <div className="mt-4 border-t border-slate-100 pt-3"><p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Profile signals</p><div className="flex flex-wrap gap-1.5">{cluster.traits.slice(0, 3).map(trait => <span key={trait.key} className="rounded-full bg-teal-50 px-2 py-1 text-[11px] text-teal-900">{trait.label} {trait.z > 0 ? '+' : ''}{trait.z}σ</span>)}</div></div>
        </Card>)}
        {!d.clusters.length && <Card className="md:col-span-2"><p className="text-sm text-slate-600">DBSCAN found no dense groups at this neighborhood threshold; all states are shown as unclustered in the map.</p></Card>}
      </div>
      {d.noise.length > 0 && <Card title="States outside the dense groups" className="mt-4"><p className="mb-3 text-sm text-slate-500">DBSCAN leaves these states unassigned because their profiles do not meet the density threshold.</p><div className="flex flex-wrap gap-2">{d.noise.map(state => <span key={state.code} className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">{state.name}</span>)}</div></Card>}
      <p className="mt-3 text-xs leading-5 text-slate-500">Standardized profiles make differently scaled indicators comparable. Group membership describes similarity in this dataset; it is not a policy classification.</p>
    </>}</Async>
  </Page>;
}
