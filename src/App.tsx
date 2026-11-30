import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import logo from './assets/Tula Carbon Dot Grid Logo-Wl8QBOyo.png';
import { EMISSIONS_DATA } from './data/emissionsData';
import { EmitterTable, Organisation, Overview, Trends, YearPicker, years } from './components/workspace/Inventory';
import { Button, PageLoading } from './components/workspace/Controls';
import { CapsuleChat } from './components/workspace/CapsuleChat';
import { type Page, pageFromLocation, sections } from './components/workspace/navigation';

const assistantEnabled = import.meta.env.VITE_TULA_ASSISTANT_PREVIEW === 'true' ||
  (import.meta.env.DEV && import.meta.env.VITE_TULA_ASSISTANT_PREVIEW !== 'false');

const ActivityRecords = lazy(() => import('./components/workspace/Records').then(module => ({ default: module.ActivityRecords })));
const AddRecord = lazy(() => import('./components/workspace/Records').then(module => ({ default: module.AddRecord })));

const unavailable: Partial<Record<Page, string>> = {
  documents: 'The document inventory service is unavailable.',
  quality: 'Data quality checks require activity records and validation results.',
  reconciliation: 'Reconciliation requires activity records and linked evidence.',
  calculations: 'Calculation runs require a connection to the validated calculation engine.',
  factors: 'Published and organisation-specific factors require the factor registry.',
  review: 'The review queue requires activity records and approval permissions.',
  queries: 'Verifier queries require the verification workflow and verifier permissions.',
  evidence: 'The evidence pack requires linked records, documents and audit history.',
  close: 'Period close requires inventory, approval and reconciliation results.',
  filings: 'Regulatory filings require an approved inventory and the reporting service.',
  people: 'People and roles require the organisation’s permissions service.',
};

function downloadSample(year: number) {
  const data = EMISSIONS_DATA[year];
  const rows = [
    ['Sample inventory year', 'Scope 1 (tCO2e)', 'Scope 2 location-based (tCO2e)', 'Scope 3 (tCO2e)', 'Gross emissions (tCO2e)'],
    [year, data.scopes.scope1.value, data.scopes.scope2.value, data.scopes.scope3.value, data.totalEmissions],
  ];
  const url = URL.createObjectURL(new Blob([rows.map(row => row.join(',')).join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `tula-carbon-sample-inventory-${year}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [page, setPage] = useState<Page>(pageFromLocation);
  const [year, setYear] = useState(2023);
  const heading = useRef<HTMLHeadingElement>(null);
  const main = useRef<HTMLElement>(null);
  const section = sections.find(group => group.pages.some(([id]) => id === page));
  const title = page === 'add-record' ? 'Add activity record' :
    section?.pages.find(([id]) => id === page)?.[1] ?? 'Tula Intelligence';
  const data = EMISSIONS_DATA[year];

  useEffect(() => {
    function navigate() {
      setPage(pageFromLocation());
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
          <a href="#overview" aria-current={page === 'overview' ? 'page' : undefined}>Tula Intelligence</a>
          {sections.map(group => <a key={group.label} href={`#${group.pages[0][0]}`}
            className={group.label === 'Settings' ? 'settings-link' : undefined}
            aria-current={group === section ? (group.pages.length === 1 ? 'page' : 'true') : undefined}>
            {group.label}
          </a>)}
        </nav>
      </div>
      {section && section.pages.length > 1 && <nav className="workspace-width secondary-nav" aria-label={`${section.label} pages`}>
        {section.pages.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={id === page ? 'page' : undefined}>{label}</a>)}
      </nav>}
    </header>

    <main id="main" ref={main} tabIndex={-1} className="workspace-width workspace-main"
      data-analytics-palette={import.meta.env.VITE_TULA_ANALYTICS_PALETTE ?? 'approved'}>
      <div className="page-heading">
        <h1 tabIndex={-1} ref={heading}>{title}</h1>
      </div>

      {page === 'overview' && <Overview data={data} setYear={setYear} />}
      {page === 'trends' && <Trends data={data} setYear={setYear} />}
      <Suspense fallback={<PageLoading />}>
        {page === 'records' && <ActivityRecords />}
        {page === 'add-record' && <AddRecord />}
      </Suspense>
      {page === 'organisation' && <Organisation />}
      {(page === 'sites' || page === 'sources') && <section className="workspace-section">
        <h2>Sample {page === 'sites' ? 'facilities' : 'sources'}</h2>
        <p className="headline-value">{(page === 'sites' ? data.topFacilities : data.topSources).length} <span>listed</span></p>
        <YearPicker year={year} onChange={setYear} />
        <EmitterTable data={data} kind={page} />
      </section>}
      {page === 'periods' && <section className="workspace-section">
        <h2>Sample inventory periods</h2>
        <p className="headline-value">{years.length} <span>years</span></p>
        <ul>{years.map(period => <li key={period}>{period}</li>)}</ul>
      </section>}
      {unavailable[page] && <section className="workspace-section">
        <h2>{title} unavailable</h2>
        <p>{unavailable[page]}</p>
        {page === 'filings' && <>
          <YearPicker year={year} onChange={setYear} />
          <Button onClick={() => downloadSample(year)}>Download sample inventory CSV</Button>
        </>}
      </section>}
    </main>
    {assistantEnabled && <CapsuleChat data={data} page={page} />}
  </>;
}
