import type { ReactNode } from 'react';
import { defaultLedgerFilters, ledgerLink, ledgerSites, standardLedgerSites, scopeName, tonnesFor, type DemoRecord, type LedgerFilters, type LedgerScope } from '../../data/demoLedger';
import { REPORTING_YEARS } from '../../data/emissionsData';
import { ActionLink, Status } from './Controls';

export function reportingRows(rows: DemoRecord[], basis: LedgerFilters['basis']) {
  return rows.filter(row => row.status !== 'Returned' && tonnesFor(row, basis) !== undefined);
}

export function CompletenessLine({ coverage, excluded, state, action }: {
  coverage: string;
  excluded: number;
  state: 'Final' | 'Provisional' | 'Stale';
  action: { href: string; label: string };
}) {
  return <p className="completeness-line metadata">
    <Status tone={state === 'Final' ? 'success' : 'warning'}>{state}</Status>
    <span>{coverage}</span>
    <span>{excluded} excluded</span>
    <a href={action.href}>{action.label}</a>
  </p>;
}

export function LedgerCompleteness({ rows, included, filters, closed, stale = false, fixtureCoverage = false }: {
  rows: DemoRecord[]; included: DemoRecord[]; filters: LedgerFilters; closed: boolean; stale?: boolean; fixtureCoverage?: boolean;
}) {
  const sites = (fixtureCoverage ? ledgerSites : standardLedgerSites).filter(site => (!filters.site || site.id === filters.site) &&
    (!filters.organisation || site.organisation === filters.organisation));
  const reported = new Set(rows.map(row => row.site)).size;
  return <CompletenessLine coverage={`${reported} of ${sites.length} facilities reported in this view`}
    excluded={rows.length - included.length}
    state={stale ? 'Stale' : closed && reported === sites.length && rows.length === included.length ? 'Final' : 'Provisional'}
    action={stale ? { href: ledgerLink('calculations', filters), label: 'Review calculations' } : { href: ledgerLink('records', filters), label: 'View activity records' }} />;
}

type StateAction = { href: string; label: string };

export function EmptyState({ heading, description, action, secondary, progress }: {
  heading: string; description: string; action?: StateAction; secondary?: StateAction; progress?: ReactNode;
}) {
  return <section className="reporting-empty">
    <h2>{heading}</h2>
    <p>{description}</p>
    {progress && <p className="metadata">{progress}</p>}
    {(action || secondary) && <div className="reporting-action-row">
      {action && <ActionLink variant="primary" href={action.href}>{action.label}</ActionLink>}
      {secondary && <ActionLink variant="secondary" href={secondary.href}>{secondary.label}</ActionLink>}
    </div>}
  </section>;
}

export function EmptyInventory({ allRows, filters, page, setupProgress, setupAction }: {
  allRows: DemoRecord[]; filters: LedgerFilters; page: string; setupProgress?: string; setupAction?: StateAction;
}) {
  const base = { ...defaultLedgerFilters, year: filters.year };
  if (!allRows.length) return <EmptyState heading="Nothing measured yet"
    description="Add a fuel purchase or electricity bill to start your inventory." progress={setupProgress && setupAction ? <>{setupProgress} · <a href={setupAction.href}>{setupAction.label}</a></> : setupProgress}
    action={{ href: ledgerLink('add-record', base), label: 'Add the first record' }}
    secondary={{ href: ledgerLink('records', base) + '&import=1', label: 'Import activity data' }} />;
  const context = [filters.from && filters.to ? `${filters.from} to ${filters.to}` : `FY ${filters.year}`,
    filters.scope && scopeName(filters.scope as LedgerScope), filters.organisation,
    ledgerSites.find(site => site.id === filters.site)?.name, filters.status].filter(Boolean).join(' · ');
  const availableYear = [...REPORTING_YEARS].reverse().find(year => allRows.some(row => row.date.startsWith(String(year))));
  const actions = {
    ...base,
    year: allRows.some(row => row.date.startsWith(String(filters.year))) ? filters.year : availableYear ?? base.year,
  };
  return <EmptyState heading="No records match these filters"
    description={`No activity records match ${context} and the selected filters.`}
    action={{ href: ledgerLink(page, actions), label: actions.year === filters.year ? 'Clear filters' : 'View a year with records' }} />;
}
