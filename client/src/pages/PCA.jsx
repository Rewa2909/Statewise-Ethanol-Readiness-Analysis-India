import { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, Cell, ScatterChart, Scatter, ZAxis, ReferenceLine } from 'recharts';
import { useApi } from '../api'; import { Page, Card, Async, StateSelect, Stat } from '../components/ui';

export default function PCA() {
  const [code, setCode] = useState('MH'), r = useApi(`/api/pca?code=${code}`);
  return <Page title="PCA and state production drivers" sub="Explore indicator patterns with PCA, then inspect the selected state's production context and local readiness drivers.">
    <div className="mb-4"><label className="flex flex-wrap items-center gap-3 text-sm font-medium text-slate-700">Selected state <StateSelect value={code} onChange={setCode} /></label></div>
    <Async r={r}>{data => {
      const strongest = data.productionRelationships[0], selectedScore = data.scores.find(score => score.code === code);
      const loadings = [...data.loadings].sort((a, b) => Math.max(Math.abs(b.pc1), Math.abs(b.pc2)) - Math.max(Math.abs(a.pc1), Math.abs(a.pc2)));
      const local = [...data.selected.localContributions].sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap));
      return <>
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat i={0} label={`${data.selected.name} · readiness`} value={`${data.selected.readiness} / 100`} />
          <Stat i={1} label="Installed capacity" value={`${data.selected.capacity_ml.toLocaleString()} ML/yr`} />
          <Stat i={2} label="Production" value={`${data.selected.production_ml.toLocaleString()} ML`} />
          <Stat i={3} label="Estimated capacity utilization" value={`${data.selected.utilizationPercent}%`} />
        </div>
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-teal-100 bg-teal-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div><p className="text-xs font-semibold uppercase tracking-wide text-teal-800">Strongest production association across states</p><p className="mt-1 text-base font-semibold text-teal-950">{strongest.label} <span className="font-medium">· correlation {strongest.correlation > 0 ? '+' : ''}{strongest.correlation}</span></p><p className="mt-1 text-xs text-teal-900">For {data.selected.name}, the production estimate is {data.selected.production_ml.toLocaleString()} ML from {data.selected.capacity_ml.toLocaleString()} ML/year installed capacity.</p></div>
          <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-teal-900">Association is not causation</span>
        </div>
        <div className="grid min-w-0 gap-4 xl:grid-cols-2">
          <Card title={`State profiles · principal components explain ${Math.round(data.explained[0] * 100)}% and ${Math.round(data.explained[1] * 100)}%`}>
            <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-700"><span className="font-semibold text-slate-900">How to read:</span> Each dot is a state. Nearby dots have more similar indicator patterns. PC1 (horizontal) explains {Math.round(data.explained[0] * 100)}% of the variation; PC2 (vertical) explains {Math.round(data.explained[1] * 100)}%. The star marks the selected state.</div>
            <ResponsiveContainer width="100%" height={380}>
              <ScatterChart margin={{ top: 16, right: 20, bottom: 40, left: 18 }}>
                <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  dataKey="pc1"
                  name="PC1 · principal component 1"
                  tick={{ fontSize: 12, fill: '#a6b0c3' }}
                  label={{ value: `PC1 · Principal component 1 (${Math.round(data.explained[0] * 100)}% variance)`, position: 'insideBottom', offset: -24, style: { fill: '#a6b0c3', fontSize: 12 } }}
                />
                <YAxis
                  type="number"
                  dataKey="pc2"
                  name="PC2 · principal component 2"
                  tick={{ fontSize: 12, fill: '#a6b0c3' }}
                  label={{ value: 'PC2', angle: -90, position: 'insideLeft', style: { fill: '#a6b0c3', fontSize: 12 } }}
                />
                <ZAxis range={[55, 55]} />
                <Tooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.name || ''} formatter={(value, name) => [value, name]} />
                <Scatter name="Other states" data={data.scores.filter(score => score.code !== code)} fill="#93a4bd" />
                <Scatter name={data.selected.name} data={[selectedScore]} fill="#9a8cf5" shape="star" />
              </ScatterChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs leading-5 text-slate-500">Hover over a dot to see the state name. PC stands for principal component, a combined summary of the indicators.</p>
          </Card>
          <Card title="Indicator loadings · component contribution">
            <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-700"><span className="font-semibold text-slate-900">How to read:</span> Each row is an indicator. Teal and orange bars show its loading on PC1 and PC2; longer bars mean a stronger contribution, and the side of zero shows its direction.</div>
            <ResponsiveContainer width="100%" height={390}>
              <BarChart data={loadings} layout="vertical" margin={{ left: 10, right: 22 }}>
                <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" domain={[-1, 1]} />
                <YAxis type="category" dataKey="label" width={132} tick={{ fontSize: 11 }} />
                <ReferenceLine x={0} stroke="#64748b" />
                <Tooltip formatter={(value, name) => [value, name]} />
                <Legend />
                <Bar dataKey="pc1" name="PC1 loading" fill="#7da7d9" />
                <Bar dataKey="pc2" name="PC2 loading" fill="#d6b36a" />
              </BarChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs leading-5 text-slate-500">Loadings describe how indicators relate to each component; they are not production impacts.</p>
          </Card>
        </div>
        <div className="mt-4 grid gap-4 xl:grid-cols-2">
          <Card title={`${data.selected.name} · local readiness contribution (points)`}>
            <div className="mb-3 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-700"><span className="font-semibold text-slate-900">How to read:</span> Each bar shows how one indicator shifts this state’s readiness from the average. Bars to the right add points; bars to the left subtract points.</div>
            <ResponsiveContainer width="100%" height={390}>
              <BarChart data={local} layout="vertical" margin={{ left: 10, right: 24 }}>
                <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" unit=" pts" />
                <YAxis type="category" dataKey="label" width={132} tick={{ fontSize: 11 }} />
                <ReferenceLine x={0} stroke="#64748b" />
                <Tooltip formatter={value => [`${Number(value).toFixed(2)} readiness points`, 'Contribution']} />
                <Bar dataKey="shap" name="Local score contribution" radius={[0, 5, 5, 0]}>{local.map(item => <Cell key={item.key} fill={item.shap >= 0 ? '#7da7d9' : '#e48ab5'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs leading-5 text-slate-500">Values are readiness points, not percentages or production predictions.</p>
          </Card>
          <Card title="Indicators associated with production across states">
            <div className="mb-3 rounded-lg bg-white/[0.03] px-3 py-2 text-xs leading-5 text-slate-300"><span className="font-semibold text-slate-100">How to read:</span> Each bar shows an indicator’s correlation with production across the represented states. Bars to the right are positive, bars to the left are negative; values nearer ±1 indicate a stronger association.</div>
            <ResponsiveContainer width="100%" height={390}>
              <BarChart data={data.productionRelationships.slice(0, 8)} layout="vertical" margin={{ left: 10, right: 24 }}>
                <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" horizontal={false} />
                <XAxis type="number" domain={[-1, 1]} />
                <YAxis type="category" dataKey="label" width={132} tick={{ fontSize: 11 }} />
                <ReferenceLine x={0} stroke="#64748b" />
                <Tooltip formatter={value => [`${Number(value) > 0 ? '+' : ''}${value}`, 'Pearson correlation with production']} />
                <Bar dataKey="correlation" name="Correlation with production" radius={[0, 5, 5, 0]}>{data.productionRelationships.slice(0, 8).map(item => <Cell key={item.key} fill={item.correlation >= 0 ? '#9a8cf5' : '#e48ab5'} />)}</Bar>
              </BarChart>
            </ResponsiveContainer>
            <p className="mt-2 text-xs leading-5 text-slate-400">Correlation shows association, not cause.</p>
          </Card>
        </div>
        <p className="mt-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs leading-5 text-slate-600">PCA is an unsupervised way to summarize patterns; it does not identify causal drivers of production. The state-level production context and local readiness explanation are shown separately so their meanings are clear.</p>
      </>;
    }}</Async>
  </Page>;
}
