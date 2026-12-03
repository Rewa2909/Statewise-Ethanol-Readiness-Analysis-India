import { useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ReferenceLine } from 'recharts';
import { useApi } from '../api'; import { Page, Card, Async, StateSelect, Stat } from '../components/ui';

export default function SHAP() {
  const [code, setCode] = useState('MH'), r = useApi(`/api/xai/${code}`);
  const explanation = useMemo(() => {
    if (!r.d) return;
    const totalMagnitude = r.d.contrib.reduce((sum, item) => sum + Math.abs(item.shap), 0) || 1;
    const contributions = r.d.contrib.map(item => ({ ...item, share: +(Math.abs(item.shap) / totalMagnitude * 100).toFixed(1) }));
    return {
      contributions,
      positive: [...contributions].filter(item => item.shap > 0).sort((a, b) => b.shap - a.shap),
      negative: [...contributions].filter(item => item.shap < 0).sort((a, b) => a.shap - b.shap)
    };
  }, [r.d]);
  return <Page title="Why this readiness score?" sub="See which state indicators lift or reduce readiness relative to the national baseline.">
    <div className="mb-4"><label className="flex flex-wrap items-center gap-3 text-sm font-medium text-slate-700">Selected state <StateSelect value={code} onChange={setCode} /></label></div>
    <Async r={r}>{data => <>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label={`${data.state || code} readiness`} value={`${data.readiness.toFixed(1)} / 100`} />
        <Stat label="National baseline" value={`${data.base.toFixed(1)} / 100`} />
        <Stat label="Difference from baseline" value={`${data.readiness - data.base > 0 ? '+' : ''}${(data.readiness - data.base).toFixed(1)} points`} />
      </div>
      <Card title="Indicator contribution to the selected state’s score">
        <p className="mb-2 text-xs text-slate-500">SHAP value in readiness points · positive raises the score; negative lowers it.</p>
        <ResponsiveContainer width="100%" height={430}>
          <BarChart data={[...explanation.contributions].sort((a, b) => a.shap - b.shap)} layout="vertical" margin={{ left: 12, right: 26 }}>
            <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" unit=" pts" />
            <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 11 }} />
            <ReferenceLine x={0} stroke="#64748b" />
            <Tooltip formatter={value => [`${Number(value) > 0 ? '+' : ''}${Number(value).toFixed(2)} points`, 'Readiness contribution']} labelFormatter={label => label} />
            <Bar dataKey="shap" name="Contribution" radius={[0, 5, 5, 0]}>{explanation.contributions.map(item => <Cell key={item.key} fill={item.shap >= 0 ? '#7da7d9' : '#e48ab5'} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <Card title="Why the score is above or below average">
          <ul className="space-y-3 text-sm leading-6 text-slate-700">
            <li className="flex gap-2"><span className="font-bold text-teal-700">1.</span><span><strong>{data.name}</strong> scores <strong>{data.readiness.toFixed(1)} / 100</strong>, which is <strong>{Math.abs(data.readiness - data.base).toFixed(1)} points {data.readiness >= data.base ? 'above' : 'below'}</strong> the national baseline of {data.base.toFixed(1)}.</span></li>
            {explanation.positive.slice(0, 2).map((item, index) => <li key={item.key} className="flex gap-2"><span className="font-bold text-teal-700">{index + 2}.</span><span><strong>{item.label}</strong> is {item.value.toFixed(1)} / 100 and adds <strong>+{item.shap.toFixed(2)} readiness points</strong> ({item.share}% of the absolute contribution magnitude).</span></li>)}
            {explanation.negative.slice(0, 2).map((item, index) => <li key={item.key} className="flex gap-2"><span className="font-bold text-rose-600">{index + explanation.positive.slice(0, 2).length + 2}.</span><span><strong>{item.label}</strong> is {item.value.toFixed(1)} / 100 and subtracts <strong>{item.shap.toFixed(2)} readiness points</strong> ({item.share}% of the absolute contribution magnitude).</span></li>)}
          </ul>
          <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">Contribution shares describe the relative size of each bar; they are not percentages of ethanol production. Together, contributions sum to the difference from the national baseline.</p>
        </Card>
        <Card title="Largest absolute contributions">
          <div className="overflow-x-auto"><table className="w-full min-w-[420px] text-sm">
            <thead><tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500"><th className="py-3">Indicator</th><th>Score</th><th>SHAP · points</th><th>Share</th></tr></thead>
            <tbody>{[...explanation.contributions].sort((a, b) => Math.abs(b.shap) - Math.abs(a.shap)).slice(0, 7).map(item => <tr key={item.key} className="border-b border-slate-100"><td className="py-2.5">{item.label}</td><td>{item.value.toFixed(1)} / 100</td><td className={item.shap >= 0 ? 'font-medium text-teal-800' : 'font-medium text-rose-700'}>{item.shap > 0 ? '+' : ''}{item.shap.toFixed(2)}</td><td>{item.share}%</td></tr>)}</tbody>
          </table></div>
        </Card>
      </div>
      <Card title="Global indicator importance" className="mt-4">
        <p className="mb-2 text-xs text-slate-500">Permutation importance across the full dataset; this ranks overall influence, not the reason for this one state’s score.</p>
        <ResponsiveContainer width="100%" height={350}>
          <BarChart data={[...data.permutation].sort((a, b) => b.importance - a.importance).slice(0, 8)} layout="vertical" margin={{ left: 12, right: 24 }}>
            <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" />
            <YAxis type="category" dataKey="label" width={145} tick={{ fontSize: 11 }} />
            <Tooltip formatter={value => [value, 'Change in model error']} />
            <Bar dataKey="importance" name="Permutation importance" fill="#9a8cf5" radius={[0, 5, 5, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </Card>
    </>}</Async>
  </Page>;
}
