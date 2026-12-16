import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Bot, ChevronDown, FileText, MessageCircle, Paperclip, Search, Send, Sparkles, X } from 'lucide-react';
import { YearEmissionsData } from '../types';

type ChatMessage = { id: number; role: 'assistant' | 'user'; text: string; files?: string[] };

interface CarbonAssistantProps {
  data: YearEmissionsData;
  orgName: string;
}

const suggestedQuestions = [
  'What is driving our emissions?',
  'Which facility improved the most?',
  'How do the scopes compare?',
  'Find our highest emitting sites'
];

export const CarbonAssistant: React.FC<CarbonAssistantProps> = ({ data, orgName }) => {
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [searchMode, setSearchMode] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const messageEnd = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
      messageEnd.current?.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth' });
    }
  }, [open, messages.length, reduceMotion]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const answerFor = (question: string) => {
    const q = question.toLowerCase();
    const scopes = Object.values(data.scopes).sort((a, b) => b.value - a.value);
    const highestScope = scopes[0];
    const bestImprover = [...data.topFacilities].sort((a, b) => a.trend - b.trend)[0];
    const largestFacility = [...data.topFacilities].sort((a, b) => b.emissions - a.emissions)[0];

    if (q.includes('scope') || q.includes('compare')) {
      return scopes.map((scope) => `${scope.scope}: ${scope.value.toLocaleString()} tCO₂e (${scope.percentage}%)`).join(' · ');
    }
    if (q.includes('improv') || q.includes('reduc')) {
      return bestImprover
        ? `${bestImprover.name} shows the largest reduction in the current facility dataset: ${Math.abs(bestImprover.trend).toFixed(1)}% year over year (${bestImprover.primaryScope}).`
        : 'There are no facility trend records in the current selection.';
    }
    if (q.includes('facility') || q.includes('site') || q.includes('top emit') || q.includes('highest')) {
      const list = [...data.topFacilities].sort((a, b) => b.emissions - a.emissions).slice(0, 5);
      return list.length
        ? list.map((item, index) => `${index + 1}. ${item.name}: ${item.emissions.toLocaleString()} tCO₂e`).join('\n')
        : 'No facility records match the current selection.';
    }
    if (q.includes('trend') || q.includes('change') || q.includes('year')) {
      const change = data.totalEmissions - data.previousYear;
      const pct = data.previousYear ? (change / data.previousYear) * 100 : 0;
      return `${data.year} emissions are ${data.totalEmissions.toLocaleString()} tCO₂e, ${Math.abs(pct).toFixed(1)}% ${change <= 0 ? 'lower' : 'higher'} than the previous year (${data.previousYear.toLocaleString()} tCO₂e).`;
    }
    return `For ${orgName} in FY ${data.year}, total emissions are ${data.totalEmissions.toLocaleString()} tCO₂e. ${highestScope.scope} is the largest source at ${highestScope.value.toLocaleString()} tCO₂e (${highestScope.percentage}%).`;
  };

  const submit = (value = draft) => {
    const text = value.trim();
    if (!text && files.length === 0) return;
    const attachedNames = files.map((file) => file.name);
    const prompt = text || `Please review ${attachedNames.join(', ')}`;
    setMessages((current) => [
      ...current,
      { id: Date.now(), role: 'user', text: prompt, files: attachedNames },
      { id: Date.now() + 1, role: 'assistant', text: answerFor(prompt) }
    ]);
    setDraft('');
    setFiles([]);
    setSearchMode(false);
  };

  const searchResults = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return [...data.topFacilities, ...data.topSources]
      .filter((item) => `${item.name} ${item.location ?? ''} ${item.primaryScope}`.toLowerCase().includes(query))
      .slice(0, 5);
  }, [data, searchQuery]);

  return (
    <>
      <motion.button
        type="button"
        aria-label={open ? 'Close Carbon assistant' : 'Open Carbon assistant'}
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        whileHover={reduceMotion ? undefined : { scale: 1.04, y: -2 }}
        whileTap={reduceMotion ? undefined : { scale: 0.96 }}
        className="fixed bottom-5 right-5 z-[60] flex h-14 items-center gap-2.5 rounded-full bg-[#FF5A00] px-5 text-white shadow-[0_10px_28px_rgba(255,90,0,.3)] transition-colors hover:bg-[#E94F00] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5A00]"
      >
        {open ? <X size={19} /> : <MessageCircle size={20} />}
        <span className="text-[13px] font-semibold">{open ? 'Close' : 'Ask Carbon'}</span>
        {!open && <motion.span aria-hidden="true" className="absolute inset-0 -z-10 rounded-full border-2 border-[#FF5A00]/40" animate={reduceMotion ? undefined : { scale: [1, 1.2], opacity: [0.55, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }} />}
      </motion.button>

      <AnimatePresence>
        {open && (
          <>
            <motion.button aria-label="Close chat backdrop" className="fixed inset-0 z-[60] bg-[#17151D]/20 backdrop-blur-[1px]" onClick={() => setOpen(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduceMotion ? 0 : 0.18 }} />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-labelledby="carbon-assistant-title"
              className="fixed inset-y-0 right-0 z-[61] flex w-full max-w-[440px] flex-col border-l border-[#E9E3DC] bg-[#FFFEFC] shadow-[-16px_0_48px_rgba(30,24,18,.14)]"
              initial={reduceMotion ? { x: 0 } : { x: '100%' }}
              animate={{ x: 0 }}
              exit={reduceMotion ? { x: 0 } : { x: '100%' }}
              transition={{ duration: reduceMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <header className="flex items-center justify-between border-b border-[#EEE9E3] px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-[14px] bg-[#FF5A00] text-white"><Bot size={20} /></span>
                  <div>
                    <h2 id="carbon-assistant-title" className="text-[15px] font-semibold text-[#201D23]">Carbon assistant</h2>
                    <p className="mt-0.5 text-[11px] text-[#77717D]">{orgName} · FY {data.year}</p>
                  </div>
                </div>
                <button type="button" aria-label="Close Carbon assistant" onClick={() => setOpen(false)} className="rounded-lg p-2 text-[#716B76] transition hover:bg-[#F4F0EC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FF5A00]"><X size={18} /></button>
              </header>

              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5">
                {messages.length === 0 ? (
                  <div className="my-auto">
                    <div className="mb-4 grid h-11 w-11 place-items-center rounded-2xl bg-[#FFF0E8] text-[#FF5A00]"><Sparkles size={20} /></div>
                    <h3 className="text-[21px] font-semibold tracking-[-0.03em] text-[#201D23]">What would you like to understand?</h3>
                    <p className="mt-1.5 max-w-[330px] text-[13px] leading-5 text-[#77717D]">Ask about emissions, scopes or facilities in the selected reporting data.</p>
                    <div className="mt-6 space-y-2">
                      {suggestedQuestions.map((question) => (
                        <button key={question} type="button" onClick={() => submit(question)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#EEE8E2] bg-white px-3.5 py-3 text-left text-[12px] font-medium text-[#423D47] transition hover:border-[#FF5A00]/40 hover:bg-[#FFF8F3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FF5A00]">
                          <span>{question}</span><ChevronDown className="-rotate-90 text-[#A19AA2]" size={15} />
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4" aria-live="polite" aria-relevant="additions">
                    {messages.map((message) => (
                      <div key={message.id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                        <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-[13px] leading-5 ${message.role === 'user' ? 'whitespace-pre-wrap bg-[#FF5A00] text-white' : 'whitespace-pre-wrap border border-[#EEE8E2] bg-white text-[#302C34]'}`}>
                          {message.text}
                          {message.files?.map((name) => <div key={name} className="mt-2 flex items-center gap-1.5 text-[11px] opacity-80"><FileText size={13} />{name}</div>)}
                        </div>
                      </div>
                    ))}
                    <div ref={messageEnd} />
                  </div>
                )}

                {searchMode && (
                  <div className="mt-5 rounded-xl border border-[#EEE8E2] bg-white p-3">
                    <label className="mb-2 block text-[11px] font-semibold text-[#635D66]" htmlFor="assistant-search">Search facilities and sources</label>
                    <input id="assistant-search" autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Try a site, city or scope" className="w-full rounded-lg border border-[#E7E0D9] px-3 py-2 text-[12px] outline-none focus:border-[#FF5A00]" />
                    <div className="mt-2 space-y-1">
                      {searchResults.map((item) => <button key={item.id} onClick={() => submit(`Tell me about ${item.name}`)} className="flex w-full justify-between gap-3 rounded-lg px-2 py-2 text-left text-[11px] hover:bg-[#FFF5EF]"><span className="truncate">{item.name}</span><span className="shrink-0 font-mono">{item.emissions.toLocaleString()} t</span></button>)}
                      {searchQuery && searchResults.length === 0 && <p className="px-2 py-2 text-[11px] text-[#827B85]">No matching records in this selection.</p>}
                    </div>
                  </div>
                )}
              </div>

              <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="border-t border-[#EEE9E3] bg-white p-4">
                {files.length > 0 && <div className="mb-2 flex flex-wrap gap-1.5">{files.map((file, index) => <span key={`${file.name}-${index}`} className="inline-flex max-w-full items-center gap-1 rounded-lg bg-[#FFF1E9] px-2 py-1 text-[10px] text-[#A33B00]"><FileText size={12} /><span className="max-w-[220px] truncate">{file.name}</span><button type="button" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, i) => i !== index))}><X size={12} /></button></span>)}</div>}
                <div className="flex items-end gap-1.5 rounded-2xl border border-[#E8E2DC] bg-[#FFFEFC] p-2 focus-within:border-[#FF5A00]/70 focus-within:ring-2 focus-within:ring-[#FF5A00]/10">
                  <button type="button" aria-label="Search dashboard data" aria-pressed={searchMode} onClick={() => setSearchMode((value) => !value)} className={`rounded-lg p-2 transition ${searchMode ? 'bg-[#FFF0E8] text-[#FF5A00]' : 'text-[#78717B] hover:bg-[#F5F1ED]'}`}><Search size={17} /></button>
                  <input ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Ask about your emissions…" className="min-w-0 flex-1 bg-transparent px-1 py-2 text-[13px] text-[#252129] outline-none placeholder:text-[#9B949D]" />
                  <input ref={fileInput} type="file" multiple className="hidden" onChange={(event) => setFiles((current) => [...current, ...Array.from(event.target.files ?? [])])} />
                  <button type="button" aria-label="Attach files" onClick={() => fileInput.current?.click()} className="rounded-lg p-2 text-[#78717B] transition hover:bg-[#F5F1ED] hover:text-[#FF5A00]"><Paperclip size={17} /></button>
                  <button type="submit" aria-label="Send message" disabled={!draft.trim() && files.length === 0} className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#FF5A00] text-white transition hover:bg-[#E94F00] disabled:cursor-not-allowed disabled:bg-[#E5DED8]"><Send size={15} /></button>
                </div>
                <p className="mt-2 px-1 text-[10px] text-[#979099]">Answers use the current dashboard data. Attachments are staged locally in this preview.</p>
              </form>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
