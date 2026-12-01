import { useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import logo from './assets/Tula Carbon Dot Grid Logo-Wl8QBOyo.png';
import { DEFAULT_REPORTING_YEAR, EMISSIONS_DATA } from './data/emissionsData';
import { Overview } from './components/workspace/Inventory';
import { CapsuleChat } from './components/workspace/CapsuleChat';
import { type Page, pageFromLocation, sections } from './components/workspace/navigation';

const assistantEnabled = import.meta.env.VITE_TULA_ASSISTANT_PREVIEW === 'true' ||
  (import.meta.env.DEV && import.meta.env.VITE_TULA_ASSISTANT_PREVIEW !== 'false');

export default function App() {
  const [page, setPage] = useState<Page>(pageFromLocation);
  const [year, setYear] = useState(DEFAULT_REPORTING_YEAR);
  const heading = useRef<HTMLHeadingElement>(null);
  const main = useRef<HTMLElement>(null);
  const section = sections.find(group => group.pages.some(([id]) => id === page));
  const title = section?.pages.find(([id]) => id === page)?.[1] ?? 'Tula Intelligence';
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

    <main id="main" ref={main} tabIndex={-1} className="workspace-width workspace-main"
      data-analytics-palette={import.meta.env.VITE_TULA_ANALYTICS_PALETTE ?? 'approved'}>
      {page === 'overview' ? <>
        <div className="page-heading"><h1 tabIndex={-1} ref={heading}>{title}</h1></div>
        <Overview data={data} setYear={setYear} />
      </> : <h1 className="visually-hidden" tabIndex={-1} ref={heading}>{title}</h1>}
    </main>
    {assistantEnabled && <CapsuleChat data={data} page={page} />}
  </>;
}
