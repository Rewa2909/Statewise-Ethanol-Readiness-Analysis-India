import { motion, useReducedMotion } from 'framer-motion'; import { Loader2, AlertTriangle } from 'lucide-react'; import { useApi } from '../api';
export const Page = ({ title, sub, children }) => {
  const reduceMotion = useReducedMotion();
  return <motion.div initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduceMotion ? 0 : 0.45, ease: 'easeOut' }} className="mx-auto w-full min-w-0 max-w-7xl p-5 lg:p-8">
  <h1 className="text-2xl font-semibold tracking-tight text-slate-100">{title}</h1><p className="mt-1 text-sm text-slate-400">{sub}</p>
  <div className="mt-5">{children}</div></motion.div>;
};
export const Card = ({ title, children, className = '' }) => {
  const reduceMotion = useReducedMotion();
  return <motion.div initial={{ opacity: 0, y: reduceMotion ? 0 : 8 }} whileInView={{ opacity: 1, y: 0 }} whileHover={reduceMotion ? undefined : { y: -3, transition: { duration: 0.2 } }} viewport={{ once: true, amount: 0.12 }} className={`card-surface min-w-0 rounded-2xl border border-white/[0.07] bg-[#151e32]/95 p-5 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)] backdrop-blur-sm ${className}`}>{title && <h3 className="mb-3 font-medium text-slate-100">{title}</h3>}{children}</motion.div>;
};
export const Async = ({ r, children }) => r.e ? <div className="flex items-center gap-2 text-red-700 bg-red-50 border border-red-200 rounded-xl p-4"><AlertTriangle size={16} />Could not load data (is the API running on :4000?) — {r.e}</div> : !r.d ? <div className="flex items-center gap-2 text-slate-500 p-6"><Loader2 className="animate-spin" size={16} />Loading…</div> : children(r.d);
export const Stat = ({ label, value, i = 0 }) => {
  const reduceMotion = useReducedMotion();
  return <motion.div initial={{ opacity: 0, y: reduceMotion ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduceMotion ? 0 : i * .08 }} whileHover={reduceMotion ? undefined : { y: -3 }} className="card-surface rounded-2xl border border-white/[0.07] bg-[#151e32]/95 p-5 shadow-[0_18px_40px_-28px_rgba(0,0,0,0.9)] backdrop-blur-sm"><p className="text-xs uppercase tracking-wide text-slate-400">{label}</p><p className="mt-2 text-2xl font-semibold text-violet-200">{value}</p></motion.div>;
};
export const Note = ({ children }) => <p className="text-xs text-slate-500 mt-3">{children}</p>;
export const Bar1 = ({ v }) => <div className="h-2 bg-slate-100 rounded-full overflow-hidden"><motion.div initial={{ width: 0 }} animate={{ width: `${v}%` }} className="h-full bg-brand-500" /></div>;
export const StateSelect = ({ value, onChange }) => { const { d } = useApi('/api/states'); return <select value={value} onChange={e => onChange(e.target.value)} className="border border-slate-300 rounded-lg px-3 py-2 text-sm bg-white">{d?.states.map(s => <option key={s.code} value={s.code}>{s.name}</option>)}</select>; };
