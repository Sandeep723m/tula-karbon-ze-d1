import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { Settings } from 'lucide-react';
import logo from './assets/Tula Carbon Dot Grid Logo-Wl8QBOyo.png';
import { aggregateLedger, filterLedger, filtersFromParams, seedDemoLedger, type DemoRecord, type LedgerStatus } from './data/demoLedger';
import { Overview, Trends } from './components/workspace/Inventory';
import { ReportingFilters } from './components/workspace/ReportingFilters';
import { WorkflowPages, type DemoAudit, type DemoQuery, type DemoRole } from './components/workspace/WorkflowPages';
import { CapsuleChat } from './components/workspace/CapsuleChat';
import { DashboardGallery } from './components/workspace/DashboardCarousel';
import { dashboardPages, type Page, pageFromLocation, sections } from './components/workspace/navigation';

const assistantEnabled = import.meta.env.VITE_TULA_ASSISTANT_PREVIEW !== 'false';

function dashboardGreeting() {
  const hour = new Date().getHours();
  const timeOfDay = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
  return `Good ${timeOfDay}, Sandeep`;
}

function TypingGreeting({ greeting }: { greeting: string }) {
  const reduceMotion = useReducedMotion();
  const initialLength = useRef(greeting.length);
  const [visibleCharacters, setVisibleCharacters] = useState<number | null>(0);

  useEffect(() => {
    if (reduceMotion) {
      setVisibleCharacters(null);
      return;
    }

    let count = 0;
    const timer = window.setInterval(() => {
      count += 1;
      if (count >= initialLength.current) {
        setVisibleCharacters(null);
        window.clearInterval(timer);
        return;
      }
      setVisibleCharacters(count);
    }, 45);
    return () => window.clearInterval(timer);
  }, [reduceMotion]);

  const typing = !reduceMotion && visibleCharacters !== null;
  return <span className="dashboard-greeting" data-greeting={greeting} data-typing={typing} aria-hidden="true">
    <span>{typing ? greeting.slice(0, visibleCharacters) : greeting}</span>
  </span>;
}

export default function App() {
  const [page, setPage] = useState<Page>(pageFromLocation);
  const [greeting, setGreeting] = useState(dashboardGreeting);
  const [filters, setFilters] = useState(() => filtersFromParams(new URLSearchParams(window.location.hash.split('?')[1])));
  const [ledger, setLedger] = useState(seedDemoLedger);
  const [role, setRole] = useState<DemoRole>('Reviewer');
  const [closed, setClosed] = useState<number[]>([]);
  const [audit, setAudit] = useState<DemoAudit[]>([]);
  const [queries, setQueries] = useState<DemoQuery[]>([]);
  const sequence = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const main = useRef<HTMLElement>(null);
  const section = sections.find(group => group.pages.some(([id]) => id === page));
  const isDashboard = page === 'overview' || page === 'home-2';
  const isCarousel = page === 'home-3';
  const title = dashboardPages.find(([id]) => id === page)?.[1] ??
    section?.pages.find(([id]) => id === page)?.[1] ?? 'Tula Intelligence';
  const rows = useMemo(() => filterLedger(ledger, filters), [ledger, filters]);
  const data = useMemo(() => aggregateLedger(rows, filters), [rows, filters]);

  function append(batch: Omit<DemoRecord, 'id' | 'run'>[]) {
    if (role !== 'Reviewer' || !batch.length || batch.some(row =>
      closed.includes(Number(row.date.slice(0, 4))) || !Number.isSafeInteger(Math.round(row.location * 1000)) || row.location <= 0)) return false;
    const added = batch.map(row => {
      const number = ++sequence.current;
      return { ...row, id: `DEMO-NEW-${number}`, run: `DEMO-RUN-NEW-${number}` };
    });
    setLedger(current => [...current, ...added]);
    setAudit(current => [...current, ...added.map(row => ({ record: row.id, action: row.status, year: Number(row.date.slice(0, 4)) }))]);
    return true;
  }

  function updateRecord(id: string, update: (row: DemoRecord) => DemoRecord, action: string) {
    const row = ledger.find(item => item.id === id);
    const year = Number(row?.date.slice(0, 4));
    if (role !== 'Reviewer' || !row || closed.includes(year)) return;
    const updated = update(row);
    if (updated === row) return;
    setLedger(current => current.map(item => item.id === id ? updated : item));
    setAudit(current => [...current, { record: id, year, action }]);
  }

  function changeStatus(id: string, status: LedgerStatus) {
    updateRecord(id, row => {
      const canSubmit = ['Draft', 'Estimated', 'Returned'].includes(row.status) && status === 'Awaiting review' && row.evidence;
      const canReview = row.status === 'Awaiting review' && (status === 'Returned' || status === 'Approved' && row.evidence);
      return canSubmit || canReview ? { ...row, status } : row;
    }, status);
  }

  function closePeriod(year: number) {
    const periodRows = ledger.filter(row => row.date.startsWith(String(year)));
    const unresolved = new Set(queries.filter(query => !query.response).map(query => query.record));
    if (role !== 'Reviewer' || closed.includes(year) || !periodRows.length ||
      periodRows.some(row => row.status !== 'Approved' || !row.evidence || unresolved.has(row.id))) return;
    setClosed(current => [...current, year]);
    setAudit(current => [...current, { record: `FY ${year}`, action: 'Closed', year }]);
  }

  function addQuery(id: string, question: string) {
    const row = rows.find(record => record.id === id);
    if (role !== 'Verifier' || !row || closed.includes(Number(row.date.slice(0, 4)))) return;
    setQueries(current => [...current, { id: (current.at(-1)?.id ?? 0) + 1, record: id, question }]);
  }

  function answerQuery(id: number, response: string) {
    if (role !== 'Reviewer') return;
    setQueries(current => current.map(query => {
      const row = rows.find(record => record.id === query.record);
      return query.id === id && row && !closed.includes(Number(row.date.slice(0, 4))) && !query.response ?
        { ...query, response } : query;
    }));
  }

  useEffect(() => {
    function navigate() {
      setPage(pageFromLocation());
      const query = window.location.hash.split('?')[1];
      if (query !== undefined) setFilters(filtersFromParams(new URLSearchParams(query)));
      window.requestAnimationFrame(() => {
        heading.current?.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      });
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);

  useEffect(() => {
    document.title = `${title} · Tula Carbon`;
  }, [title]);

  useEffect(() => {
    if (!isDashboard) return;
    setGreeting(dashboardGreeting());
    const timer = window.setInterval(() => setGreeting(dashboardGreeting()), 60_000);
    return () => window.clearInterval(timer);
  }, [isDashboard]);

  return <>
    <a className="skip-link" href="#main" onClick={event => {
      event.preventDefault();
      main.current?.focus();
    }}>Skip to content</a>
    <header className="workspace-header">
      <div className="workspace-width header-inner">
        <a className="brand" href="#overview" aria-label="Tula Carbon home">
          <img src={logo} alt="" width="2167" height="726" />
        </a>
        <nav className="primary-nav" aria-label="Main navigation">
          {dashboardPages.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}>{label}</a>)}
          {sections.map(group => {
            const isSettings = group.label === 'Settings';
            return <a key={group.label} href={`#${group.pages[0][0]}`}
              className={isSettings ? 'settings-link' : undefined}
              aria-label={isSettings ? 'Settings' : undefined}
              title={isSettings ? 'Settings' : undefined}
              aria-current={group === section ? (group.pages.length === 1 ? 'page' : 'true') : undefined}>
              {isSettings ? <Settings size={20} aria-hidden="true" /> : group.label}
            </a>;
          })}
        </nav>
      </div>
      {section && section.pages.length > 1 && <nav className="workspace-width secondary-nav" aria-label={`${section.label} pages`}>
        {section.pages.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={id === page ? 'page' : undefined}>{label}</a>)}
      </nav>}
    </header>

    <main id="main" ref={main} tabIndex={-1} className="workspace-width workspace-main" data-page={page}
      data-dashboard={isDashboard ? '' : undefined}
      data-analytics-palette={import.meta.env.VITE_TULA_ANALYTICS_PALETTE ?? 'approved'}>
      {!isCarousel && <div className="page-heading">
        <h1 tabIndex={-1} ref={heading} aria-label={isDashboard ? greeting : undefined}>
          {isDashboard ? <TypingGreeting greeting={greeting} /> : title}
        </h1>
        <p className="metadata">Demo data · Record changes last for this session</p>
      </div>}
      {!isDashboard && !isCarousel && <ReportingFilters filters={filters} onChange={setFilters} page={page} />}
      {isCarousel ? <DashboardGallery /> : isDashboard ? <Overview page={page} data={data} rows={rows} allRows={ledger} filters={filters} onFilterChange={setFilters} /> :
        page === 'trends' ? <Trends data={data} rows={rows} allRows={ledger} filters={filters} /> :
        <WorkflowPages page={page} rows={rows} allRows={ledger} filters={filters} role={role} setRole={setRole} append={append}
          changeStatus={changeStatus} evidence={id => updateRecord(id, row => row.evidence ? row : { ...row, evidence: true }, 'Demo evidence linked')}
          closed={closed} closePeriod={closePeriod} audit={audit} queries={queries} addQuery={addQuery} answerQuery={answerQuery} />}
    </main>
    {assistantEnabled && <CapsuleChat data={data} page={page} filters={filters} rows={rows} allRows={ledger} />}
  </>;
}
