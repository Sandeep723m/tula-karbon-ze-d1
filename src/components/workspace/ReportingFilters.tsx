import { useEffect, useId, useRef, useState } from 'react';
import { ListFilter, X } from 'lucide-react';
import { REPORTING_YEARS } from '../../data/emissionsData';
import { defaultLedgerFilters, isDemoDate, ledgerScopes, ledgerSites, ledgerSources, ledgerStatuses, scopeName, type LedgerFilters } from '../../data/demoLedger';
import { Button, SelectField } from './Controls';
import type { Page } from './navigation';
import type { DemoRole } from './profiles';

type FilterKey = keyof LedgerFilters;
const filterGroups: { title: string; keys: FilterKey[]; dateRange?: boolean }[] = [
  { title: 'Reporting period', keys: ['year'], dateRange: true },
  { title: 'Activity', keys: ['site', 'scope', 'source', 'category'] },
  { title: 'Review and evidence', keys: ['status', 'evidence', 'method'] },
  { title: 'Reporting basis and comparison', keys: ['basis', 'comparison', 'baselineYear'] },
];
type ReportingFiltersProps = {
  filters: LedgerFilters;
  onChange: (value: LedgerFilters) => void;
  page: Page;
  role?: DemoRole;
  onApplied?: () => void;
};

const rolePageFields: Partial<Record<DemoRole, Partial<Record<Page, FilterKey[]>>>> = {
  'Tenant Admin': {
    overview: ['year', 'site', 'scope', 'basis', 'comparison', 'baselineYear'],
    records: ['year', 'site', 'scope', 'source', 'category', 'status', 'evidence', 'from', 'to'],
    trends: ['year', 'site', 'scope', 'basis', 'comparison', 'baselineYear'],
    review: ['year', 'site', 'scope', 'source', 'status', 'evidence', 'from', 'to'],
    evidence: ['year', 'site', 'source', 'evidence', 'from', 'to'],
    quality: ['year', 'site', 'scope', 'status', 'evidence', 'method'],
    reconciliation: ['year', 'site', 'scope', 'source', 'status'],
  },
  'Data Entry Admin (Hyderabad)': {
    records: ['year', 'scope', 'source', 'category', 'status', 'evidence', 'from', 'to'],
    trends: ['year', 'scope', 'basis', 'comparison', 'baselineYear'],
  },
  Verifier: {
    records: ['year', 'site', 'scope', 'source', 'category', 'status', 'evidence', 'from', 'to'],
    evidence: ['year', 'site', 'source', 'evidence'],
    queries: ['year', 'site', 'status'],
  },
};

export function reportingFilterFields(role: DemoRole, page: Page): FilterKey[] {
  return rolePageFields[role]?.[page] ?? [];
}

export function hasReportingFilters(role: DemoRole, page: Page) {
  return reportingFilterFields(role, page).length > 0;
}

export function countReportingFilters(filters: LedgerFilters, role: DemoRole, page: Page) {
  return reportingFilterFields(role, page).filter(key => {
    if (key === 'to') return false;
    if (key === 'from') return Boolean(filters.from || filters.to);
    if (key === 'baselineYear' && filters.comparison !== 'baseline') return false;
    return filters[key] !== defaultLedgerFilters[key];
  }).length;
}

function resetFields(filters: LedgerFilters, fields: FilterKey[]): LedgerFilters {
  const next = { ...filters };
  fields.forEach(key => { next[key] = defaultLedgerFilters[key] as never; });
  if (fields.includes('from') || fields.includes('to')) {
    next.from = '';
    next.to = '';
  }
  return next;
}

export function ReportingFilterDialog(props: ReportingFiltersProps) {
  const { filters, role = 'Tenant Admin' } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const activeCount = countReportingFilters(filters, role, props.page);
  const label = activeCount ? `Filters, ${activeCount} active` : 'Filters';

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
        <h2 id={`${id}-title`}>Filters</h2>
        <Button variant="secondary" className="reporting-filter-trigger" aria-label="Close filters" onClick={() => dialog.current?.close()}>
          <X size={20} aria-hidden="true" />
        </Button>
      </header>
      <ReportingFilters {...props} onApplied={() => dialog.current?.close()} />
    </dialog>
  </>;
}

export function ReportingFilters({ filters, onChange, page, role = 'Tenant Admin', onApplied }: ReportingFiltersProps) {
  const fields = reportingFilterFields(role, page);
  const [draft, setDraft] = useState(filters);
  const [from, setFrom] = useState(filters.from);
  const [to, setTo] = useState(filters.to);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setDraft(filters);
    setFrom(filters.from);
    setTo(filters.to);
  }, [filters]);

  function update<K extends FilterKey>(key: K, value: LedgerFilters[K]) {
    setNotice('');
    setDraft(current => ({ ...current, [key]: value }));
  }

  const availableSites = ledgerSites;
  const wants = (key: FilterKey) => fields.includes(key);
  const visibleKeys = fields.filter(key => key !== 'baselineYear' || draft.comparison === 'baseline');
  const draftCount = countReportingFilters(draft, role, page);

  function renderField(key: FilterKey) {
    switch (key) {
      case 'year': return <SelectField key={key} label="Reporting year" aria-label="Reporting year" value={draft.year} onChange={event => update('year', Number(event.target.value))}>
        {[...REPORTING_YEARS].reverse().map(year => <option key={year} value={year}>FY {year}</option>)}
      </SelectField>;
      case 'site': return <SelectField key={key} label={role === 'Verifier' ? 'Assigned site' : 'Site / facility'} aria-label="Site / facility" value={draft.site} onChange={event => update('site', event.target.value)}>
        <option value="">All {role === 'Verifier' ? 'assigned ' : ''}sites</option>{availableSites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}
      </SelectField>;
      case 'scope': return <SelectField key={key} label="Scope" aria-label="Scope" value={draft.scope} onChange={event => update('scope', event.target.value)}>
        <option value="">All scopes</option>{ledgerScopes.map(scope => <option key={scope} value={scope}>{scopeName(scope)}</option>)}
      </SelectField>;
      case 'source': return <SelectField key={key} label="Emission source" aria-label="Emission source" value={draft.source} onChange={event => update('source', event.target.value)}>
        <option value="">All sources</option>{ledgerSources.map(source => <option key={source.id} value={source.id}>{source.name}</option>)}
      </SelectField>;
      case 'category': return <SelectField key={key} label="Category" aria-label="Category" value={draft.category} onChange={event => update('category', event.target.value)}>
        <option value="">All categories</option><option value="Category 1">Category 1 · Purchased goods and services</option><option value="Category 4">Category 4 · Upstream transport</option><option value="Category 5">Category 5 · Waste</option><option value="Category 6">Category 6 · Business travel</option>
      </SelectField>;
      case 'status': return <SelectField key={key} label={role === 'Reviewer' ? 'Review status' : 'Record status'} aria-label="Record status" value={draft.status} onChange={event => update('status', event.target.value)}>
        <option value="">All statuses</option>{ledgerStatuses.map(status => <option key={status}>{status}</option>)}
      </SelectField>;
      case 'evidence': return <SelectField key={key} label="Evidence" aria-label="Evidence" value={draft.evidence} onChange={event => update('evidence', event.target.value)}>
        <option value="">All evidence</option><option value="present">Evidence attached</option><option value="missing">Missing evidence</option>
      </SelectField>;
      case 'method': return <SelectField key={key} label="Calculation method" aria-label="Calculation method" value={draft.method} onChange={event => update('method', event.target.value)}>
        <option value="">All methods</option><option>Activity-based</option><option>Spend-based</option>
      </SelectField>;
      case 'basis': return <SelectField key={key} label="Scope 2 basis" aria-label="Scope 2 basis" value={draft.basis} onChange={event => update('basis', event.target.value as LedgerFilters['basis'])}>
        <option value="location">Location-based</option><option value="market">Market-based</option>
      </SelectField>;
      case 'comparison': return <SelectField key={key} label="Compare with" aria-label="Compare with" value={draft.comparison} onChange={event => update('comparison', event.target.value as LedgerFilters['comparison'])}>
        <option value="prior">Prior equivalent period</option><option value="baseline">Baseline year</option><option value="target">Configured target</option>
      </SelectField>;
      case 'baselineYear': return <SelectField key={key} label="Baseline year" aria-label="Baseline year" value={draft.baselineYear} onChange={event => update('baselineYear', Number(event.target.value))}>
        {REPORTING_YEARS.map(year => <option key={year} value={year}>FY {year}</option>)}
      </SelectField>;
      default: return null;
    }
  }

  function apply() {
    if ((wants('from') || wants('to')) && (from || to)) {
      if (!isDemoDate(from) || !isDemoDate(to) || from > to) {
        setNotice('Choose a valid start and end date.');
        return;
      }
    }
    const next = { ...draft, ...(wants('from') ? { from, to } : {}) };
    onChange(next);
    setNotice('Filters applied.');
    onApplied?.();
  }

  function clear() {
    const next = resetFields(draft, fields);
    setDraft(next);
    setFrom('');
    setTo('');
    setNotice('');
  }

  return <section className="reporting-filters" aria-label="Filters">
    {filterGroups.map(group => {
      const groupKeys = group.keys.filter(key => visibleKeys.includes(key));
      const hasDates = group.dateRange && (wants('from') || wants('to'));
      if (!groupKeys.length && !hasDates) return null;
      return <fieldset className="reporting-filter-group" key={group.title}>
        <legend>{group.title}</legend>
        {!!groupKeys.length && <div className="reporting-filter-grid">{groupKeys.map(renderField)}</div>}
        {hasDates && <fieldset className="reporting-date-filter">
          <legend>Date range</legend>
          <label className="control"><span>From</span><input type="date" min="2023-01-01" max="2026-12-31" value={from} onChange={event => setFrom(event.target.value)} /></label>
          <label className="control"><span>To</span><input type="date" min="2023-01-01" max="2026-12-31" value={to} onChange={event => setTo(event.target.value)} /></label>
        </fieldset>}
      </fieldset>;
    })}
    <div className="reporting-filter-actions">
      <Button variant="tertiary" onClick={clear}>Clear filters</Button>
      <div><Button variant="secondary" aria-label="Reset changes to applied filters" title="Reset changes to applied filters" onClick={() => { setDraft(filters); setFrom(filters.from); setTo(filters.to); setNotice(''); }}>Reset</Button>
        <Button onClick={apply}>Apply filters{draftCount > 0 ? ` · ${draftCount}` : ''}</Button></div>
    </div>
    <p className="reporting-notice metadata" role="status" aria-live="polite">{notice}</p>
  </section>;
}
