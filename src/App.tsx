import { useEffect, useMemo, useRef, useState } from 'react';
import { Moon, Settings, Sun } from 'lucide-react';
import logo from './assets/Untitled Design (2).png';
import { aggregateLedger, filterLedger, filtersFromParams, sumTonnes, type DemoRecord, type LedgerStatus } from './data/demoLedger';
import { type ApprovalScenario } from './data/approvalScenarios';
import { Button } from './components/workspace/Controls';
import { Overview, Trends } from './components/workspace/Inventory';
import { ReportingFilters } from './components/workspace/ReportingFilters';
import { WorkflowPages, type DemoAudit, type DemoQuery, type DemoRole } from './components/workspace/WorkflowPages';
import { reportingRows } from './components/workspace/ReportingState';
import { CapsuleChat } from './components/workspace/CapsuleChat';
import { dashboardPages, type Page, pageFromLocation, sections } from './components/workspace/navigation';
import { demoAuditEvent, loadDemoBackend, saveDemoBackend, type DemoCalculationRun, type DemoFilingSubmission, type DemoQaCheck } from './data/demoBackend';

function dashboardGreeting() {
  const hour = new Date().getHours();
  const timeOfDay = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
  return `Good ${timeOfDay}, Sandeep`;
}

export default function App() {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('tula-color-mode') === 'dark'; }
    catch { return false; }
  });
  const [page, setPage] = useState<Page>(pageFromLocation);
  const [greeting, setGreeting] = useState(dashboardGreeting);
  const [typedGreeting, setTypedGreeting] = useState('');
  const [isGreetingTyping, setIsGreetingTyping] = useState(false);
  const [filters, setFilters] = useState(() => filtersFromParams(new URLSearchParams(window.location.hash.split('?')[1])));
  const [backend] = useState(loadDemoBackend);
  const [ledger, setLedger] = useState(backend.ledger);
  // Alternate approval fixtures remain developer-only; customers see a stable demo workspace.
  const scenario: ApprovalScenario = 'standard';
  const [revisions, setRevisions] = useState<Record<number, number>>(backend.revisions);
  const [calculationRuns, setCalculationRuns] = useState<DemoCalculationRun[]>(backend.calculationRuns);
  const [factorRequested, setFactorRequested] = useState(backend.factorRequested);
  const [factorAvailable, setFactorAvailable] = useState(backend.factorAvailable);
  const [confirmedWarnings, setConfirmedWarnings] = useState<string[]>([]);
  const [role, setRole] = useState<DemoRole>('Reviewer');
  const [closed, setClosed] = useState<number[]>(backend.closed);
  const [audit, setAudit] = useState<DemoAudit[]>(backend.audit);
  const [filings, setFilings] = useState<DemoFilingSubmission[]>(backend.filings);
  const [qaChecks, setQaChecks] = useState<DemoQaCheck[]>(backend.qaChecks);
  const [queries, setQueries] = useState<DemoQuery[]>(backend.queries);
  const sequence = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const main = useRef<HTMLElement>(null);
  const section = sections.find(group => group.pages.some(([id]) => id === page));
  const isDashboard = page === 'overview';
  const title = dashboardPages.find(([id]) => id === page)?.[1] ??
    section?.pages.find(([id]) => id === page)?.[1] ?? 'Overview';
  const closedView = closed.includes(filters.year) &&
    (!filters.from || filters.from.startsWith(String(filters.year))) &&
    (!filters.to || filters.to.startsWith(String(filters.year)));
  const rows = useMemo(() => filterLedger(ledger, filters), [ledger, filters]);
  const data = useMemo(() => aggregateLedger(reportingRows(rows, filters.basis), filters), [rows, filters]);
  const latestCalculation = calculationRuns.filter(run => run.year === filters.year).at(-1);
  const currentRevision = revisions[filters.year] ?? 0;
  const stale = !!latestCalculation && latestCalculation.revision !== currentRevision;

  function append(batch: Omit<DemoRecord, 'id' | 'run'>[]) {
    if (role !== 'Reviewer' || !batch.length || batch.some(row =>
      closed.includes(Number(row.date.slice(0, 4))) || !Number.isSafeInteger(Math.round(row.location * 1000)) || row.location <= 0)) return false;
    const added = batch.map(row => {
      const number = ++sequence.current;
      return { ...row, id: `DEMO-NEW-${number}`, run: `DEMO-RUN-NEW-${number}` };
    });
    setLedger(current => [...current, ...added]);
    setRevisions(current => added.reduce((next, row) => {
      const year = Number(row.date.slice(0, 4));
      next[year] = (next[year] ?? 0) + 1;
      return next;
    }, { ...current }));
    setAudit(current => [...current, ...added.map((row, index) => demoAuditEvent(row.id, row.confirmation ? `${row.status} · Calorific value confirmed` : row.status, Number(row.date.slice(0, 4)), index))]);
    return true;
  }

  function updateRecord(id: string, update: (row: DemoRecord) => DemoRecord, action: string) {
    const row = ledger.find(item => item.id === id);
    const year = Number(row?.date.slice(0, 4));
    if (role !== 'Reviewer' || !row || closed.includes(year)) return;
    const updated = update(row);
    if (updated === row) return;
    setLedger(current => current.map(item => item.id === id ? updated : item));
    setRevisions(current => ({ ...current, [year]: (current[year] ?? 0) + 1 }));
    setAudit(current => [...current, demoAuditEvent(id, action, year, sequence.current++)]);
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
    const calculation = calculationRuns.filter(run => run.year === year).at(-1);
    const calculationFresh = !!calculation && calculation.revision === (revisions[year] ?? 0);
    if (role !== 'Reviewer' || closed.includes(year) || !periodRows.length ||
      !calculationFresh || periodRows.some(row => row.status !== 'Approved' || !row.evidence || unresolved.has(row.id))) return;
    setClosed(current => [...current, year]);
    setAudit(current => [...current, demoAuditEvent(`FY ${year}`, 'Closed', year, sequence.current++)]);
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
    document.documentElement.dataset.colorMode = dark ? 'dark' : 'light';
    try { localStorage.setItem('tula-color-mode', dark ? 'dark' : 'light'); }
    catch { /* The theme still applies when browser storage is unavailable. */ }
  }, [dark]);

  useEffect(() => {
    saveDemoBackend({ ledger, revisions, closed, audit, calculationRuns, factorAvailable, factorRequested, filings, qaChecks, queries });
  }, [ledger, revisions, closed, audit, calculationRuns, factorAvailable, factorRequested, filings, qaChecks, queries]);

  useEffect(() => {
    document.title = `${title} · Tula Carbon`;
  }, [title]);

  useEffect(() => {
    if (!isDashboard) return;
    setGreeting(dashboardGreeting());
    const timer = window.setInterval(() => setGreeting(dashboardGreeting()), 60_000);
    return () => window.clearInterval(timer);
  }, [isDashboard]);

  useEffect(() => {
    if (!isDashboard) {
      setTypedGreeting('');
      setIsGreetingTyping(false);
      return;
    }

    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      setTypedGreeting(greeting);
      setIsGreetingTyping(false);
      return;
    }

    let index = 0;
    setTypedGreeting('');
    setIsGreetingTyping(true);
    const timer = window.setInterval(() => {
      index += 1;
      setTypedGreeting(greeting.slice(0, index));
      if (index >= greeting.length) {
        window.clearInterval(timer);
        setIsGreetingTyping(false);
      }
    }, 34);
    return () => window.clearInterval(timer);
  }, [greeting, isDashboard]);

  return <>
    <a className="skip-link" href="#main" onClick={event => {
      event.preventDefault();
      main.current?.focus();
    }}>Skip to content</a>
    <header className="workspace-header">
      <div className="workspace-width header-inner">
        <a className="brand" href="#overview" aria-label="Tula Carbon home">
          <img src={logo} alt="" />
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
        <Button variant="secondary" className="theme-toggle" aria-label="Dark mode" aria-pressed={dark}
          onClick={() => setDark(value => !value)}>
          {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </Button>
      </div>
      {section && section.pages.length > 1 && <nav className="workspace-width secondary-nav" aria-label={`${section.label} pages`}>
        {section.pages.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={id === page ? 'page' : undefined}>{label}</a>)}
      </nav>}
    </header>

    <main id="main" ref={main} tabIndex={-1} className="workspace-width workspace-main" data-page={page}
      data-dashboard={isDashboard ? '' : undefined}>
      <div className="page-heading">
        <h1 tabIndex={-1} ref={heading} aria-label={isDashboard ? greeting : undefined}>
          {isDashboard ? <><span aria-hidden="true">{typedGreeting}</span>{isGreetingTyping && <span className="typing-caret" aria-hidden="true" />}</> : title}
        </h1>
        <p className="metadata">Demo data · Record changes last for this session</p>
      </div>
      {!isDashboard && page !== 'add-record' && <ReportingFilters filters={filters} onChange={setFilters} page={page} />}
      {isDashboard ? <Overview page={page} data={data} closed={closedView} stale={stale} scenario={scenario} rows={rows} allRows={ledger} filters={filters} onFilterChange={setFilters} /> :
        page === 'trends' ? <Trends scenario={scenario} data={data} closed={closedView} stale={stale} rows={rows} allRows={ledger} filters={filters} /> :
        <WorkflowPages key={`${page}-${scenario}`} scenario={scenario} stale={stale} previousCalculation={latestCalculation?.result}
          calculationRun={latestCalculation} runExists={!!latestCalculation}
          factorRequested={factorRequested} factorAvailable={factorAvailable} requestFactor={() => setFactorRequested(true)}
          restoreFactor={() => setFactorAvailable(true)} confirmedWarnings={confirmedWarnings}
          confirmWarnings={setConfirmedWarnings} runCalculation={() => {
            const reportable = reportingRows(rows, filters.basis);
            const run: DemoCalculationRun = {
              id: `CALC-${filters.year}-${Date.now()}`, year: filters.year, revision: currentRevision,
              createdAt: new Date().toISOString(), createdBy: 'Sandeep · Reviewer', recordCount: reportable.length,
              result: sumTonnes(reportable, filters.basis), factorLibrary: 'Tula demo factor library',
              factorVersion: factorAvailable ? 'v2 · verified' : 'v1 · pinned', gwpSet: 'AR6 GWP100',
            };
            setCalculationRuns(current => [...current, run]);
            setAudit(current => [...current, demoAuditEvent(run.id, 'Calculation run completed', filters.year, sequence.current++)]);
          }} page={page} rows={rows} allRows={ledger} filters={filters} role={role} setRole={setRole} append={append}
          changeStatus={changeStatus} evidence={id => updateRecord(id, row => row.evidence ? row : { ...row, evidence: true }, 'Demo evidence linked')}
          closed={closed} closePeriod={closePeriod} audit={audit} queries={queries} addQuery={addQuery} answerQuery={answerQuery}
          filings={filings} submitFiling={() => {
            if (!latestCalculation || stale || !closed.includes(filters.year)) return;
            setFilings(current => [...current, {
              id: `SUB-${filters.year}-${Date.now()}`, year: filters.year, createdAt: new Date().toISOString(), state: 'Submitted',
              inventoryTotal: latestCalculation.result, runId: latestCalculation.id,
            }]);
            setAudit(current => [...current, demoAuditEvent(`FY ${filters.year}`, 'Demo filing submitted', filters.year, sequence.current++)]);
          }} qaChecks={qaChecks} toggleQaCheck={id => setQaChecks(current => current.map(check => check.id === id ? { ...check, completed: !check.completed } : check))} />}
    </main>
    <CapsuleChat data={data} page={page} filters={filters} rows={rows} allRows={ledger} />
  </>;
}
