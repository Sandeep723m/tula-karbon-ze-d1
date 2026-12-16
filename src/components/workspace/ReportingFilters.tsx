import { useEffect, useId, useRef, useState } from 'react';
import { ListFilter, X } from 'lucide-react';
import { REPORTING_YEARS } from '../../data/emissionsData';
import { defaultLedgerFilters, filtersFromParams, isDemoDate, ledgerLink, ledgerScopes, ledgerSites, ledgerSources, ledgerStatuses, scopeName, type LedgerFilters } from '../../data/demoLedger';
import { Button, SelectField } from './Controls';
import type { Page } from './navigation';

type Option = { value: string; label: string };
const options = (values: readonly string[]): Option[] => values.map(value => ({ value, label: value }));
const storageKey = 'tula-demo-saved-views-v1';
type SavedView = { name: string; params: string };
function readViews(): SavedView[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
    return Array.isArray(value) ? value.filter(item => item && typeof item.name === 'string' && typeof item.params === 'string') : [];
  } catch { return []; }
}

type ReportingFiltersProps = {
  filters: LedgerFilters; onChange: (value: LedgerFilters) => void; page: Page;
};

export function ReportingFilterDialog(props: ReportingFiltersProps) {
  const { filters } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const activeCount = Object.entries(defaultLedgerFilters).filter(([key, value]) => {
    if (key === 'from' || key === 'year' && filters.from) return false;
    if (key === 'baselineYear' && filters.comparison !== 'baseline') return false;
    return filters[key as keyof LedgerFilters] !== value;
  }).length;
  const label = activeCount ? `Filters (${activeCount} active)` : 'Filters';

  return <>
    <Button variant="secondary" className="reporting-filter-trigger" aria-label={label} title={label}
      aria-haspopup="dialog" aria-expanded={open} aria-controls={id} onClick={() => {
        dialog.current?.showModal();
        setOpen(true);
      }}>
      <ListFilter size={20} aria-hidden="true" />
      {activeCount > 0 && <span className="reporting-filter-count" aria-hidden="true">{activeCount}</span>}
    </Button>
    <dialog id={id} ref={dialog} className="reporting-filter-dialog" aria-labelledby={`${id}-title`} onClose={() => setOpen(false)}>
      <header className="reporting-dialog-header">
        <h2 id={`${id}-title`}>Reporting filters</h2>
        <Button variant="secondary" className="reporting-filter-trigger" aria-label="Close filters" onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </Button>
      </header>
      <ReportingFilters {...props} />
      <footer className="reporting-dialog-footer">
        <Button onClick={() => dialog.current?.close()}>Done</Button>
      </footer>
    </dialog>
  </>;
}

export function ReportingFilters({ filters, onChange, page }: ReportingFiltersProps) {
  const [from, setFrom] = useState(filters.from);
  const [to, setTo] = useState(filters.to);
  const [notice, setNotice] = useState('');
  const [name, setName] = useState('');
  const [views, setViews] = useState(readViews);
  useEffect(() => { setFrom(filters.from); setTo(filters.to); }, [filters.from, filters.to]);

  function update<K extends keyof LedgerFilters>(key: K, value: LedgerFilters[K]) {
    setNotice('');
    onChange({ ...filters, [key]: value });
  }

  const moreFields = [
    { key: 'organisation', label: 'Organisation', values: options([...new Set(ledgerSites.map(site => site.organisation))]) },
    { key: 'site', label: 'Facility', values: ledgerSites.map(site => ({ value: site.id, label: site.name })) },
    { key: 'source', label: 'Emission source', values: ledgerSources.map(source => ({ value: source.id, label: source.name })) },
    { key: 'category', label: 'Scope 3 category', values: [
      { value: 'Category 1', label: 'Category 1 · Purchased goods and services' },
      { value: 'Category 4', label: 'Category 4 · Upstream transport' },
    ] },
    { key: 'status', label: 'Record status', values: options(ledgerStatuses) },
    { key: 'evidence', label: 'Evidence', values: [{ value: 'present', label: 'Available' }, { value: 'missing', label: 'Missing' }] },
    { key: 'method', label: 'Calculation method', values: options(['Activity-based', 'Spend-based']) },
  ] as const;
  const active = moreFields.flatMap(field => {
    const value = field.values.find(option => option.value === filters[field.key]);
    return value ? [value.label] : [];
  });

  return <section className="reporting-filters" aria-label="Reporting filters">
    <div className="reporting-filter-row">
      <SelectField label="Reporting year" aria-label="Reporting year" value={filters.year} onChange={event => {
        setNotice('');
        onChange({ ...filters, year: Number(event.target.value), from: '', to: '' });
      }}>{[...REPORTING_YEARS].reverse().map(year => <option key={year}>{year}</option>)}</SelectField>
      <SelectField label="Scope" aria-label="Scope" value={filters.scope} onChange={event => update('scope', event.target.value)}>
        <option value="">All scopes</option>{ledgerScopes.map(scope => <option key={scope} value={scope}>{scopeName(scope)}</option>)}
      </SelectField>
      <SelectField label="Scope 2 basis" aria-label="Scope 2 basis" value={filters.basis} onChange={event => update('basis', event.target.value as LedgerFilters['basis'])}>
        <option value="location">Location-based</option><option value="market">Market-based</option>
      </SelectField>
      <SelectField label="Comparison" aria-label="Comparison" value={filters.comparison} onChange={event => update('comparison', event.target.value as LedgerFilters['comparison'])}>
        <option value="prior">Prior equivalent period</option><option value="baseline">Baseline year</option><option value="target">Configured target</option>
      </SelectField>
      {filters.comparison === 'baseline' && <SelectField label="Baseline year" aria-label="Baseline year" value={filters.baselineYear}
        onChange={event => update('baselineYear', Number(event.target.value))}>
        {REPORTING_YEARS.map(year => <option key={year}>{year}</option>)}
      </SelectField>}
      <Button variant="tertiary" onClick={() => { onChange(defaultLedgerFilters); setFrom(''); setTo(''); setNotice('Filters cleared.'); }}>Clear all</Button>
    </div>
    <div className="reporting-filter-tools">
      <details>
        <summary>More filters{active.length > 0 ? ` (${active.length})` : ''}</summary>
        <div className="reporting-filter-row">
          {moreFields.map(field => <SelectField key={field.key} label={field.label} aria-label={field.label} value={filters[field.key]}
            onChange={event => update(field.key, event.target.value)}>
            <option value="">All</option>{field.values.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
          </SelectField>)}
        </div>
      </details>
      <details>
        <summary>Custom date range</summary>
        <form className="reporting-filter-row" onSubmit={event => {
          event.preventDefault();
          if (!isDemoDate(from) || !isDemoDate(to) || from > to) {
            setNotice('Enter a valid start and end date between 2023 and 2026.');
            return;
          }
          onChange({ ...filters, year: Number(to.slice(0, 4)), from, to });
          setNotice('Date range applied.');
        }}>
          <label className="control">From<input type="date" min="2023-01-01" max="2026-12-31" value={from} onChange={event => setFrom(event.target.value)} required /></label>
          <label className="control">To<input type="date" min="2023-01-01" max="2026-12-31" value={to} onChange={event => setTo(event.target.value)} required /></label>
          <Button type="submit" variant="secondary">Apply dates</Button>
        </form>
      </details>
      <details>
        <summary>Saved views</summary>
        <form className="reporting-filter-row" onSubmit={event => {
          event.preventDefault();
          if (!name.trim()) return;
          const next = [{ name: name.trim(), params: ledgerLink(page, filters).split('?')[1] }, ...views.filter(view => view.name !== name.trim())].slice(0, 12);
          try {
            localStorage.setItem(storageKey, JSON.stringify(next));
            setViews(next);
            setName('');
            setNotice('View saved on this browser.');
          } catch { setNotice('Browser storage is unavailable. Use Copy view link instead.'); }
        }}>
          <label className="control">View name<input value={name} maxLength={48} onChange={event => setName(event.target.value)} required /></label>
          <Button type="submit" variant="secondary">Save view</Button>
        </form>
        {!!views.length && <ul className="reporting-saved-views">{views.map(view => <li key={view.name}><button type="button" onClick={() => {
          onChange(filtersFromParams(new URLSearchParams(view.params)));
          setNotice(`Loaded ${view.name}.`);
        }}>{view.name}</button></li>)}</ul>}
      </details>
      <Button variant="tertiary" onClick={async () => {
        const url = new URL(ledgerLink(page, filters), window.location.href).href;
        try { await navigator.clipboard.writeText(url); setNotice('View link copied.'); }
        catch { setNotice(url); }
      }}>Copy view link</Button>
    </div>
    <p className="reporting-context metadata">
      {filters.from && filters.to ? `${filters.from} to ${filters.to}${filters.from === `${filters.year}-01-01` && filters.to === `${filters.year}-12-31` ? '' : ' · Partial period'}` : `FY ${filters.year}`}
      {filters.scope && ` · ${scopeName(filters.scope as typeof ledgerScopes[number])}`}
      {active.length > 0 && ` · ${active.join(' · ')}`}
    </p>
    <p className="reporting-notice metadata" role="status">{notice}</p>
  </section>;
}
