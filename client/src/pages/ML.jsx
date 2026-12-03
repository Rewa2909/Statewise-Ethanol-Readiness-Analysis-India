import { Award } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Legend, CartesianGrid, Cell } from 'recharts';
import { useApi } from '../api'; import { Page, Card, Async, Note, Stat } from '../components/ui';

export default function ML() {
  const r = useApi('/api/models');
  return <Page title="ML model comparison" sub="Compare production-regression scores and prediction error across candidate models."><Async r={r}>{data => {
    const best = data.models.find(model => model.model === data.best);
    const ranked = [...data.models].sort((a, b) => b.r2 - a.r2);
    return <>
      <div className="mb-5 grid gap-3 md:grid-cols-3">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm md:col-span-1"><span className="rounded-xl bg-white p-3 text-emerald-700 shadow-sm"><Award size={21} /></span><div><p className="text-xs font-medium uppercase tracking-wide text-emerald-800">Best overall model</p><p className="mt-1 text-xl font-semibold text-emerald-950">{best.model}</p><p className="text-sm text-emerald-800">R² score {best.r2Percent}%</p></div></div>
        <Stat i={1} label="Best R² · variance explained" value={`${best.r2Percent}%`} />
        <Stat i={2} label="Lowest RMSE · ML" value={Math.min(...data.models.map(model => model.rmse))} />
      </div>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card title="Model score · R² (% variance explained)">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={ranked} layout="vertical" margin={{ left: 12, right: 24 }}>
              <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" domain={[0, 100]} unit="%" />
              <YAxis type="category" dataKey="model" width={130} tick={{ fontSize: 12 }} />
              <Tooltip formatter={value => [`${value}%`, 'R² · variance explained']} />
              <Bar dataKey="r2Percent" name="R² score" radius={[0, 6, 6, 0]}>{ranked.map(model => <Cell key={model.model} fill={model.model === data.best ? '#9a8cf5' : '#7da7d9'} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
          <Note>Higher R² indicates that the model explains more variation in production values.</Note>
        </Card>
        <Card title="Prediction error · ML">
          <ResponsiveContainer width="100%" height={320}>
            <BarChart data={ranked} margin={{ top: 12, right: 18, bottom: 14, left: 0 }}>
              <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="model" interval={0} angle={-16} textAnchor="end" height={58} tick={{ fontSize: 11 }} />
              <YAxis unit=" ML" />
              <Tooltip formatter={(value, name) => [`${value} ML`, name]} />
              <Legend />
              <Bar dataKey="rmse" name="RMSE · penalizes large errors" fill="#9a8cf5" radius={[5, 5, 0, 0]} />
              <Bar dataKey="mae" name="MAE · average absolute error" fill="#7da7d9" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <Note>For both error measures, lower values mean predictions are closer to observed production.</Note>
        </Card>
      </div>
      <Card title="Model leaderboard" className="mt-4">
        <div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm">
          <thead><tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500"><th className="py-3">Rank / model</th><th>R² score</th><th>Variance explained</th><th>RMSE · ML</th><th>MAE · ML</th></tr></thead>
          <tbody>{ranked.map((model, index) => <tr key={model.model} className={`border-b border-slate-100 ${model.model === data.best ? 'bg-emerald-50/70' : ''}`}><td className="py-3 font-medium text-slate-800">{index + 1}. {model.model}{model.model === data.best && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">BEST</span>}</td><td>{model.r2.toFixed(3)}</td><td>{model.r2Percent}%</td><td>{model.rmse}</td><td>{model.mae}</td></tr>)}</tbody>
        </table></div>
        <p className="mt-3 text-xs leading-5 text-slate-500">{data.metricExplanation}</p>
      </Card>
    </>;
  }}</Async></Page>;
}
