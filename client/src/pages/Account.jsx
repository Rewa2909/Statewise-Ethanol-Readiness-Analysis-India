import { useState } from 'react';
import { CircleUserRound, History, LogOut, MessageCircle, Sparkles } from 'lucide-react';
import { useApi } from '../api';
import { useAuth } from '../auth';
import { Card, Page } from '../components/ui';

function dateLabel(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString();
}

export default function Account() {
  const { user, signOut } = useAuth();
  const history = useApi('/api/account/history');
  const [busy, setBusy] = useState(false), [error, setError] = useState();
  const logout = async () => {
    setBusy(true); setError();
    try { await signOut(); }
    catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  };
  const scenarios = history.d?.scenarios || [], questions = history.d?.questions || [];
  return <Page title="Account" sub="Manage your sign-in and review the activity saved to your account.">
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        <Card>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3"><span className="rounded-xl bg-teal-50 p-3 text-teal-800"><CircleUserRound size={21} /></span><div><h2 className="font-semibold text-slate-900">{user.email}</h2><p className="mt-1 text-xs text-slate-500">Account created {dateLabel(user.createdAt)}</p></div></div>
          </div>
        </Card>
        {error && <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">{error}</p>}
        <Card title={<span className="inline-flex items-center gap-2"><History size={17} />Your saved activity</span>}>
          {history.e ? <p role="alert" className="text-sm text-rose-700">Could not load account history: {history.e}</p> : !history.d ? <p className="text-sm text-slate-500">Loading your private activity…</p> : <div className="grid gap-4 md:grid-cols-2">
            <section><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800"><Sparkles size={15} />Scenario history</h3>{scenarios.length ? <ul className="space-y-2">{scenarios.map(item => <li key={item.id} className="rounded-xl border border-slate-100 p-3"><div className="flex justify-between gap-2"><strong className="text-sm text-slate-800">{item.stateCode} · {item.result.changes.productionPercent > 0 ? '+' : ''}{item.result.changes.productionPercent}% production</strong><span className="text-[11px] text-slate-400">{dateLabel(item.createdAt)}</span></div><p className="mt-1 text-xs text-slate-500">{item.result.baseline.production.toLocaleString()} → {item.result.scenario.production.toLocaleString()} ML</p></li>)}</ul> : <p className="rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500">No saved scenarios yet.</p>}</section>
            <section><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-200"><MessageCircle size={15} />AI assistant questions</h3>{questions.length ? <ul className="space-y-2">{questions.map(item => <li key={item.id} className="rounded-xl border border-white/[0.07] p-3"><p className="text-sm text-slate-200">{item.question}</p><p className="mt-1 text-[11px] text-slate-400">{item.page} · {dateLabel(item.createdAt)}</p></li>)}</ul> : <p className="rounded-xl bg-white/[0.03] p-3 text-xs leading-5 text-slate-400">No saved AI assistant questions yet.</p>}</section>
          </div>}
        </Card>
      </div>
      <div className="space-y-4">
        <Card><p className="text-sm leading-6 text-slate-600">Your email and saved activity are stored in the configured account database.</p><button onClick={logout} disabled={busy} className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"><LogOut size={15} />Sign out</button></Card>
      </div>
    </div>
  </Page>;
}
