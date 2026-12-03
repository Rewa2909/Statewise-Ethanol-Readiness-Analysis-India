import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Bot, ChevronDown, MessageCircle, Send, X } from 'lucide-react';
import { post, useApi } from '../api';

const PAGE_DETAILS = {
  '/': ['Dashboard', ['What does E20 mean?', 'What should I explore?']],
  '/explore': ['State readiness explorer', ['How is readiness calculated?', 'Why are states missing?']],
  '/ml': ['ML model comparison', ['Which model is ranked best?', 'What does R² mean?']],
  '/clustering': ['State clustering', ['How are clusters formed?', 'Why is a state shown as noise?']],
  '/pca': ['PCA and production drivers', ['Does PCA prove causation?', 'Which variable correlates with production?']],
  '/xai': ['SHAP readiness explanation', ['What do positive contributions mean?', 'Are these percentages?']],
  '/forecast': ['Production forecasting', ['What do the projected lines mean?', 'How does the forecast change by state?']],
  '/scenario': ['Policy Scenario Lab', ['How do scenario assumptions work?', 'What is the production impact?']],
  '/state/': ['State profile', ['What drives this state score?', 'How was this value calculated?']]
};
const displaySource = source => `${source.title}${source.stateCode ? ` · ${source.stateCode}` : ''}`;

export default function PageHelp() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(() => typeof window === 'undefined' || window.innerWidth >= 1024), [question, setQuestion] = useState(''), [messages, setMessages] = useState([]), [busy, setBusy] = useState(false);
  const bottomRef = useRef(null), status = useApi(open ? '/api/help/status' : null);
  const page = useMemo(() => {
    const key = pathname.startsWith('/state/') ? '/state/' : pathname;
    const [title, questions] = PAGE_DETAILS[key] || PAGE_DETAILS['/'];
    return { key, title, questions };
  }, [pathname]);
  useEffect(() => {
    setMessages([{ role: 'assistant', content: `Ask me about ${page.title}, the ethanol policy, state indicators, or how to use this analysis. I’ll use the available project data and clearly distinguish supporting information from model-generated insights.` }]);
    setQuestion('');
  }, [page]);
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, open]);

  const ask = async value => {
    const text = value.trim();
    if (!text || busy) return;
    setQuestion('');
    setMessages(current => [...current, { role: 'user', content: text }]);
    setBusy(true);
    try {
      const history = messages.filter(message => message.role === 'user' || (message.role === 'assistant' && message.sources?.length)).slice(-4);
      const result = await post('/api/help/chat', { question: text, page: page.key, history });
      setMessages(current => [...current, { role: 'assistant', content: result.answer, sources: result.sources }]);
    } catch (error) {
      setMessages(current => [...current, { role: 'error', content: error.message }]);
    } finally {
      setBusy(false);
    }
  };

  return <div className="fixed bottom-3 right-3 z-50 flex flex-col sm:bottom-5 sm:right-5 lg:inset-y-3 lg:right-3 lg:w-[316px] lg:justify-end">
    {open && <section aria-label="AI assistant chat" className="mb-3 flex h-[min(36rem,calc(100dvh-5.5rem))] w-[min(25rem,calc(100vw-1.5rem))] min-h-0 flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151e32] shadow-2xl lg:mb-0 lg:h-full lg:w-full">
      <header className="flex items-center justify-between border-b border-white/[0.07] bg-[#111a2e] px-4 py-3 text-white">
        <div className="flex min-w-0 items-center gap-2"><span className="shrink-0 rounded-lg bg-violet-500/15 p-2 text-violet-200"><Bot size={18} /></span><div className="min-w-0"><p className="text-sm font-semibold">AI assistant</p><p className="truncate text-[11px] text-slate-400">{page.title}</p></div></div>
        <button onClick={() => setOpen(false)} className="rounded-lg p-2 text-slate-300 hover:bg-white/10 hover:text-white" aria-label="Close AI assistant"><X size={17} /></button>
      </header>
      <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2 text-[10px] text-slate-400"><span>Retrieval-grounded project assistance</span><span className={status.d?.available ? 'text-emerald-300' : 'text-amber-300'}>{status.d?.available ? status.d.model : status.d?.configured ? 'Model unavailable' : 'Ollama needs configuration'}</span></div>
      <div className="flex-1 space-y-3 overflow-y-auto bg-[#0f1728] p-3" aria-live="polite">
        {messages.map((message, index) => <div key={index}>
          <p className={`max-w-[94%] whitespace-pre-wrap rounded-2xl px-3 py-2.5 text-xs leading-5 ${message.role === 'user' ? 'ml-auto rounded-tr-sm bg-violet-500 text-white' : message.role === 'error' ? 'rounded-tl-sm border border-rose-400/20 bg-rose-400/10 text-rose-200' : 'rounded-tl-sm border border-white/[0.07] bg-[#151e32] text-slate-300'}`}>{message.content}</p>
          {message.sources?.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{message.sources.map((source, sourceIndex) => <span key={`${source.title}-${sourceIndex}`} title={source.page} className="rounded-full border border-white/[0.08] bg-[#111a2e] px-2 py-1 text-[9px] text-slate-400">[{sourceIndex + 1}] {displaySource(source)}</span>)}</div>}
        </div>)}
        {busy && <p className="text-xs text-slate-400">Searching project data and waiting for the local model…</p>}
        <div ref={bottomRef} />
      </div>
      <div className="space-y-2 border-t border-white/[0.07] bg-[#151e32] p-3">
        <div className="flex flex-wrap gap-1.5">{page.questions.map(prompt => <button key={prompt} disabled={busy} onClick={() => ask(prompt)} className="rounded-full border border-violet-400/20 bg-violet-400/10 px-2.5 py-1 text-[10px] text-violet-200 hover:bg-violet-400/20 disabled:opacity-50">{prompt}</button>)}</div>
        <form onSubmit={event => { event.preventDefault(); ask(question); }} className="flex gap-2">
          <input value={question} maxLength={1000} onChange={event => setQuestion(event.target.value)} disabled={busy} placeholder="Ask the AI assistant…" aria-label="Ask the AI assistant" className="min-w-0 flex-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-3 py-2.5 text-xs text-slate-100 outline-none placeholder:text-slate-500 focus:border-violet-400/50 disabled:bg-white/[0.02]" />
          <button type="submit" disabled={busy || !question.trim()} aria-label="Send AI assistant question" className="rounded-lg bg-violet-500 px-3 text-white hover:bg-violet-400 disabled:opacity-50"><Send size={15} /></button>
        </form>
      </div>
    </section>}
    <button onClick={() => setOpen(value => !value)} aria-expanded={open} aria-label={open ? 'Close AI assistant' : 'Open AI assistant'} className={`ml-auto flex shrink-0 items-center gap-2 rounded-full border border-violet-400/20 bg-violet-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-950/40 transition hover:bg-violet-400 ${open ? 'lg:hidden' : ''}`}><MessageCircle size={18} />{open ? 'Close assistant' : 'AI assistant'}<ChevronDown className={open ? '' : 'hidden'} size={15} /></button>
  </div>;
}
