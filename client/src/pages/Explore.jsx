import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useApi } from '../api'; import { Page, Card, Async, Bar1, Stat } from '../components/ui'; import IndiaMap, { getBoundaryName } from '../components/IndiaMap';

export default function Explore() {
  const r = useApi('/api/states'), [searchParams, setSearchParams] = useSearchParams();
  const [selected, setSelected] = useState(searchParams.get('state') || '');
  useEffect(() => setSelected(searchParams.get('state') || ''), [searchParams]);

  const selectState = code => {
    setSelected(code);
    setSearchParams(code ? { state: code } : {}, { replace: true });
  };

  return <Page title="Explore state readiness" sub="Choose a state on the map to inspect its readiness indicators and associated capacity metrics."><Async r={r}>{data => {
    const state = data.states.find(item => item.code === selected), boundaryName = getBoundaryName(selected);
    return <div className="grid items-start gap-4 xl:grid-cols-5">
      <Card className="xl:col-span-3" title="India · states and union territories">
        <IndiaMap states={data.states} selected={selected} onSelect={selectState} />
      </Card>
      <div className="space-y-4 xl:col-span-2">
        {state ? <>
          <Card title={state.name}>
            <p className="mb-4 text-sm text-slate-400">State readiness profile for {state.name}.</p>
            <div className="mb-5 rounded-xl bg-teal-50 p-4"><p className="text-xs font-medium uppercase tracking-wide text-teal-800">Composite readiness</p><p className="mt-1 text-3xl font-semibold text-teal-900">{state.readiness}<span className="text-base font-normal text-teal-700"> / 100</span></p><div className="mt-3"><Bar1 v={state.readiness} /></div></div>
            <div className="grid grid-cols-2 gap-3"><Stat label="Plant capacity" value={`${state.capacity_ml.toLocaleString()} ML/yr`} /><Stat label="Production" value={`${state.production_ml.toLocaleString()} ML`} /></div>
            <Link to={`/state/${state.code}`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-brand-700 hover:underline">Open full state profile <span aria-hidden="true">→</span></Link>
          </Card>
          <Card title="Readiness indicators">{data.features.map(feature => <div key={feature.key} className="mb-3 last:mb-0"><div className="mb-1 flex justify-between gap-3 text-xs"><span className="text-slate-600">{feature.label}</span><span className="font-medium text-slate-800">{state[feature.key]} / 100</span></div><Bar1 v={state[feature.key]} /></div>)}</Card>
        </> : selected ? <Card title={boundaryName || 'State selected'}>
          <p className="text-sm leading-6 text-slate-400">Readiness indicators are not available for this state or union territory in the current dataset. No values have been inferred or substituted.</p>
          <button onClick={() => selectState('')} className="mt-4 text-sm font-semibold text-brand-700 hover:underline">Clear selection</button>
        </Card> : <Card title="Select a state"><p className="text-sm leading-6 text-slate-400">Click any state or union territory on the map to view the available state indicators. Areas without readiness data are identified clearly.</p></Card>}
        <Card title="About this map"><p className="text-sm leading-6 text-slate-600">The map displays all state and union territory boundaries. Readiness indicators are available for a subset of states only, so comparisons should be made within the displayed coverage.</p></Card>
      </div>
    </div>;
  }}</Async></Page>;
}
