import { useEffect, useRef, useState, type FormEvent, type PointerEvent } from 'react';
import { ArrowUp, Maximize2, MessageCircle, Minimize2, Plus, X } from 'lucide-react';
import type { YearEmissionsData } from '../../types';
import { Button } from './Controls';
import { ledgerLink, ledgerSites, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import { articles, assistantPageLabel, assistantPrompts, assistantReply, formatAssistantNumber, type AssistantReply } from './assistantContent';
import type { Page } from './navigation';
import avatarDocument from './capsule-avatar.html?raw';

const tabs = ['Ask', 'Help', 'History'] as const;
type Tab = typeof tabs[number];
type Turn = { question: string; reply?: AssistantReply; stopped?: boolean; failed?: boolean };
type Conversation = { id: number; turns: Turn[]; draft: string };
const newConversation = (id: number): Conversation => ({ id, turns: [], draft: '' });

export function CapsuleChat({ data, page, filters, rows, allRows }: { data: YearEmissionsData; page: Page; filters: LedgerFilters; rows: DemoRecord[]; allRows: DemoRecord[] }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>('Ask');
  const [conversations, setConversations] = useState([newConversation(1)]);
  const [active, setActive] = useState(1);
  const [waiting, setWaiting] = useState(false);
  const [atLatest, setAtLatest] = useState(true);
  const [filter, setFilter] = useState('');
  const [support, setSupport] = useState(false);
  const [supportDraft, setSupportDraft] = useState('');
  const [notice, setNotice] = useState('');
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const frame = useRef<HTMLIFrameElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const log = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollPositions = useRef<Record<number, number>>({});
  const conversation = conversations.find(item => item.id === active) ?? conversations[0];

  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.source === frame.current?.contentWindow && event.data === 'tula-capsule-transparent') setReady(true);
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, []);
  useEffect(() => () => { if (timer.current !== null) clearTimeout(timer.current); }, []);

  useEffect(() => {
    const dialog = panel.current;
    if (!open || !dialog) return;
    const media = matchMedia('(max-width: 600px)');
    function syncMode() {
      if (!dialog) return;
      if (dialog.open) dialog.close();
      if (media.matches) dialog.showModal();
      else dialog.show();
      dialog.querySelector<HTMLElement>('[data-initial-focus]')?.focus();
    }
    syncMode();
    media.addEventListener('change', syncMode);
    return () => media.removeEventListener('change', syncMode);
  }, [open]);

  useEffect(() => {
    if (open && tab === 'Ask' && log.current) log.current.scrollTop = scrollPositions.current[active] ?? 0;
  }, [open, tab, active]);
  useEffect(() => {
    if (atLatest && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [conversation.turns, waiting, atLatest]);

  function updateConversation(id: number, update: (item: Conversation) => Conversation) {
    setConversations(items => items.map(item => item.id === id ? update(item) : item));
  }

  function relayPointer(event: PointerEvent<HTMLButtonElement>) {
    if (!ready || open) return;
    const bounds = frame.current?.getBoundingClientRect();
    if (!bounds) return;
    frame.current?.contentWindow?.postMessage({
      type: 'tula-capsule-pointer', event: event.type, x: event.clientX - bounds.left,
      y: event.clientY - bounds.top, pointerType: event.pointerType,
    }, '*');
  }

  function close() {
    panel.current?.close();
    setOpen(false);
    launcher.current?.focus();
  }

  function stop() {
    if (timer.current === null) return;
    clearTimeout(timer.current);
    timer.current = null;
    setWaiting(false);
    updateConversation(active, item => ({ ...item, turns: item.turns.map((turn, index) =>
      index === item.turns.length - 1 ? { ...turn, stopped: true } : turn) }));
  }

  function startChat() {
    stop();
    const id = conversations[0].id + 1;
    setConversations(items => [newConversation(id), ...items]);
    setActive(id);
    setTab('Ask');
    setNotice('');
  }

  function send(question: string, retry = false) {
    const text = question.trim();
    if (!text || timer.current !== null) return;
    setAtLatest(true);
    setTab('Ask');
    setWaiting(true);
    setNotice('');
    updateConversation(active, item => ({
      ...item, draft: retry ? item.draft : '',
      turns: [...(retry ? item.turns.slice(0, -1) : item.turns), { question: text }],
    }));
    // Brief cancellable latency for the local UI preview.
    timer.current = setTimeout(() => {
      let result: Turn;
      try { result = { question: text, reply: assistantReply(text, data, filters, rows, allRows) }; }
      catch { result = { question: text, failed: true }; }
      updateConversation(active, item => ({ ...item, turns: [...item.turns.slice(0, -1), result] }));
      timer.current = null;
      setWaiting(false);
    }, 550);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(conversation.draft);
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setNotice('Copied to clipboard.');
    } catch {
      setNotice('Clipboard is unavailable. Select the text to copy it.');
    }
  }

  const pageLabel = assistantPageLabel(page);
  const reportContext = [
    filters.from ? `${filters.from} to ${filters.to}` : `FY ${data.year}`,
    filters.organisation,
    ledgerSites.find(site => site.id === filters.site)?.name,
    filters.scope ? `Scope ${filters.scope.at(-1)}` : '',
    filters.basis === 'market' ? 'Market-based Scope 2' : 'Location-based Scope 2',
  ].filter(Boolean).join(' · ');
  return <div className="capsule-chat">
    {open && <dialog ref={panel} className="capsule-panel" data-expanded={expanded} id="capsule-chat-panel"
      aria-labelledby="capsule-chat-title" onCancel={event => { event.preventDefault(); close(); }}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); close(); } }}>
      <header>
        <div className="capsule-title"><span className="capsule-title-mark" aria-hidden="true">✦</span><div><h2 id="capsule-chat-title">Capsule Pal</h2><p className="metadata">AI reporting assistant</p></div></div>
        <div className="capsule-header-actions">
          <button type="button" className="capsule-close" aria-label="New conversation" onClick={startChat}><Plus size={18} aria-hidden="true" /></button>
          <button type="button" className="capsule-close capsule-expand" aria-label={expanded ? 'Collapse chat' : 'Expand chat'} aria-pressed={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? <Minimize2 size={18} aria-hidden="true" /> : <Maximize2 size={18} aria-hidden="true" />}
          </button>
          <button type="button" className="capsule-close" aria-label="Close chat" onClick={close}><X size={20} aria-hidden="true" /></button>
        </div>
      </header>
      <div className="capsule-tabs" role="tablist" aria-label="Assistant sections">
        {tabs.map((name, i) => <button type="button" key={name} role="tab" id={`capsule-tab-${name}`}
          aria-controls="capsule-content" aria-selected={tab === name} tabIndex={tab === name ? 0 : -1}
          onClick={() => { setTab(name); setNotice(''); }}
          onKeyDown={event => {
            const offset = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
            if (!offset) return;
            event.preventDefault();
            const next = tabs[(i + tabs.length + offset) % tabs.length];
            setTab(next);
            setNotice('');
            document.getElementById(`capsule-tab-${next}`)?.focus();
          }}>{name}</button>)}
      </div>
      <div className="capsule-context metadata">Demo data · {reportContext} · {pageLabel}</div>
      <div className="capsule-content" id="capsule-content" role="tabpanel" aria-labelledby={`capsule-tab-${tab}`}>
        {tab === 'Ask' && <>
          <div className="capsule-log" role="log" aria-label="Chat messages" ref={log}
            onScroll={event => {
              const element = event.currentTarget;
              scrollPositions.current[active] = element.scrollTop;
              setAtLatest(element.scrollHeight - element.scrollTop - element.clientHeight < 32);
            }}>
            {!conversation.turns.length && <div className="capsule-welcome">
              <h3>What would you like to explore?</h3>
              <p>Ask about sample emissions, compare reporting periods, or find help with a workspace task.</p>
              <div className="capsule-suggestions">
                {assistantPrompts(page).map(question => <Button key={question} variant="secondary" onClick={() => send(question)}>{question}</Button>)}
              </div>
            </div>}
            {conversation.turns.map((turn, index) => <div key={index} className="capsule-turn">
              <div className="capsule-message" data-role="user"><span className="visually-hidden">You: </span><p>{turn.question}</p></div>
              {turn.reply && <div className="capsule-answer">
                <span className="metadata">Tula Intelligence</span>
                {turn.reply.metric && <strong className="capsule-metric">{turn.reply.metric}</strong>}
                <p>{turn.reply.text}</p>
                {turn.reply.series && !!turn.reply.series.length && <AssistantChart reply={turn.reply} />}
                {turn.reply.source && <p className="metadata">Source · {turn.reply.source}</p>}
                {turn.reply.link && <a href={turn.reply.link.href} onClick={close}>{turn.reply.link.label}</a>}
                <div className="capsule-response-actions">
                  <Button variant="tertiary" onClick={() => copy([turn.reply?.metric, turn.reply?.text, turn.reply?.source, ...(turn.reply?.series?.map(row => `${row.label}: ${row.value} tCO₂e`) ?? [])].filter(Boolean).join('\n'))}>Copy response</Button>
                  <Button variant="tertiary" aria-pressed={feedback[`${active}-${index}`] === 'helpful'} onClick={() => setFeedback(items => ({ ...items, [`${active}-${index}`]: 'helpful' }))}>Helpful</Button>
                  <Button variant="tertiary" aria-pressed={feedback[`${active}-${index}`] === 'unhelpful'} onClick={() => setFeedback(items => ({ ...items, [`${active}-${index}`]: 'unhelpful' }))}>Not helpful</Button>
                </div>
              </div>}
              {(turn.stopped || turn.failed) && <p className="capsule-retry">
                {turn.stopped ? 'Response stopped.' : 'The sample response could not be prepared.'}
                {index === conversation.turns.length - 1 && <Button variant="tertiary" onClick={() => send(turn.question, true)}>Retry</Button>}
              </p>}
            </div>)}
            {waiting && <div className="capsule-loading" role="status"><span aria-hidden="true" />Preparing sample response…</div>}
          </div>
          {!atLatest && <Button className="capsule-jump" variant="secondary" onClick={() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; setAtLatest(true); }}>Jump to latest</Button>}
          <form className="capsule-composer" onSubmit={submit}>
            <button type="button" className="capsule-attach" aria-label="Attachments are unavailable in this preview" onClick={() => setNotice('Attachments are unavailable in this preview.')}><Plus size={16} aria-hidden="true" /></button>
            <label className="visually-hidden" htmlFor="capsule-question">Ask Tula Intelligence</label>
            <textarea ref={input} data-initial-focus id="capsule-question" rows={1} value={conversation.draft}
              maxLength={1200} placeholder="Ask about your workspace…"
              onChange={event => { const draft = event.target.value; updateConversation(active, item => ({ ...item, draft })); }}
              onKeyDown={event => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(conversation.draft); }
              }} />
            {waiting ? <Button variant="secondary" onClick={stop}>Stop</Button> : <Button className="capsule-send" type="submit" disabled={!conversation.draft.trim()} aria-label="Send message"><ArrowUp size={16} aria-hidden="true" /></Button>}
          </form>
        </>}
        {tab === 'Help' && <div className="capsule-content-scroll">
          <h3>How can we help?</h3>
          <label className="control">Search help articles<input data-initial-focus type="search" value={filter} onChange={event => setFilter(event.target.value)} /></label>
          {articles.filter(article => `${article.title} ${article.text}`.toLowerCase().includes(filter.trim().toLowerCase())).map(article => <details key={article.title}>
            <summary>{article.title}</summary><p>{article.text}</p><a href={ledgerLink(article.page, filters)} onClick={close}>Open workspace page</a>
          </details>)}
          {!articles.some(article => `${article.title} ${article.text}`.toLowerCase().includes(filter.trim().toLowerCase())) && <p>No matching help articles.</p>}
          <h3>Still need assistance?</h3>
          {!support && <Button variant="secondary" onClick={() => setSupport(true)}>Prepare support request</Button>}
          {support && <form className="capsule-support-form" onSubmit={event => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget);
            setSupportDraft(`Category: ${fields.get('category')}\nSubject: ${fields.get('subject')}\n\n${fields.get('description')}${fields.get('context') ? `\n\nWorkspace context: ${pageLabel} · ${reportContext}` : ''}`);
          }}>
            <label className="control">Issue category<select name="category"><option>Calculation or emission factor</option><option>Access or navigation</option><option>Reporting or evidence</option><option>Other</option></select></label>
            <label className="control">Subject<input name="subject" required maxLength={120} /></label>
            <label className="control">Description<textarea name="description" required maxLength={1500} rows={3} /></label>
            <label><input type="checkbox" name="context" /> Include current reporting context</label>
            <Button type="submit" variant="secondary">Preview request</Button>
          </form>}
          {supportDraft && <div className="capsule-support-preview"><p className="metadata">Draft preview · No support service connected</p><pre>{supportDraft}</pre><Button variant="secondary" onClick={() => copy(supportDraft)}>Copy draft</Button></div>}
        </div>}
        {tab === 'History' && <div className="capsule-content-scroll">
          <h3>Session history</h3>
          <p className="metadata">Conversations are available until you reload the workspace.</p>
          {!conversations.some(item => item.turns.length) && <p>No conversations yet.</p>}
          <ul className="capsule-history">{conversations.filter(item => item.turns.length).map(item => <li key={item.id}>
            <Button variant="secondary" aria-current={active === item.id ? 'true' : undefined} onClick={() => {
              if (active !== item.id) stop();
              setActive(item.id);
              setTab('Ask');
            }}>{item.turns[0].question}</Button>
          </li>)}</ul>
          <Button data-initial-focus onClick={startChat}>New conversation</Button>
        </div>}
      </div>
      <footer className="capsule-footer metadata"><span role="status">{notice}</span><span>Verify figures against the source inventory.</span></footer>
    </dialog>}
    <button ref={launcher} type="button" className="capsule-launcher" data-avatar={ready && !open} aria-expanded={open}
      aria-controls={open ? 'capsule-chat-panel' : undefined} aria-label={open ? 'Close Capsule Pal' : 'Open Capsule Pal chat'}
      onPointerMove={relayPointer} onPointerLeave={relayPointer}
      onPointerDown={relayPointer} onPointerUp={relayPointer} onPointerCancel={relayPointer}
      onClick={() => { if (open) close(); else { setAtLatest(false); setOpen(true); } }}>
      {open ? <X size={24} aria-hidden="true" /> : <MessageCircle size={24} aria-hidden="true" />}
    </button>
    <iframe ref={frame} className="capsule-avatar" data-visible={ready && !open} aria-hidden="true" tabIndex={-1}
      title="Capsule Pal avatar" sandbox="allow-scripts" srcDoc={avatarDocument} />
  </div>;
}

function AssistantChart({ reply }: { reply: AssistantReply }) {
  const series = reply.series ?? [];
  const max = Math.max(1, ...series.map(row => row.value));
  return <figure className="capsule-chart">
    <figcaption>{reply.seriesLabel}</figcaption>
    <ul>{series.map(row => <li key={row.label}>
      <span>{row.label}</span><strong>{formatAssistantNumber(row.value)}</strong>
      <span className="capsule-chart-bar" aria-hidden="true"><span style={{ width: `${row.value / max * 100}%` }} /></span>
    </li>)}</ul>
    <details><summary>View data table</summary>
      <table><caption className="visually-hidden">{reply.seriesLabel}</caption><thead><tr><th scope="col">Item</th><th scope="col" className="numeric">tCO₂e</th></tr></thead>
        <tbody>{series.map(row => <tr key={row.label}><th scope="row">{row.label}</th><td className="numeric">{formatAssistantNumber(row.value)}</td></tr>)}</tbody>
      </table>
    </details>
  </figure>;
}
