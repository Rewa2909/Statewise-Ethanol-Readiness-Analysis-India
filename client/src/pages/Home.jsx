import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, Building2, Droplets, Factory, Fuel, Leaf, ShieldCheck, Sparkles } from 'lucide-react';
import { useAuth } from '../auth';
import { useApi } from '../api';
import { Card, Async } from '../components/ui';

function SignInCard() {
  const { signIn, signUp, forgotPassword, resetPassword } = useAuth();
  const resetToken = new URLSearchParams(window.location.search).get('reset');
  const [mode, setMode] = useState(resetToken ? 'reset' : 'login'), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState(), [notice, setNotice] = useState();
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError(); setNotice();
    try {
      if (mode === 'register') {
        await signUp(email, password);
        setNotice('Account created. You are now signed in.');
      } else if (mode === 'forgot') {
        const data = await forgotPassword(email);
        if (data.resetUrl) {
          setNotice(<span>Password reset link generated. <a className="font-semibold underline" href={data.resetUrl}>Open reset link</a></span>);
        } else {
          setNotice('If an account exists for that email, password reset instructions have been sent.');
        }
      } else if (mode === 'reset') {
        if (password !== confirmPassword) throw new Error('Passwords do not match.');
        await resetPassword(resetToken, password);
        setPassword('');
        setConfirmPassword('');
        setMode('login');
        setNotice('Password updated. Sign in with your new password.');
        window.history.replaceState({}, '', window.location.pathname);
      } else {
        await signIn(email, password);
      }
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  };
  return <Card className="mx-auto w-full max-w-md border-violet-400/15 bg-[#111a2e] shadow-2xl">
    <div className="mb-4"><p className="text-xs font-semibold uppercase tracking-wider text-violet-300">Welcome to Ethanol Intelligence India</p><h2 id="sign-in-title" className="mt-1 text-lg font-semibold text-slate-100">{mode === 'login' ? 'Sign in to explore' : mode === 'register' ? 'Create your free account' : mode === 'forgot' ? 'Reset your password' : 'Choose a new password'}</h2></div>
    {mode !== 'forgot' && mode !== 'reset' && <div className="mb-5 flex rounded-xl border border-white/[0.07] bg-[#0d1424] p-1"><button type="button" onClick={() => { setMode('login'); setError(); setNotice(); }} className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${mode === 'login' ? 'bg-violet-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>Sign in</button><button type="button" onClick={() => { setMode('register'); setError(); setNotice(); }} className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${mode === 'register' ? 'bg-violet-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'}`}>Create account</button></div>}
    <p className="mt-1 text-sm text-slate-400">{mode === 'forgot' ? 'Enter your account email to generate a password reset link.' : mode === 'reset' ? 'Enter and confirm your new password.' : 'Sign in is required to view state data, analytics and the AI assistant.'}</p>
    <form onSubmit={submit} className="mt-4 space-y-3">
      {mode !== 'reset' && <label className="block text-xs font-medium text-slate-300">Email address<input required type="email" autoComplete="email" autoFocus value={email} onChange={event => setEmail(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/[0.09] bg-white/[0.04] px-3 py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-violet-400/60" /></label>}
      {mode !== 'forgot' && <label className="block text-xs font-medium text-slate-300">{mode === 'reset' ? 'New password' : 'Password'}<input required type="password" minLength={mode === 'login' ? undefined : 10} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={event => setPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/[0.09] bg-white/[0.04] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-violet-400/60" />{mode !== 'login' && <span className="mt-1 block text-[11px] text-slate-400">At least 10 characters with a letter and number.</span>}</label>}
      {mode === 'reset' && <label className="block text-xs font-medium text-slate-300">Confirm new password<input required type="password" minLength={10} autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} className="mt-1.5 w-full rounded-lg border border-white/[0.09] bg-white/[0.04] px-3 py-2.5 text-sm text-slate-100 outline-none focus:border-violet-400/60" /></label>}
      {error && <p role="alert" className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 p-2.5 text-xs text-emerald-800">{notice}</p>}
      <button disabled={busy} className="w-full rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-950/30 hover:bg-violet-400 disabled:opacity-60">{busy ? 'Please wait…' : mode === 'login' ? 'Sign in and explore' : mode === 'register' ? 'Create Account' : mode === 'forgot' ? 'Generate reset link' : 'Update password'}</button>
    </form>
    {mode === 'login' && <button type="button" onClick={() => { setMode('forgot'); setError(); setNotice(); setPassword(''); }} className="mt-3 w-full text-center text-xs font-semibold text-violet-300 hover:text-violet-200">Forgot password?</button>}
    {(mode === 'forgot' || mode === 'reset') && <button type="button" onClick={() => { setMode('login'); setError(); setNotice(); window.history.replaceState({}, '', window.location.pathname); }} className="mt-3 w-full text-center text-xs font-semibold text-violet-300 hover:text-violet-200">Back to sign in</button>}
  </Card>;
}

function PublicDashboard() {
  const [showSignIn, setShowSignIn] = useState(() => Boolean(new URLSearchParams(window.location.search).get('reset')));
  useEffect(() => {
    const timer = window.setTimeout(() => setShowSignIn(true), 5000);
    return () => window.clearTimeout(timer);
  }, []);
  return   <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:px-8 lg:py-12">
    <section className="overflow-hidden rounded-3xl border border-white/[0.07] bg-gradient-to-br from-[#171f36] via-[#18223b] to-[#30264e] p-6 text-white shadow-[0_24px_60px_-30px_rgba(0,0,0,0.8)] sm:p-10">
  <div className="max-w-4xl"><span className="inline-flex items-center gap-2 rounded-full border border-violet-300/20 bg-violet-400/10 px-3 py-1 text-xs text-violet-100"><Fuel size={14} /> ETHANOL BLENDED PETROL IN INDIA</span><h1 className="mt-5 text-3xl font-semibold tracking-tight sm:text-5xl">Understanding India’s shift to ethanol-blended petrol</h1><p className="mt-4 max-w-3xl text-sm leading-7 text-slate-300 sm:text-base">India’s ethanol blending programme mixes ethanol with petrol, reducing the share of fossil petrol in the blended fuel rather than replacing petrol entirely. The transition connects fuel policy with agricultural feedstocks, distillery and blending capacity, transport infrastructure, vehicle compatibility and responsible water use. Explore how the blend works, why the country is pursuing it, and the practical trade-offs that shape implementation across states.</p><a href="#policy" className="mt-6 inline-flex items-center gap-2 rounded-xl border border-violet-300/20 bg-violet-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-950/30 hover:bg-violet-400">Explore the ethanol pathway</a></div>
    </section>
    <div className="mt-6 space-y-5">
        <div id="policy"><Card title="India’s ethanol blending pathway">
          <p className="text-sm leading-7 text-slate-400">Ethanol-blended petrol is a motor fuel made by combining petrol with ethanol, an alcohol that can be produced from plant-based feedstocks. Blend labels describe the proportion of ethanol in the finished fuel: for example, E20 denotes a blend containing 20% ethanol and 80% petrol by volume. Blending is therefore a partial substitution within petrol—not a transition to a fuel with no petrol.</p>
          <p className="mt-3 text-sm leading-7 text-slate-400">India’s national roadmap identified E20 as a policy milestone for 2025. Because that target year has passed, it should be understood as a dated roadmap commitment, not proof by itself of current nationwide achievement. Actual blending levels and availability can vary by time and location; current official reporting is needed to establish progress.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-violet-400/10 bg-violet-400/[0.07] p-4"><Leaf size={18} className="text-violet-300" /><h3 className="mt-2 text-sm font-semibold text-slate-100">Why blend ethanol?</h3><p className="mt-1 text-xs leading-5 text-slate-400">The programme seeks to diversify transport-fuel inputs and create demand for eligible domestic feedstocks. Benefits depend on how ethanol is produced and supplied.</p></div>
            <div className="rounded-xl border border-blue-400/10 bg-blue-400/[0.07] p-4"><Factory size={18} className="text-blue-300" /><h3 className="mt-2 text-sm font-semibold text-slate-100">What makes it possible?</h3><p className="mt-1 text-xs leading-5 text-slate-400">Reliable feedstock, distillery output, storage, transport, blending facilities and retail distribution all influence supply and regional readiness.</p></div>
            <div className="rounded-xl border border-amber-400/10 bg-amber-400/[0.07] p-4"><Droplets size={18} className="text-amber-300" /><h3 className="mt-2 text-sm font-semibold text-slate-100">What needs care?</h3><p className="mt-1 text-xs leading-5 text-slate-400">Feedstock and water demand, land-use effects, lifecycle emissions and compatibility across vehicles and fuel infrastructure require assessment.</p></div>
          </div>
          <div className="mt-5 rounded-xl border border-white/[0.07] bg-[#0f1728] p-4">
            <h3 className="text-sm font-semibold text-slate-100">A state-by-state transition</h3>
            <p className="mt-2 text-sm leading-6 text-slate-400">States differ in crops, water availability, industrial capacity, roads and railways, logistics and fuel demand. These differences affect where ethanol can be produced, how it reaches blending locations and which sustainability constraints should be considered. A useful readiness assessment looks across this connected supply chain instead of relying on a single production or blending figure.</p>
          </div>
        </Card></div>
        <Card className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center"><div><h2 className="font-semibold text-slate-100">Explore the ethanol intelligence workspace</h2><p className="mt-1 text-sm text-slate-400">Sign in or create an account to view state profiles, analytics, scenarios and the AI assistant.</p></div><button onClick={() => setShowSignIn(true)} className="shrink-0 rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white hover:bg-violet-400">Sign in / create account</button></Card>
        <div className="flex items-start gap-2 rounded-xl border border-white/[0.07] bg-[#151e32] p-3 text-xs leading-5 text-slate-400"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-violet-300" />Your account stores your email and your saved AI assistant and scenario history.</div>
    </div>
    {showSignIn && <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/65 p-3 backdrop-blur-sm sm:p-6" role="presentation"><div role="dialog" aria-modal="true" aria-labelledby="sign-in-title" className="my-auto w-full max-w-md"><SignInCard /></div></div>}
  </div>;
}

function SignedInDashboard() {
  const { user } = useAuth(), r = useApi('/api/states');
  const reduceMotion = useReducedMotion();
  return <div className="mx-auto min-h-screen max-w-[1600px] px-4 py-5 sm:px-6 lg:px-9 lg:py-8">
    <Async r={r}>{data => {
      const states = data.states;
      const totalProduction = states.reduce((sum, state) => sum + state.production_ml, 0);
      const totalCapacity = states.reduce((sum, state) => sum + state.capacity_ml, 0);
      const averageReadiness = states.reduce((sum, state) => sum + state.readiness, 0) / states.length;
      const greetingName = user.email.split('@')[0].split(/[._-]/).filter(Boolean)[0] || 'there';
      const metrics = [
        { label: 'Annual production', value: `${totalProduction.toLocaleString()} ML`, change: 'States included in the workspace', icon: Fuel, tint: 'bg-violet-500/15 text-violet-200' },
        { label: 'Installed capacity', value: `${totalCapacity.toLocaleString()} ML/yr`, change: 'Total reported capacity', icon: Factory, tint: 'bg-cyan-500/15 text-cyan-200' },
        { label: 'Average readiness', value: `${averageReadiness.toFixed(1)} / 100`, change: 'Weighted readiness index', icon: Activity, tint: 'bg-emerald-500/15 text-emerald-200' },
        { label: 'States represented', value: `${states.length}`, change: 'Available state profiles', icon: Building2, tint: 'bg-amber-500/15 text-amber-200' }
      ];
      return <>
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div><div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-violet-400/20 bg-violet-400/10 px-2.5 py-1 text-[11px] font-semibold text-violet-200"><Sparkles size={12} /> ETHANOL INSIGHTS</div><h1 id="dashboard-title" className="text-2xl font-semibold tracking-tight text-slate-100 sm:text-3xl">Good day, {greetingName}</h1><p className="mt-1 text-sm text-slate-400">A state-level overview of ethanol readiness and production capacity.</p></div>
        </div>
        <motion.section aria-labelledby="dashboard-title" initial="hidden" animate="visible" variants={{ visible: { transition: { staggerChildren: reduceMotion ? 0 : 0.1 } } }} className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map(({ label, value, change, icon: Icon, tint }, index) => <motion.article key={label} variants={{ hidden: { opacity: 0, y: reduceMotion ? 0 : 18 }, visible: { opacity: 1, y: 0, transition: { duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' } } }} whileHover={reduceMotion ? undefined : { y: -5, transition: { duration: 0.2 } }} className="group relative isolate overflow-hidden rounded-2xl border border-white/[0.07] bg-[#151e32]/95 p-5 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)] backdrop-blur-sm sm:p-6">
            <div className={`absolute inset-x-0 top-0 h-1 ${index === 0 ? 'bg-gradient-to-r from-violet-400 to-fuchsia-400' : index === 1 ? 'bg-gradient-to-r from-cyan-400 to-sky-400' : index === 2 ? 'bg-gradient-to-r from-emerald-400 to-teal-400' : 'bg-gradient-to-r from-amber-400 to-orange-400'}`} />
            <div className="absolute -right-10 -top-10 -z-10 h-32 w-32 rounded-full bg-slate-100/70 blur-2xl transition duration-500 group-hover:scale-150" />
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">{label}</p><p className="mt-4 text-3xl font-semibold tracking-tight text-slate-100 sm:text-[2rem]">{value}</p></div>
              <span className={`rounded-2xl p-3 ${tint} transition-transform duration-300 group-hover:rotate-[-6deg] group-hover:scale-110`}><Icon size={20} /></span>
            </div>
            <p className="mt-4 border-t border-white/[0.07] pt-3 text-xs text-slate-400">{change}</p>
          </motion.article>)}
        </motion.section>
        <section className="mt-7 grid gap-4 lg:grid-cols-2">
          <Card title="India’s shift to ethanol-blended petrol">
            <p className="text-sm leading-7 text-slate-400">Ethanol blending combines ethanol with petrol; it reduces the petrol share in the finished fuel rather than replacing petrol entirely. E20 means a blend of 20% ethanol and 80% petrol by volume. India’s roadmap identified E20 as a 2025 milestone. Since the target year has passed, current achievement should be checked against recent official reporting rather than inferred from the target itself.</p>
          </Card>
          <Card title="From crops to blended fuel">
            <p className="text-sm leading-7 text-slate-400">Ethanol supply depends on feedstocks such as sugarcane and grains, conversion capacity, storage and transport. A stable supply chain must connect production regions with depots and blending facilities while accounting for seasonal variation and competing uses of crops.</p>
          </Card>
          <Card title="Balancing energy and sustainability" className="lg:col-span-2">
            <p className="text-sm leading-7 text-slate-400">Blending can diversify petrol inputs, but its overall value depends on how the ethanol is produced. Water use, feedstock choices, lifecycle emissions, food and land considerations, vehicle compatibility and distribution costs all matter. These factors should be evaluated together and with reliable current data. State capacity, production, roads, rail, logistics and demand help explain why readiness and supply conditions differ across India.</p>
          </Card>
        </section>
      </>;
    }}</Async>
  </div>;
}

export default function Home() {
  const { user, loading } = useAuth();
  if (loading) return <div className="p-8 text-sm text-slate-500">Loading account…</div>;
  return user ? <SignedInDashboard /> : <PublicDashboard />;
}
