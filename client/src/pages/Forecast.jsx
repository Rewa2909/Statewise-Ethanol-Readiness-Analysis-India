import { useState } from 'react';
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, Legend, CartesianGrid, Label } from 'recharts';
import { useApi } from '../api'; import { Page, Card, Async, StateSelect } from '../components/ui';

export const ForecastChart = ({ code, years = 7 }) => {
  const r = useApi(`/api/forecast/${code}?years=${years}`);
  return <Async r={r}>{data => {
    const values = Object.values(data.summary.latest), low = Math.min(...values), high = Math.max(...values);
    return <>
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-4"><p className="text-xs uppercase tracking-wide text-slate-500">Latest observed · {data.summary.historyEndYear}</p><p className="mt-1 text-xl font-semibold text-slate-900">{data.summary.latestProduction.toLocaleString()} ML</p></div>
        <div className="rounded-xl bg-teal-50 p-4"><p className="text-xs uppercase tracking-wide text-teal-800">Projected range · {data.summary.forecastEndYear}</p><p className="mt-1 text-xl font-semibold text-teal-950">{low.toLocaleString()}–{high.toLocaleString()} ML</p></div>
        <div className="rounded-xl bg-blue-50 p-4"><p className="text-xs uppercase tracking-wide text-blue-800">Historical change · {data.summary.historyStartYear}–{data.summary.historyEndYear}</p><p className="mt-1 text-xl font-semibold text-blue-950">{data.summary.historicalChangePercent > 0 ? '+' : ''}{data.summary.historicalChangePercent}%</p></div>
      </div>
      <ResponsiveContainer width="100%" height={390}>
        <LineChart data={data.rows} margin={{ top: 12, right: 18, bottom: 32, left: 18 }}>
          <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" />
          <XAxis dataKey="year" type="number" domain={['dataMin', 'dataMax']} tick={{ fontSize: 11, fill: '#a6b0c3' }}>
            <Label value="Year" position="insideBottom" offset={-22} />
          </XAxis>
          <YAxis tickFormatter={value => Number(value).toLocaleString()} tick={{ fontSize: 11, fill: '#a6b0c3' }}>
            <Label value="Ethanol production (ML)" angle={-90} position="insideLeft" offset={-4} />
          </YAxis>
          <Tooltip labelFormatter={year => `Year ${year}`} formatter={value => [`${Number(value).toLocaleString()} ML`, 'Production']} />
          <Legend verticalAlign="top" height={32} />
          <Line dataKey="actual" name="Observed history" stroke="#93a4bd" strokeWidth={2.5} dot={false} connectNulls />
          <Line dataKey="arima" name="ARIMA-style trend" stroke="#7da7d9" strokeWidth={2} strokeDasharray="6 3" dot={false} connectNulls />
          <Line dataKey="prophet" name="Prophet-style trend" stroke="#9a8cf5" strokeWidth={2} strokeDasharray="6 3" dot={false} connectNulls />
          <Line dataKey="lstm" name="LSTM-style trend" stroke="#d6b36a" strokeWidth={2} strokeDasharray="6 3" dot={false} connectNulls />
        </LineChart>
      </ResponsiveContainer>
      <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600"><strong>{data.summary.state}:</strong> observed production moved from {data.summary.firstProduction.toLocaleString()} ML in {data.summary.historyStartYear} to {data.summary.latestProduction.toLocaleString()} ML in {data.summary.historyEndYear}. By {data.summary.forecastEndYear}, the three trend-based projection curves range from {low.toLocaleString()} to {high.toLocaleString()} ML. {data.method}</p>
    </>;
  }}</Async>;
};

export default function Forecast() {
  const [code, setCode] = useState('MH'), [years, setYears] = useState(7);
  return <Page title="Ethanol production outlook" sub="Compare observed production history with state-specific trend projections.">
    <div className="mb-4 flex flex-wrap items-center gap-3">
      <label className="flex items-center gap-3 text-sm font-medium text-slate-700">State <StateSelect value={code} onChange={setCode} /></label>
      <label className="flex items-center gap-3 text-sm font-medium text-slate-700">Projection horizon
        <select value={years} onChange={event => setYears(+event.target.value)} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{[5, 7, 10].map(value => <option key={value} value={value}>{value} years</option>)}</select>
      </label>
    </div>
    <Card title={`${code} · production history and outlook`}><ForecastChart code={code} years={years} /></Card>
  </Page>;
}
