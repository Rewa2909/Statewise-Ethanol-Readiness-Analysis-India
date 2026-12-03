import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Play, RotateCcw, Sparkles } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell, LabelList } from 'recharts';
import { post, useApi } from '../api'; import { Page, Card, StateSelect } from '../components/ui';

const ACTIONS = [
  { key: 'capacityOutputPct', label: 'Plant capacity change', detail: 'Changes plant capacity and contributes the same signed percentage to production.', icon: '01' },
  { key: 'feedstockOutputPct', label: 'Feedstock supply impact', detail: 'Direct estimate of production impact from sugarcane and grain availability.', icon: '02' },
  { key: 'waterOutputPct', label: 'Water availability impact', detail: 'Direct estimate of production impact from water availability.', icon: '03' },
  { key: 'logisticsOutputPct', label: 'Distribution and logistics impact', detail: 'Direct estimate of production impact from storage, transport and distribution.', icon: '04' },
  { key: 'processOutputPct', label: 'Processing efficiency impact', detail: 'Direct estimate of production impact from plant processing efficiency.', icon: '05' }
];
const EMPTY = Object.fromEntries(ACTIONS.map(action => [action.key, 0]));
const PRESETS = [
  { label: 'Balanced improvement', values: { capacityOutputPct: 10, feedstockOutputPct: 5, waterOutputPct: 0, logisticsOutputPct: 5, processOutputPct: 5 } },
  { label: 'Supply disruption', values: { capacityOutputPct: -5, feedstockOutputPct: -15, waterOutputPct: -10, logisticsOutputPct: -10, processOutputPct: 0 } },
  { label: 'Clear assumptions', values: EMPTY }
];

function ComparisonChart({ title, baseline, scenario, metric, unit, maximum }) {
  const rows = [
    { case: 'Current baseline', value: baseline[metric], label: `${baseline[metric].toLocaleString()} ${unit}` },
    { case: 'Your scenario', value: scenario[metric], label: `${scenario[metric].toLocaleString()} ${unit}` }
  ];
  return <Card title={title}>
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={rows} margin={{ top: 28, right: 18, left: 8, bottom: 12 }}>
        <CartesianGrid stroke="#2a354b" strokeDasharray="3 3" vertical={false} />
        <XAxis dataKey="case" tick={{ fontSize: 11 }} />
        <YAxis domain={maximum ? [0, maximum] : [0, 'auto']} tickFormatter={value => Number(value).toLocaleString()} />
        <Tooltip formatter={value => [`${Number(value).toLocaleString()} ${unit}`, title]} />
        <Bar dataKey="value" name={title} radius={[6, 6, 0, 0]}>{rows.map((row, index) => <Cell key={row.case} fill={index ? '#7da7d9' : '#9a8cf5'} />)}<LabelList dataKey="label" position="top" className="fill-slate-300 text-[11px]" /></Bar>
      </BarChart>
    </ResponsiveContainer>
  </Card>;
}

export default function Scenario() {
  const statesResponse = useApi('/api/states');
  const [code, setCode] = useState('MH'), [values, setValues] = useState(EMPTY), [result, setResult] = useState(), [error, setError] = useState(), [busy, setBusy] = useState(false);
  const state = statesResponse.d?.states.find(item => item.code === code);
  const productionImpact = useMemo(() => Object.values(values).reduce((sum, value) => sum + value, 0), [values]);
  const netProductionImpact = Math.max(-100, Math.min(150, productionImpact));
  const liveProjection = state ? Math.round(state.production_ml * (1 + netProductionImpact / 100)) : null;
  const setLevel = (key, value) => { setValues(current => ({ ...current, [key]: Number(value) })); setResult(); setError(); };
  const applyPreset = preset => { setValues({ ...preset.values }); setResult(); setError(); };
  const calculate = async () => {
    setBusy(true); setError();
    try { setResult(await post('/api/scenario', { code, interventions: values })); }
    catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  };
  const reset = () => { setValues({ ...EMPTY }); setResult(); setError(); };
  const productionChange = result?.changes.production || 0, capacityChange = result?.changes.capacity || 0;
  return <Page title="Policy Scenario Lab" sub="Each signed slider estimates a direct impact on annual ethanol production. Combine changes to see a transparent before-and-after estimate.">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <label className="flex items-center gap-3 text-sm font-semibold text-slate-800">State <StateSelect value={code} onChange={value => { setCode(value); setResult(); setError(); }} /></label>
      <div className="flex flex-wrap gap-2">{PRESETS.map(preset => <button key={preset.label} onClick={() => applyPreset(preset)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 transition hover:border-teal-400 hover:bg-teal-50 hover:text-teal-900">{preset.label}</button>)}</div>
    </div>
    <div className="grid items-start gap-4 xl:grid-cols-5">
      <Card className="xl:col-span-2">
        <div className="mb-5 flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><span className="rounded-lg bg-teal-50 p-2 text-teal-800"><Sparkles size={17} /></span><h2 className="font-semibold text-slate-900">Production-impact assumptions</h2></div><p className="mt-2 text-xs leading-5 text-slate-500">For each factor, choose its estimated impact on this state’s annual production.</p></div><button onClick={reset} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-slate-500 hover:bg-slate-100"><RotateCcw size={14} />Reset</button></div>
        <div className="mb-5 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs"><span className="font-medium text-slate-600">Net production impact</span><strong className={`text-sm ${netProductionImpact > 0 ? 'text-teal-800' : netProductionImpact < 0 ? 'text-rose-700' : 'text-slate-700'}`}>{netProductionImpact > 0 ? '+' : ''}{netProductionImpact}%</strong></div>
        <div className="space-y-4">{ACTIONS.map(action => <div key={action.key} className="rounded-xl border border-slate-100 p-3">
          <div className="flex items-start gap-3"><span className="mt-0.5 rounded-md bg-slate-100 px-1.5 py-1 text-[10px] font-semibold text-slate-500">{action.icon}</span><div className="min-w-0 flex-1"><p className="text-sm font-medium text-slate-800">{action.label}</p><p className="mt-0.5 text-xs leading-5 text-slate-500">{action.detail}</p></div><span className={`rounded-lg px-2.5 py-1 text-sm font-semibold tabular-nums ${values[action.key] > 0 ? 'bg-emerald-50 text-emerald-800' : values[action.key] < 0 ? 'bg-rose-50 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>{values[action.key] > 0 ? '+' : ''}{values[action.key]}%</span></div>
          <input type="range" aria-label={`${action.label} in production percent`} min="-50" max="50" step="5" value={values[action.key]} onChange={event => setLevel(action.key, event.target.value)} className="mt-3 w-full accent-teal-700" />
          <div className="flex justify-between text-[10px] text-slate-400"><span>-50% output</span><span>0% change</span><span>+50% output</span></div>
        </div>)}</div>
        <button onClick={calculate} disabled={busy || !state} className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-900 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:cursor-wait disabled:opacity-60"><Play size={16} />{busy ? 'Calculating scenario…' : 'Calculate scenario'}</button>
        {error && <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
      </Card>
      <div className="space-y-4 xl:col-span-3">
        <Card title={`${state?.name || 'Selected state'} · live estimate before calculation`}>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-slate-50 p-3"><p className="text-xs uppercase tracking-wide text-slate-500">Current production</p><p className="mt-1 text-lg font-semibold text-slate-900">{state ? `${state.production_ml.toLocaleString()} ML` : 'Loading…'}</p></div>
            <div className="rounded-xl bg-teal-50 p-3"><p className="text-xs uppercase tracking-wide text-teal-800">Net production impact</p><p className={`mt-1 flex items-center gap-1 text-lg font-semibold ${netProductionImpact >= 0 ? 'text-teal-900' : 'text-rose-700'}`}>{netProductionImpact >= 0 ? <ArrowUpRight size={17} /> : <ArrowDownRight size={17} />}{netProductionImpact > 0 ? '+' : ''}{netProductionImpact}%</p></div>
            <div className="rounded-xl bg-blue-50 p-3"><p className="text-xs uppercase tracking-wide text-blue-800">Estimated output after</p><p className="mt-1 text-lg font-semibold text-blue-950">{liveProjection === null ? '—' : `${liveProjection.toLocaleString()} ML`}</p></div>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">This preview applies the sum of the slider impacts to current production, bounded from -100% to +150%. Submit the assumptions to save the scenario and see the detailed comparison.</p>
        </Card>
        {result ? <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs uppercase tracking-wide text-slate-500">Annual production change</p><p className={`mt-1 flex items-center gap-1 text-2xl font-semibold ${productionChange >= 0 ? 'text-teal-800' : 'text-rose-700'}`}>{productionChange >= 0 ? <ArrowUpRight size={19} /> : <ArrowDownRight size={19} />}{productionChange > 0 ? '+' : ''}{productionChange.toLocaleString()}<span className="text-sm font-normal">ML</span></p><p className="text-xs text-slate-500">{result.changes.productionPercent > 0 ? '+' : ''}{result.changes.productionPercent}% total modeled impact</p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs uppercase tracking-wide text-slate-500">Plant capacity change</p><p className={`mt-1 text-2xl font-semibold ${capacityChange >= 0 ? 'text-slate-900' : 'text-rose-700'}`}>{capacityChange > 0 ? '+' : ''}{capacityChange.toLocaleString()}<span className="text-sm font-normal"> ML/yr</span></p></div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs uppercase tracking-wide text-slate-500">Readiness index change</p><p className="mt-1 text-2xl font-semibold text-slate-900">{result.changes.readiness > 0 ? '+' : ''}{result.changes.readiness.toFixed(1)}<span className="text-sm font-normal"> points</span></p><p className="text-xs text-slate-500">Calculated separately from production impact</p></div>
          </div>
          <div className="grid gap-4 md:grid-cols-2"><ComparisonChart title="Annual ethanol production" baseline={result.baseline} scenario={result.scenario} metric="production" unit="ML" /><ComparisonChart title="Installed plant capacity" baseline={result.baseline} scenario={result.scenario} metric="capacity" unit="ML/yr" /></div>
          <Card title="How your sliders combine">
            <div className="divide-y divide-slate-100">{result.interventions.filter(item => item.productionImpactPercent !== 0).map(item => <div key={item.key} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span className="text-slate-600">{item.label}</span><strong className={item.productionImpactPercent > 0 ? 'text-teal-800' : 'text-rose-700'}>{item.productionImpactPercent > 0 ? '+' : ''}{item.productionImpactPercent}% production</strong></div>)}
              {!result.interventions.some(item => item.productionImpactPercent !== 0) && <p className="py-3 text-sm text-slate-500">No production-impact changes were selected.</p>}
              <div className="flex items-center justify-between py-3 text-sm font-semibold"><span>Combined production impact</span><span>{result.changes.productionPercent > 0 ? '+' : ''}{result.changes.productionPercent}%</span></div>
            </div>
            <div className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-600">{result.methodology}</div>
          </Card>
        </> : <Card title="Before-and-after comparison"><div className="flex min-h-44 flex-col items-center justify-center text-center"><span className="rounded-2xl bg-teal-50 p-3 text-teal-800"><Sparkles size={22} /></span><p className="mt-3 font-medium text-slate-800">Your calculated comparison will appear here</p><p className="mt-1 max-w-md text-sm leading-6 text-slate-500">Adjust a signed impact slider and watch the estimated production change above. Then calculate to save and compare the scenario.</p></div></Card>}
      </div>
    </div>
  </Page>;
}
