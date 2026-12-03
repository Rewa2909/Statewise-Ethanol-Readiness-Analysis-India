import { lazy, Suspense, useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { Activity, BrainCircuit, Boxes, CircleUserRound, Fuel, Home as HomeIcon, Lightbulb, Menu, Shrink, SlidersHorizontal, TrendingUp, X } from 'lucide-react';
import { AuthProvider, useAuth } from './auth';
import PageHelp from './components/PageHelp';

const Home = lazy(() => import('./pages/Home'));
const Explore = lazy(() => import('./pages/Explore'));
const ML = lazy(() => import('./pages/ML'));
const Clustering = lazy(() => import('./pages/Clustering'));
const PCA = lazy(() => import('./pages/PCA'));
const SHAP = lazy(() => import('./pages/SHAP'));
const Forecast = lazy(() => import('./pages/Forecast'));
const Scenario = lazy(() => import('./pages/Scenario'));
const Account = lazy(() => import('./pages/Account'));
const Profile = lazy(() => import('./pages/Profile'));
const navGroups = [
  ['OVERVIEW', [['/', 'Dashboard', HomeIcon], ['/explore', 'Explore States', Activity]]],
  ['ANALYTICS', [['/ml', 'ML Analytics', BrainCircuit], ['/clustering', 'Clustering', Boxes], ['/pca', 'PCA', Shrink], ['/xai', 'SHAP Insights', Lightbulb], ['/forecast', 'Forecasting', TrendingUp]]],
  ['WORKSPACE', [['/scenario', 'Scenario Lab', SlidersHorizontal], ['/account', 'Account', CircleUserRound]]]
];

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="p-8 text-sm text-slate-500">Checking your account…</p>;
  return user ? children : <Navigate to="/" replace />;
}

function AppShell() {
  const { user, loading } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  return <div className="app-shell relative min-h-screen bg-[#0d1424] lg:flex">
    <div className="aurora-field" aria-hidden="true"><span className="aurora-orb aurora-orb-one" /><span className="aurora-orb aurora-orb-two" /></div>
    {user && <>
      {menuOpen && <button onClick={() => setMenuOpen(false)} aria-label="Close navigation" className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" />}
      <aside className={`${menuOpen ? 'translate-x-0' : '-translate-x-full'} app-sidebar fixed inset-y-0 left-0 z-40 flex w-72 flex-col overflow-y-auto border-r border-white/[0.07] bg-[#111a2e] px-4 py-5 backdrop-blur-xl transition-transform lg:sticky lg:top-0 lg:h-screen lg:w-[250px] lg:translate-x-0`}>
        <div className="mb-8 flex items-center justify-between gap-3 px-1"><div className="flex min-w-0 items-center gap-2.5"><span className="brand-mark flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-500 text-white shadow-lg shadow-violet-950/40"><Fuel size={18} /></span><div className="min-w-0"><p className="truncate text-sm font-bold tracking-tight text-white">ETHANOL</p><p className="truncate text-[10px] font-medium tracking-wide text-slate-400">INTELLIGENCE INDIA</p></div></div><button className="rounded-lg p-2 text-slate-400 hover:bg-white/5 lg:hidden" onClick={() => setMenuOpen(false)} aria-label="Close navigation"><X size={18} /></button></div>
        <nav aria-label="Main navigation" className="flex-1">{navGroups.map(([heading, items]) => <div key={heading} className="mb-6"><p className="mb-2 px-3 text-[10px] font-semibold tracking-[0.13em] text-slate-500">{heading}</p>{items.map(([path, label, Icon]) => <NavLink key={path} to={path} end={path === '/'} onClick={() => setMenuOpen(false)} className={({ isActive }) => `nav-item mb-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] transition ${isActive ? 'bg-violet-500/15 font-semibold text-violet-200' : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'}`}><span className="nav-icon flex"><Icon size={16} strokeWidth={1.8} /></span>{label}</NavLink>)}</div>)}</nav>
        <div className="rounded-2xl border border-white/[0.07] bg-white/[0.035] p-3 shadow-sm"><p className="text-[11px] font-semibold text-slate-300">Your workspace</p><p className="mt-2 truncate text-[11px] text-slate-500">{user.email}</p><NavLink to="/account" onClick={() => setMenuOpen(false)} className="mt-2 inline-block text-[11px] font-semibold text-violet-300 hover:text-violet-200">Account settings →</NavLink></div>
      </aside>
    </>}
    <main className={`relative z-10 min-h-screen min-w-0 flex-1 ${user ? 'lg:mr-[340px]' : ''}`}>
      {user && <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 py-2.5 backdrop-blur lg:hidden"><button className="rounded-lg p-2 hover:bg-slate-100" onClick={() => setMenuOpen(true)} aria-label="Open navigation"><Menu size={20} /></button><span className="text-sm font-semibold text-slate-900">Ethanol Intelligence India</span><span className="w-9" /></header>}
      <Suspense fallback={<p className="p-8 text-sm text-slate-500">Loading page…</p>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Protected><Explore /></Protected>} />
          <Route path="/ml" element={<Protected><ML /></Protected>} />
          <Route path="/clustering" element={<Protected><Clustering /></Protected>} />
          <Route path="/pca" element={<Protected><PCA /></Protected>} />
          <Route path="/xai" element={<Protected><SHAP /></Protected>} />
          <Route path="/forecast" element={<Protected><Forecast /></Protected>} />
          <Route path="/scenario" element={<Protected><Scenario /></Protected>} />
          <Route path="/account" element={<Protected><Account /></Protected>} />
          <Route path="/state/:code" element={<Protected><Profile /></Protected>} />
          <Route path="/assistant" element={<Navigate to="/" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </main>
    {!loading && user && <PageHelp />}
  </div>;
}

export default function App() {
  return <AuthProvider><AppShell /></AuthProvider>;
}
