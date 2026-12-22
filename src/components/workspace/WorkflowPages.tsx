import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Columns3, Search } from 'lucide-react';
import {
  activityQuantityFor, downloadLedger, demoDataEntrySiteIds, ledgerLink, ledgerNumber, ledgerScopes, ledgerSites, standardLedgerSites, ledgerSources, ledgerStatuses, scopeName,
  siteFor, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters, type LedgerStatus,
} from '../../data/demoLedger';
import { type ApprovalScenario } from '../../data/approvalScenarios';
import { ActionLink, Button, InputField, SelectField, Status } from './Controls';
import { CompletenessLine, EmptyInventory, EmptyState, LedgerCompleteness, reportingRows } from './ReportingState';
import { AddRecord } from './Records';
import { FactorLibrary } from './FactorLibrary';
import { OrganisationSetup, ReportingPeriods, SetupChecklist, type OrganisationSetupState } from './SetupPages';
import { ReviewerWorkspace } from './ReviewerWorkspace';
import { VerifierWorkspace } from './VerifierWorkspace';
import { ReportingPackageFlow } from './ReportingPackages';
import type { Page } from './navigation';
import type { DemoCalculationRun, DemoFilingSubmission, DemoQaCheck, DemoAuditEvent, DemoVerifierQuery } from '../../data/demoBackend';
import { type DemoRole } from './profiles';

export type DemoAudit = DemoAuditEvent;
export type DemoQuery = DemoVerifierQuery;
type Props = {
  scenario: ApprovalScenario; stale: boolean; runExists: boolean; previousCalculation?: number;
  calculationRun?: DemoCalculationRun;
  factorRequested: boolean; factorAvailable: boolean; requestFactor: () => void; restoreFactor: () => void;
  confirmedWarnings: string[]; confirmWarnings: (ids: string[]) => void; runCalculation: () => void;
  page: Page; rows: DemoRecord[]; allRows: DemoRecord[]; filters: LedgerFilters; onFilterChange: (filters: LedgerFilters) => void;
  role: DemoRole; setRole: (role: DemoRole) => void;
  append: (rows: Omit<DemoRecord, 'id' | 'run'>[]) => boolean;
  reviseReturnedRecord: (id: string, entry: { date: string; from: string; to: string; reportingYear: number; site: DemoRecord['site']; source: DemoRecord['source']; sourceName: string; category: string; quantity: number; unit: string; tonnes: number; confirmation?: NonNullable<DemoRecord['confirmation']>; evidence: true; evidenceName: string }) => boolean;
  changeStatus: (id: string, status: LedgerStatus, feedback?: string) => void;
  evidence: (id: string, fileName: string) => void;
  closed: number[]; closePeriod: (year: number) => void; reopenPeriod: (year: number) => void; audit: DemoAudit[];
  queries: DemoQuery[]; addQuery: (record: string, question: string) => void; answerQuery: (id: number, response: string) => void;
  filings: DemoFilingSubmission[]; submitFiling: () => void;
  qaChecks: DemoQaCheck[]; toggleQaCheck: (id: DemoQaCheck['id']) => void;
  organisationSetup: OrganisationSetupState; saveOrganisationSetup: (setup: OrganisationSetupState) => void;
  newOrganisationSetup: OrganisationSetupState; saveNewOrganisationSetup: (setup: OrganisationSetupState) => void;
  startNewOrganisationSetup: (setup: OrganisationSetupState) => void;
};

function groupedRows(rows: DemoRecord[], filters: LedgerFilters, kind: 'scope' | 'category' | 'site' | 'source') {
  const ids = kind === 'scope' ? ledgerScopes : kind === 'category' ? ['Category 1', 'Category 4'] :
    kind === 'site' ? ledgerSites.map(site => site.id) : ledgerSources.map(source => source.id);
  return ids.map(id => {
    const group = rows.filter(row => kind === 'site' ? row.site === id : kind === 'source' ? row.source === id : sourceFor(row)[kind] === id);
    const label = kind === 'scope' ? scopeName(id as typeof ledgerScopes[number]) : kind === 'site' ? ledgerSites.find(site => site.id === id)?.name :
      kind === 'source' ? ledgerSources.find(source => source.id === id)?.name : id;
    return { id, label, count: group.length, total: sumTonnes(group, filters.basis) };
  }).filter(group => group.count);
}

const reportingYearFor = (row: DemoRecord) => row.reportingYear ?? Number(row.date.slice(0, 4));

function InventoryBreakdown({ rows, filters, mode }: { rows: DemoRecord[]; filters: LedgerFilters; mode: 'site' | 'source' }) {
  const groups = groupedRows(rows, filters, mode);
  const categoryRows = groupedRows(rows, filters, 'category');
  return <section className="reporting-card">
    <div className="section-card-heading"><div><h2>{mode === 'site' ? 'Facility emissions' : 'Emissions by source'}</h2>
      </div>
      <ActionLink variant="secondary" href={ledgerLink('records', filters)}>View activity records</ActionLink></div>
    <dl className="reporting-kpis compact page-kpis">
      <div><dt>{mode === 'site' ? 'Facilities reporting' : 'Sources reporting'}</dt><dd>{groups.length}</dd></div>
      <div><dt>Activity records</dt><dd>{rows.length}</dd></div>
      <div><dt>Reported emissions</dt><dd>{ledgerNumber(sumTonnes(rows, filters.basis))}<span>tCO₂e</span></dd></div>
    </dl>
    {mode === 'source' && !!categoryRows.length && <ul className="reporting-drill-links">{categoryRows.map(group => <li key={group.id}>
      <a href={ledgerLink('sites', { ...filters, scope: 'scope3', category: group.id })}>{group.label}</a> · {ledgerNumber(group.total)} tCO₂e
    </li>)}</ul>}
    {!!groups.length ? <div className="table-scroll" role="region" aria-label="Emissions by group" tabIndex={0}><table>
      <thead><tr><th scope="col">{mode === 'site' ? 'Facility' : 'Source'}</th><th scope="col" className="numeric">Records</th><th scope="col" className="numeric">tCO₂e</th></tr></thead>
      <tbody>{groups.map(group => <tr key={group.id}><th scope="row"><a href={ledgerLink('records', { ...filters, [mode]: group.id })}>{group.label}</a></th>
        <td className="numeric">{group.count}</td><td className="numeric">{ledgerNumber(group.total)}</td></tr>)}</tbody>
    </table></div> : <div className="table-empty-state"><strong>No {mode === 'site' ? 'facilities' : 'sources'} match these filters</strong>
      <p>Clear the facility and source filters or choose a broader reporting period to see inventory coverage.</p>
      <ActionLink variant="secondary" href={ledgerLink(pageFromMode(mode), { ...filters, organisation: '', site: '', source: '', scope: '', category: '' })}>Clear inventory filters</ActionLink>
    </div>}
  </section>;
}

function FacilityDirectory({ rows, filters, role }: { rows: DemoRecord[]; filters: LedgerFilters; role: DemoRole }) {
  const [query, setQuery] = useState('');
  const facilities = [...standardLedgerSites].filter(site =>
    (!filters.organisation || site.organisation === filters.organisation) &&
    (!filters.site || site.id === filters.site) &&
    [site.name, site.code, site.location, site.organisation].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));

  return <section className="reporting-card facility-directory" aria-labelledby="facility-directory-title">
    <div className="section-card-heading">
      <div className="facility-directory-title">
        <h2 id="facility-directory-title">Facility directory</h2>
        <Status tone="success">{standardLedgerSites.length} active</Status>
      </div>
      {canEnterRecords(role) && <ActionLink variant="secondary" href={ledgerLink('add-record', filters)}>Add a record</ActionLink>}
    </div>
    <div className="facility-directory-tools">
      <label className="control">Search facilities
        <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Name, code, location or organisation" />
      </label>
      <span className="facility-directory-result-count" role="status" aria-live="polite">{facilities.length} of {standardLedgerSites.length} facilities</span>
    </div>
    {facilities.length ? <div className="table-scroll" role="region" aria-label="Sites and facilities" tabIndex={0}>
      <table className="facility-directory-table">
        <caption className="visually-hidden">Active sites and facilities in this workspace</caption>
        <thead><tr><th scope="col">Facility</th><th scope="col">Code</th><th scope="col">Location</th><th scope="col" className="numeric">Records in view</th><th scope="col">Status</th></tr></thead>
        <tbody>{facilities.map(site => <tr key={site.id}>
          <th scope="row"><a href={ledgerLink('records', { ...filters, site: site.id })}>{site.name}</a></th>
          <td>{site.code}</td><td>{site.location}</td>
          <td className="numeric">{ledgerNumber(rows.filter(row => row.site === site.id).length)}</td>
          <td><Status tone="success">{site.status}</Status></td>
        </tr>)}</tbody>
      </table>
    </div> : <div className="table-empty-state">
      <strong>No facilities match “{query}”</strong>
      <Button variant="secondary" onClick={() => setQuery('')}>Clear search</Button>
    </div>}
  </section>;
}

function pageFromMode(mode: 'site' | 'source'): Page { return mode === 'site' ? 'sites' : 'sources'; }

function ReviewerPeriodReport({ rows, filters, organisation, closed, downloadLabel = 'Print / save PDF' }: { rows: DemoRecord[]; filters: LedgerFilters; organisation: string; closed: boolean; downloadLabel?: string }) {
  const reviewed = rows.filter(row => row.status === 'Approved');
  const total = sumTonnes(reviewed, filters.basis);
  const siteCount = new Set(reviewed.map(row => row.site)).size;
  const savePdf = () => {
    const popup = window.open('', '_blank', 'width=900,height=700');
    if (!popup) return;
    const escape = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char));
    const rowsHtml = reviewed.map(row => `<tr><td>${escape(row.id)}</td><td>${escape(siteFor(row).name)}</td><td>${escape(row.sourceLabel ?? sourceFor(row).name)}</td><td>${escape(row.periodStart ?? row.date)}${row.periodEnd ? ` – ${escape(row.periodEnd)}` : ''}</td><td>${tonnesFor(row, filters.basis) === undefined ? 'Unavailable' : ledgerNumber(tonnesFor(row, filters.basis) ?? 0)}</td></tr>`).join('');
    popup.document.write(`<!doctype html><html><head><title>${escape(organisation)} FY ${filters.year} emissions report</title><style>body{font:14px Arial,sans-serif;color:#24102d;margin:40px}h1{font-size:24px}p{color:#55415e}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{text-align:left;border-bottom:1px solid #ddd;padding:10px 8px}th{background:#f5f2f7}.summary{display:flex;gap:36px;padding:16px;background:#f5f2f7;margin-top:20px}.summary strong{display:block;font-size:20px;margin-top:5px}@media print{body{margin:18mm}}</style></head><body><h1>${escape(organisation)} · FY ${filters.year}</h1><p>Emissions report · ${closed ? 'Final' : 'Provisional'} · ${filters.scope ? escape(filters.scope.toUpperCase()) : 'All scopes'}</p><div class="summary"><div>Approved records<strong>${reviewed.length}</strong></div><div>Facilities<strong>${siteCount}</strong></div><div>Approved emissions<strong>${ledgerNumber(total)} tCO₂e</strong></div></div><table><thead><tr><th>Record</th><th>Facility</th><th>Emission source</th><th>Period</th><th>tCO₂e</th></tr></thead><tbody>${rowsHtml || '<tr><td colspan="5">No approved records for this period.</td></tr>'}</tbody></table><script>window.onload=()=>window.print()</script></body></html>`);
    popup.document.close();
  };
  return <div className="reviewer-period-report"><section className="reporting-card"><div className="section-card-heading"><div><h2>Period emissions report</h2><p>{organisation} · FY {filters.year} · {closed ? 'Final' : 'Provisional'}</p></div><Button onClick={savePdf}>{downloadLabel}</Button></div><dl className="reporting-kpis compact"><div><dt>Approved emissions</dt><dd>{ledgerNumber(total)}<span>tCO₂e</span></dd></div><div><dt>Approved records</dt><dd>{reviewed.length}</dd></div><div><dt>Facilities</dt><dd>{siteCount}</dd></div></dl><div className="table-scroll"><table><thead><tr><th>Record</th><th>Facility</th><th>Source</th><th>Period</th><th className="numeric">tCO₂e</th></tr></thead><tbody>{reviewed.length ? reviewed.map(row => <tr key={row.id}><th>{row.id}</th><td>{siteFor(row).name}</td><td>{row.sourceLabel ?? sourceFor(row).name}</td><td>{row.periodStart ?? row.date}{row.periodEnd ? ` – ${row.periodEnd}` : ''}</td><td className="numeric">{tonnesFor(row, filters.basis) === undefined ? 'Unavailable' : ledgerNumber(tonnesFor(row, filters.basis) ?? 0)}</td></tr>) : <tr><td colSpan={5}>No approved records in this reporting period.</td></tr>}</tbody></table></div></section></div>;
}

function recordTone(status: LedgerStatus) {
  return status === 'Approved' ? 'success' : status === 'Returned' ? 'warning' : status === 'Draft' ? 'inactive' : status === 'Awaiting review' ? 'info' : 'warning';
}

const canEnterRecords = (role: DemoRole) => role === 'Tenant Admin' || role.startsWith('Data Entry');
const canReviewRecords = (role: DemoRole) => role === 'Tenant Admin' || role === 'Reviewer';
const isReadOnlyProfile = (role: DemoRole) => role === 'Verifier';

function LedgerTable({ rows, allRows, filters, onFilterChange, role, closed, changeStatus, evidence, audit, queries, answerQuery, reviseReturnedRecord, toolbarActions, heading = 'Activity records' }: Pick<Props, 'rows' | 'allRows' | 'filters' | 'onFilterChange' | 'role' | 'closed' | 'changeStatus' | 'evidence' | 'audit' | 'queries' | 'answerQuery' | 'reviseReturnedRecord'> & { toolbarActions?: ReactNode; heading?: string }) {
  const pageSize = 10;
  const [currentPage, setCurrentPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [visibleColumns, setVisibleColumns] = useState({ activity: true, site: true, period: true, quantity: true, status: true, owner: true });
  const requestedRecordId = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record');
  const [activeRecordId, setActiveRecordId] = useState<string | null>(requestedRecordId);
  const detailDialog = useRef<HTMLDialogElement>(null);
  const matches = rows.filter(row => [row.id, row.date, row.category, siteFor(row).name, row.sourceLabel ?? sourceFor(row).name, row.status].join(' ').toLowerCase().includes(search.toLowerCase()));
  const ordered = [...matches].sort((a, b) => b.date.localeCompare(a.date));
  const pageCount = Math.max(1, Math.ceil(ordered.length / pageSize));
  const safePage = Math.min(currentPage, pageCount);
  const pageRows = ordered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const selectable = ordered.filter(row => canReviewRecords(role) && !closed.includes(reportingYearFor(row)) && row.status === 'Awaiting review' && row.evidence);
  const showSelection = canReviewRecords(role);
  const activeRecord = ordered.find(row => row.id === activeRecordId);
  useEffect(() => {
    const dialog = detailDialog.current;
    if (activeRecord && dialog && !dialog.open) dialog.showModal();
  }, [activeRecord]);
  return <>
    <header className="ledger-card-heading"><div><h2>{heading}</h2><p>{ordered.length} {ordered.length === 1 ? 'record' : 'records'}</p></div><div className="ledger-card-actions"><details className="ledger-column-picker"><summary><Columns3 size={17} aria-hidden="true" />Columns</summary><div role="group" aria-label="Visible activity record columns">{(Object.keys(visibleColumns) as (keyof typeof visibleColumns)[]).map(column => <label key={column}><input type="checkbox" checked={visibleColumns[column]} onChange={event => setVisibleColumns(current => ({ ...current, [column]: event.target.checked }))} />{column === 'activity' ? 'Activity / source' : column === 'owner' ? 'Next action owner' : column[0].toUpperCase() + column.slice(1)}</label>)}</div></details>{toolbarActions}</div></header>
    <div className="ledger-filter-bar">
      <label className="ledger-search"><Search size={18} aria-hidden="true"/><span className="visually-hidden">Search activity records</span><input type="search" value={search} onChange={event => { setSearch(event.target.value); setCurrentPage(1); }} placeholder="Search records…" /></label>
      <label className="ledger-select"><span className="visually-hidden">Filter by status</span><select aria-label="Filter by status" value={filters.status} onChange={event => { onFilterChange({ ...filters, status: event.target.value }); setCurrentPage(1); }}><option value="">All statuses</option>{ledgerStatuses.map(status => <option key={status} value={status}>{status}</option>)}</select></label>
      <label className="ledger-select"><span className="visually-hidden">Filter by site</span><select aria-label="Filter by site" value={filters.site} onChange={event => { onFilterChange({ ...filters, site: event.target.value }); setCurrentPage(1); }}><option value="">All sites</option>{[...new Set(allRows.map(row => row.site))].map(id => <option key={id} value={id}>{ledgerSites.find(site => site.id === id)?.name ?? id}</option>)}</select></label>
      <label className="ledger-select"><span className="visually-hidden">Filter by scope</span><select aria-label="Filter by scope" value={filters.scope} onChange={event => { onFilterChange({ ...filters, scope: event.target.value as LedgerFilters['scope'] }); setCurrentPage(1); }}><option value="">All scopes</option>{ledgerScopes.map(scope => <option key={scope} value={scope}>{scopeName(scope)}</option>)}</select></label>
      {(filters.status || filters.site || filters.scope || search) && <Button variant="tertiary" onClick={() => { onFilterChange({ ...filters, status: '', site: '', scope: '', source: '', category: '', evidence: '', from: '', to: '' }); setSearch(''); setCurrentPage(1); }}>Clear</Button>}
      {selected.length > 0 && <div className="ledger-selection-actions"><span>{selected.length} selected</span><Button variant="secondary" disabled={selected.some(id => !selectable.some(row => row.id === id))} onClick={() => { selected.forEach(id => changeStatus(id, 'Approved')); setSelected([]); }}>Approve selected</Button><Button variant="tertiary" onClick={() => setSelected([])}>Clear selection</Button></div>}
    </div>
    {!ordered.length ? <p className="ledger-empty" role="status">{rows.length ? `No records match “${search || 'these filters'}”. Clear a filter or broaden the reporting period.` : 'No activity records found for this reporting period.'}</p> : <>
    <div className="table-scroll" role="region" aria-label="Filtered activity records" tabIndex={0}>
      <table className="reporting-ledger activity-records-table"><thead><tr>
        {showSelection && <th scope="col" className="ledger-select-column"><input aria-label="Select all eligible records on this page" type="checkbox" checked={pageRows.some(row => selectable.some(item => item.id === row.id)) && pageRows.filter(row => selectable.some(item => item.id === row.id)).every(row => selected.includes(row.id))} onChange={event => setSelected(event.target.checked ? [...new Set([...selected, ...pageRows.filter(row => selectable.some(item => item.id === row.id)).map(row => row.id)])] : selected.filter(id => !pageRows.some(row => row.id === id)))} /></th>}
        {visibleColumns.activity && <th scope="col">Activity / source</th>}{visibleColumns.site && <th scope="col">Site</th>}{visibleColumns.period && <th scope="col">Period</th>}{visibleColumns.quantity && <th scope="col">Quantity</th>}{visibleColumns.status && <th scope="col">Status</th>}{visibleColumns.owner && <th scope="col">Next action owner</th>}<th scope="col" className="ledger-open-column"><span className="visually-hidden">Open record</span></th>
      </tr></thead>
      <tbody>{pageRows.map(row => {
        const source = sourceFor(row);
        const canEnterThisRow = canEnterRecords(role) && (role === 'Tenant Admin' || demoDataEntrySiteIds.includes(row.site as typeof demoDataEntrySiteIds[number]));
        const canEditEvidence = canEnterThisRow && !row.evidence && row.status !== 'Approved' && !closed.includes(reportingYearFor(row));
        const canSubmitThisRow = canEnterThisRow && row.evidence && ['Draft', 'Estimated', 'Returned'].includes(row.status) && !closed.includes(reportingYearFor(row));
        const canReviewThisRow = canReviewRecords(role) && !closed.includes(reportingYearFor(row));
        const actionOwner = ['Draft', 'Estimated', 'Returned'].includes(row.status) ? 'Data Entry' : row.status === 'Awaiting review' ? (role === 'Reviewer' ? 'Reviewer' : 'Reviewer') : 'Tenant Admin';
        return <tr key={row.id}>
          {showSelection && <td className="ledger-select-column"><input type="checkbox" aria-label={`Select ${row.id}`} checked={selected.includes(row.id)} disabled={!selectable.some(item => item.id === row.id)} onChange={event => setSelected(current => event.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))} /></td>}
          {visibleColumns.activity && <th scope="row" className="activity-cell"><button type="button" className="activity-record-button" onClick={() => setActiveRecordId(row.id)}><strong>{row.category ?? row.sourceLabel ?? source.name}</strong><span>{scopeName(source.scope)} · Rev {row.revision ?? 1}</span></button></th>}
          {visibleColumns.site && <td>{siteFor(row).name}</td>}{visibleColumns.period && <td>{row.date.slice(0, 7)}</td>}{visibleColumns.quantity && <td className="activity-quantity">{ledgerNumber(activityQuantityFor(row).value)} {activityQuantityFor(row).unit}</td>}
          {visibleColumns.status && <td><Status tone={recordTone(row.status)}>{row.status === 'Awaiting review' ? 'In review' : row.status}</Status></td>}{visibleColumns.owner && <td>{actionOwner}</td>}
          <td className="ledger-open-column"><button type="button" className="record-open-button" aria-label={`Open ${row.id}`} onClick={() => setActiveRecordId(row.id)}><ChevronRight size={18} aria-hidden="true" /></button></td>
        </tr>;
      })}</tbody>
      </table>
    </div>
    <dialog className="workspace-dialog record-detail-dialog" ref={detailDialog} aria-labelledby="record-detail-title" onClose={() => setActiveRecordId(null)}>
      {activeRecord && (() => {
        const source = sourceFor(activeRecord);
        const activeSite = siteFor(activeRecord);
        const tonnes = tonnesFor(activeRecord, filters.basis);
        const canEnterThisRow = canEnterRecords(role) && (role === 'Tenant Admin' || demoDataEntrySiteIds.includes(activeSite.id as typeof demoDataEntrySiteIds[number]));
        const canEditEvidence = canEnterThisRow && !activeRecord.evidence && activeRecord.status !== 'Approved' && !closed.includes(reportingYearFor(activeRecord));
        const canSubmitThisRow = canEnterThisRow && activeRecord.evidence && ['Draft', 'Estimated'].includes(activeRecord.status) && !closed.includes(reportingYearFor(activeRecord));
        const canReviewThisRow = canReviewRecords(role) && !closed.includes(reportingYearFor(activeRecord));
        return <>
          <header className="record-detail-header"><h2 id="record-detail-title">{activeRecord.id}</h2><Status tone={recordTone(activeRecord.status)}>{activeRecord.status}</Status></header>
          <dl className="record-detail-summary">
            <div><dt>Date</dt><dd>{activeRecord.date}</dd></div><div><dt>Facility</dt><dd>{activeSite.name}</dd></div>
            <div><dt>Source</dt><dd>{activeRecord.sourceLabel ?? source.name}</dd></div><div><dt>Category</dt><dd>{activeRecord.category ?? source.category ?? '—'}</dd></div>
            <div><dt>Scope</dt><dd>{scopeName(source.scope)}</dd></div><div><dt>Activity quantity</dt><dd>{ledgerNumber(activityQuantityFor(activeRecord).value)} {activityQuantityFor(activeRecord).unit}</dd></div>
            <div><dt>Calculated emissions</dt><dd>{tonnes === undefined ? 'Unavailable' : `${ledgerNumber(tonnes)} tCO₂e`}</dd></div>
            <div><dt>Evidence</dt><dd>{activeRecord.evidence ? activeRecord.evidenceName ?? 'Attached' : 'Missing'}</dd></div>
            {activeRecord.reviewFeedback && <div className="record-detail-wide"><dt>Reviewer feedback</dt><dd>{activeRecord.reviewFeedback}</dd></div>}
          </dl>
          {(role !== 'Verifier' || activeRecord.confirmation || activeRecord.reviewFeedback) && <details className="record-detail-more"><summary>Calculation and audit details</summary>
            <dl className="reporting-record-detail"><div><dt>Calculation run</dt><dd>{activeRecord.run}</dd></div><div><dt>Emission factor</dt><dd>{source.factor} · v1</dd></div><div><dt>Calculation method</dt><dd>{activeRecord.method}</dd></div>
              {activeRecord.enteredBy && <div><dt>Entered by</dt><dd>{activeRecord.enteredBy}</dd></div>}
              {activeRecord.enteredAt && <div><dt>Entered at</dt><dd>{new Date(activeRecord.enteredAt).toLocaleString()}</dd></div>}
              {activeRecord.revision !== undefined && <div><dt>Record revision</dt><dd>{activeRecord.revision}</dd></div>}
              {activeRecord.confirmation?.calorific && <div><dt>Calorific value</dt><dd>{activeRecord.confirmation.calorific}</dd></div>}
              {activeRecord.confirmation && <div><dt>Value confirmation</dt><dd>{activeRecord.confirmation.source} · {activeRecord.confirmation.confirmedBy} · {activeRecord.confirmation.confirmedAt}</dd></div>}
              {role !== 'Verifier' && activeRecord.biogenicMemo !== undefined && <div><dt>Biogenic memo · tCO₂</dt><dd>{ledgerNumber(activeRecord.biogenicMemo)}</dd></div>}
            </dl>{audit.filter(event => event.record === activeRecord.id).map((event, index) => <p key={index}>{event.action}</p>)}
          </details>}
          {(canEditEvidence || canSubmitThisRow || canReviewThisRow) && <div className="record-detail-actions">
            {canEditEvidence && <label className="control">Attach evidence<input type="file" accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx" onChange={event => { const file = event.currentTarget.files?.[0]; if (file) evidence(activeRecord.id, file.name); }} /></label>}
            {canSubmitThisRow && <Button variant="secondary" onClick={() => changeStatus(activeRecord.id, 'Awaiting review')}>Submit for review</Button>}
            {canReviewThisRow && activeRecord.status === 'Awaiting review' && activeRecord.evidence && <Button variant="secondary" onClick={() => changeStatus(activeRecord.id, 'Approved')}>Approve record</Button>}
            {canReviewThisRow && activeRecord.status === 'Awaiting review' && <form className="record-feedback-form" onSubmit={event => { event.preventDefault(); const feedback = String(new FormData(event.currentTarget).get('feedback') ?? '').trim(); if (feedback) changeStatus(activeRecord.id, 'Returned', feedback); }}><label className="control">Feedback for Data Entry<textarea name="feedback" rows={2} maxLength={600} required placeholder="Explain what needs to be corrected" /></label><Button type="submit" variant="tertiary">Send feedback &amp; return</Button></form>}
          </div>}
          {role.startsWith('Data Entry') && activeRecord.status === 'Returned' && !closed.includes(reportingYearFor(activeRecord)) && <div className="record-detail-actions"><ActionLink variant="primary" href={`${ledgerLink('add-record', { ...filters, status: '' })}&correct=${encodeURIComponent(activeRecord.id)}`}>Correct and resubmit</ActionLink></div>}
          <footer className="record-detail-footer"><Button variant="secondary" onClick={() => detailDialog.current?.close()}>Close</Button></footer>
        </>;
      })()}
    </dialog>
    <footer className="ledger-pagination"><span>Showing {(safePage - 1) * pageSize + 1}–{Math.min(safePage * pageSize, ordered.length)} of {ordered.length}</span><nav aria-label="Activity record pages">
      <button type="button" aria-label="Previous page" disabled={safePage === 1} onClick={() => setCurrentPage(safePage - 1)}><ChevronLeft size={17} aria-hidden="true" /></button>
      {Array.from({ length: pageCount }, (_, index) => index + 1).slice(Math.max(0, safePage - 3), Math.max(0, safePage - 3) + Math.min(5, pageCount)).map(number => <button type="button" key={number} aria-current={safePage === number ? 'page' : undefined} onClick={() => setCurrentPage(number)}>{number}</button>)}
      <button type="button" aria-label="Next page" disabled={safePage === pageCount} onClick={() => setCurrentPage(safePage + 1)}><ChevronRight size={17} aria-hidden="true" /></button>
    </nav></footer>
    </>}
  </>;
}


type BillDocument = { id: string; name: string; kind: string; uploadedBy: string; uploadedAt: string; state: 'Ready for record' | 'Manual entry needed' | 'Upload issue'; amount?: string; period?: string; reference?: string; note?: string };
const billsStorageKey = (organisation: string) => `tula-bill-documents-v3:${encodeURIComponent(organisation.trim().toLowerCase())}`;

function BillsDocumentsPage({ role, organisation }: { role: DemoRole; organisation: string }) {
  const storageKey = billsStorageKey(organisation);
  const [documents, setDocuments] = useState<BillDocument[]>(() => {
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.every(item => item && typeof item.id === 'string' && typeof item.name === 'string' && ['Ready for record', 'Manual entry needed', 'Upload issue'].includes(item.state))) return parsed as BillDocument[];
      }
    } catch { /* Storage can be disabled; the upload list remains available for this session. */ }
    return [];
  });
  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(documents)); } catch { /* Storage can be disabled or full. */ }
  }, [documents, storageKey]);
  const [filter, setFilter] = useState<'All' | 'Ready for record' | 'Manual entry needed' | 'Upload issue'>('All');
  const [selectedId, setSelectedId] = useState('');
  const [notice, setNotice] = useState('');
  const selected = documents.find(document => document.id === selectedId);
  const filtered = documents.filter(document => filter === 'All' || document.state === filter);
  function addFiles(files: FileList | null) {
    if (!files?.length) return;
    const added = Array.from(files).map((file, index): BillDocument => {
      const tooLarge = file.size > 10 * 1024 * 1024;
      const supported = /\.(pdf|png|jpe?g|csv)$/i.test(file.name);
      const state = tooLarge || !supported ? 'Upload issue' : 'Manual entry needed';
      const note = tooLarge ? 'This file is larger than 10 MB. Choose a smaller file.' : !supported ? 'This file type is not supported. Choose a PDF, PNG, JPG or CSV.' : 'Values are not extracted automatically. No activity record has been created.';
      return { id: `${Date.now()}-${index}`, name: file.name, kind: 'Uploaded document', uploadedBy: role === 'Data Entry Admin (Hyderabad)' ? 'Data Entry Admin' : role, uploadedAt: new Date().toLocaleDateString('en-GB'), state, note };
    });
    setDocuments(current => [...added, ...current]);
    setSelectedId(added[0].id);
    setNotice(`${added.length} document${added.length === 1 ? '' : 's'} added. Only the filename and status are saved in this browser; file contents are not uploaded.`);
  }
  return <div className="bills-page">
    <div className="bills-breadcrumb"><a href={role === 'Data Entry Admin (Hyderabad)' ? '#add-record' : '#sites'}>{role === 'Data Entry Admin (Hyderabad)' ? 'Measure' : 'Map'}</a><span aria-hidden="true">›</span><strong>Bills &amp; documents</strong></div>
    <header className="bills-page-heading"><h1>Bills &amp; documents</h1></header>
    <label className="bills-dropzone" onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); addFiles(event.dataTransfer.files); }}>
      <input type="file" accept=".pdf,.png,.jpg,.jpeg,.csv" multiple onChange={event => { addFiles(event.target.files); event.currentTarget.value = ''; }} />
      <span className="bills-upload-icon" aria-hidden="true">⇧</span><strong>Drop files here, or click to choose</strong><span>PDF, PNG, JPG or CSV · up to 10 MB each</span><small>Only the filename and status are saved in this browser; file contents are not uploaded.</small>
    </label>
    <div className="bills-workspace">
      <section className="bills-list-card" aria-label="Uploaded documents">
        <div className="bills-filter-tabs" role="group" aria-label="Filter documents">{(['All', 'Ready for record', 'Manual entry needed', 'Upload issue'] as const).map(item => <button key={item} type="button" aria-pressed={filter === item} onClick={() => setFilter(item)}>{item}{item !== 'All' && <span>{documents.filter(document => document.state === item).length}</span>}</button>)}</div>
        <div className="bills-document-list">{filtered.map(document => <button type="button" key={document.id} className="bills-document-row" data-selected={selectedId === document.id} onClick={() => setSelectedId(document.id)}><span className="bills-document-main"><strong>{document.name}</strong><span>{document.kind} · {document.uploadedBy}, {document.uploadedAt}</span></span><Status tone={document.state === 'Ready for record' ? 'info' : document.state === 'Upload issue' ? 'error' : 'warning'}>{document.state}</Status></button>)}</div>
        <p className="bills-total">{filtered.length} {filter === 'All' ? 'total' : filter.toLowerCase()}</p>
      </section>
      <section className="bills-detail-card" aria-label="Document details">{selected ? <><div className="bills-detail-heading"><div><h2>{selected.name}</h2><p>{selected.kind} · {selected.uploadedBy} · {selected.uploadedAt}</p></div><Status tone={selected.state === 'Ready for record' ? 'info' : selected.state === 'Upload issue' ? 'error' : 'warning'}>{selected.state}</Status></div>{selected.state === 'Ready for record' && <dl className="bills-extracted-values"><div><dt>Document reference</dt><dd>{selected.reference}</dd></div><div><dt>Billing period</dt><dd>{selected.period}</dd></div><div><dt>Amount due</dt><dd>{selected.amount}</dd></div><div><dt>Document type</dt><dd>{selected.kind}</dd></div></dl>}{selected.state === 'Upload issue' && <div className="bills-read-failure"><strong>Upload needs attention</strong><p>{selected.note}</p></div>}{selected.state === 'Manual entry needed' && <div className="bills-read-failure"><strong>Enter the bill details in an activity record</strong><p>{selected.note} Reattach the original file as evidence in the record form.</p></div>}<div className="bills-record-next-step"><div><strong>Activity record: Not created</strong><p>After you create and submit a record, track its review under Measure → Activity records.</p></div><ActionLink href="#add-record" variant="primary">{selected.state === 'Upload issue' ? 'Open Add a record' : 'Create activity record'}</ActionLink></div></> : <p className="bills-empty-detail">Select a document to view its status and next step.</p>}</section>
    </div>
    <p className="bills-live-notice" role="status">{notice}</p>
  </div>;
}

export function WorkflowPages(props: Props) {
  const { page, rows, allRows, filters, role, setRole, closed, closePeriod, audit, append, organisationSetup, saveOrganisationSetup } = props;
  const warnings = allRows.filter(row => reportingYearFor(row) === filters.year && (row.status === 'Estimated' || row.status === 'Awaiting review'));
  const unconfirmed = warnings.filter(row => !props.confirmedWarnings.includes(`${row.id}:${row.status}`));
  const unresolvedReturns = allRows.filter(row => reportingYearFor(row) === filters.year && row.status === 'Returned');
  const [confirmingClose, setConfirmingClose] = useState(false);
  const included = reportingRows(rows, filters.basis);
  const approved = included.filter(row => row.status === 'Approved');
  const closedYear = closed.includes(filters.year);
  const closedView = closedYear && rows.every(row => reportingYearFor(row) === filters.year);
  const pending = rows.filter(row => row.status === 'Awaiting review');
  const missing = rows.filter(row => !row.evidence);
  const estimated = rows.filter(row => row.status === 'Estimated');
  const yearRows = allRows.filter(row => reportingYearFor(row) === filters.year);
  const engagementRows = yearRows;
  const blockers = yearRows.filter(row => row.status !== 'Approved' || !row.evidence);
  const calculationBlocker = !props.calculationRun || props.stale;
  const readonly = isReadOnlyProfile(role) || closedYear;
  const empty = <EmptyInventory allRows={allRows} filters={filters} page={page} />;
  const completeness = <LedgerCompleteness rows={rows} included={included} filters={filters} closed={closedView} stale={props.stale} fixtureCoverage={props.scenario !== 'standard'} />;
  const recordsAction = { href: ledgerLink('records', filters), label: 'View activity records' };
  const ledger = (subset: DemoRecord[], toolbarActions?: ReactNode, heading?: string) => <LedgerTable {...props} rows={subset} toolbarActions={toolbarActions} heading={heading} key={JSON.stringify(filters)} />;

  switch (page) {
    case 'sites': return <><FacilityDirectory rows={rows} filters={filters} role={role} />
      <InventoryBreakdown rows={rows} filters={filters} mode="site" /></>;
    case 'sources': return <InventoryBreakdown rows={rows} filters={filters} mode="source" />;
    case 'add-record': {
      const query = new URLSearchParams(window.location.hash.split('?')[1] ?? '');
      const correctionId = query.get('correct');
      const correction = correctionId ? allRows.find(row => row.id === correctionId && row.status === 'Returned') : undefined;
      const assignedIds = organisationSetup.people.filter(person => person.role === 'Data Entry')
        .flatMap(person => person.assignments.map(item => item.split(':')[0]));
      const configuredIds = organisationSetup.sites.map(site => site.id);
      const allowedIds = role === 'Data Entry Admin (Hyderabad)'
        ? (assignedIds.length ? configuredIds.filter(id => assignedIds.includes(id)) : demoDataEntrySiteIds.filter(id => configuredIds.includes(id)))
        : configuredIds;
      const facilities = allowedIds.length ? allowedIds : (role === 'Data Entry Admin (Hyderabad)' ? [...demoDataEntrySiteIds] : standardLedgerSites.map(site => site.id));
      return !canEnterRecords(role) || closed.includes(filters.year) ?
        <section className="reporting-card"><Status tone="info">{closed.includes(filters.year) ? 'This reporting period is closed.' : 'Record entry is not available in this profile.'}</Status>
          <ActionLink href={ledgerLink('records', filters)}>View activity records</ActionLink></section> :
        <AddRecord key={`${role}-${filters.year}`} draftOwner={role} year={filters.year} factorAvailable={props.factorAvailable}
          correction={correction}
          facilities={facilities}
          setupSites={organisationSetup.sites.map(site => ({ id: site.id, name: site.name, code: site.code, location: site.city, scopes: site.scopes }))}
          initialSite={query.get('site') ?? undefined} initialActivity={query.get('activity') ?? undefined}
          initialScope={query.get('scope') ?? undefined} initialCategory={query.get('category') ?? undefined}
          sources={organisationSetup.sources} periods={organisationSetup.periods}
          sourceEnabled onSubmit={entry => correction ? props.reviseReturnedRecord(correction.id, entry) : append([{ date: entry.date, reportingYear: entry.reportingYear, periodStart: entry.from, periodEnd: entry.to, category: entry.category, sourceLabel: entry.sourceName, site: entry.site, source: entry.source,
          location: Math.round(entry.tonnes * 1000) / 1000, quantity: entry.quantity, unit: entry.unit, enteredBy: role, enteredAt: new Date().toISOString(), revision: 1, confirmation: entry.confirmation, status: 'Awaiting review', evidence: true, evidenceName: entry.evidenceName, method: 'Activity-based' }])} />;
    }
    case 'records': if (role === 'Verifier') return <ReviewerWorkspace page="records" rows={engagementRows} filters={filters} organisation={organisationSetup.name} setup={organisationSetup} audit={audit} calculationRun={props.calculationRun} stale={props.stale} />; return <section className="reporting-card records-page data-entry-attention-card">
      {rows.length ? ledger(rows, <Button variant="secondary" onClick={() => downloadLedger(rows, filters)} key="export-records">Export</Button>, 'Activity records') : empty}
    </section>;
    case 'quality': return !rows.length ? <EmptyState heading="Nothing to assess" description="Add activity records or broaden the filters to assess data quality." action={recordsAction} /> : <section className="reporting-card">
      <h2>Inventory checks</h2>{completeness}<div className="reporting-kpis compact">
        <div><span>Missing evidence</span><strong>{missing.length}</strong><a href={ledgerLink('records', { ...filters, evidence: 'missing' })}>View records</a></div>
        <div><span>Estimated</span><strong>{estimated.length}</strong><a href={ledgerLink('records', { ...filters, status: 'Estimated' })}>View records</a></div>
        <div><span>Period blockers · FY {filters.year}</span><strong>{blockers.length}</strong><a href={canReviewRecords(role) ? ledgerLink('close', filters) : recordsAction.href}>{canReviewRecords(role) ? 'Review period close' : 'View affected records'}</a></div>
      </div>
      {props.scenario === 'partial' && <Status tone="warning">Partial results</Status>}
    </section>;
    case 'review': {
      if (role === 'Reviewer') return <VerifierWorkspace rows={rows} filters={filters} onChangeStatus={props.changeStatus} />;
      if (role === 'Verifier') return <ReviewerWorkspace page={page} rows={engagementRows} filters={{ ...filters, site: '', source: '', scope: '', category: '', status: '', evidence: '' }} organisation={organisationSetup.name} setup={organisationSetup} audit={audit} calculationRun={props.calculationRun} stale={props.stale} />;
      return <div className="review-queue-page">
        <header className="review-queue-header"><strong>{pending.length}</strong><div><h2>Records awaiting review</h2></div></header>
        <section className="reporting-card review-queue-list">
          {pending.length ? ledger(pending) : <EmptyState heading="No records need review" description="New submissions will appear here." action={{ href: ledgerLink('records', filters), label: 'View activity records' }} />}
        </section>
      </div>;
    }
    case 'documents': return <BillsDocumentsPage key={organisationSetup.name} role={role} organisation={organisationSetup.name} />;
    case 'evidence': if (role === 'Verifier') return <ReviewerWorkspace page={page} rows={engagementRows} filters={{ ...filters, site: '', source: '', scope: '', category: '', status: '', evidence: '' }} organisation={organisationSetup.name} setup={organisationSetup} audit={audit} calculationRun={props.calculationRun} stale={props.stale} />;
      return rows.some(row => row.evidence) ? <section className="reporting-card">
      <h2>{rows.length - missing.length} records with linked evidence</h2>
      {!!missing.length && <p>{missing.length} missing evidence · <a href={ledgerLink('records', { ...filters, evidence: 'missing' })}>Review</a></p>}
      <Status tone="info">Evidence is tracked by filename. File contents are not stored.</Status>
      {ledger(rows.filter(row => row.evidence))}</section> :
      <EmptyState heading="No evidence attached in this view" description="Open an activity record to review and link its supporting evidence."
        action={recordsAction} />;
    case 'reconciliation': return !rows.length ? <EmptyState heading="Nothing to reconcile" description="Add or find activity records before reconciling totals." action={recordsAction} /> : <section className="reporting-card"><h2>Scope reconciliation</h2>{completeness}
      <p className="metadata">{rows.filter(row => row.evidence && row.status !== 'Returned').length} matched · {rows.filter(row => !row.evidence && row.status !== 'Returned').length} outstanding · {rows.filter(row => row.status === 'Returned').length} unable to match.
      {rows.some(row => row.status === 'Returned') && <> <a href={ledgerLink('records', { ...filters, status: 'Returned' })}>Review unmatched records</a>.</>}</p>
      <div className="table-scroll" role="region" aria-label="Scope reconciliation" tabIndex={0}><table>
        <thead><tr><th scope="col">Scope</th><th scope="col" className="numeric">Records</th><th scope="col" className="numeric">tCO₂e</th></tr></thead>
        <tbody>{groupedRows(rows, filters, 'scope').map(group => <tr key={group.id}>
          <th scope="row"><a href={ledgerLink('records', { ...filters, scope: group.id })}>{group.label}</a></th><td className="numeric">{group.count}</td><td className="numeric">{ledgerNumber(group.total)}</td>
        </tr>)}</tbody><tfoot><tr><th scope="row">Ledger total</th><td className="numeric">{rows.length}</td><td className="numeric">{ledgerNumber(sumTonnes(rows, filters.basis))}</td></tr></tfoot>
      </table></div>
    </section>;
    case 'calculations': {
      const approvedForRun = yearRows.filter(row => row.status === 'Approved' && row.evidence);
      const calculationSources = ledgerSources.map(source => ({ source, approved: approvedForRun.filter(row => row.source === source.id), all: yearRows.filter(row => row.source === source.id) })).filter(item => item.all.length);
      const stepState = [true, approvedForRun.length > 0, !!props.runExists, unconfirmed.length === 0, closedYear];
      const stepLabels = ['Choose the year', 'Check what is ready', 'Run the calculation', 'Confirm warnings', 'Lock & report'];
      return <div className="calculation-page">
        <section className="reporting-card calculation-workflow"><div className="section-card-heading"><h2>Calculation workflow</h2><Status tone="info">Auditable run history</Status></div><ol>{stepLabels.map((label, index) => <li key={label} data-current={index === stepState.findIndex(done => !done)} data-complete={stepState[index]}><span>{stepState[index] ? '✓' : index + 1}</span><div><strong>{label}</strong></div></li>)}</ol></section>
        <section className="reporting-card calculation-config"><div className="section-card-heading"><h2>Calculation configuration</h2><Status tone={closedYear ? 'success' : 'info'}>{closedYear ? 'Final period' : 'Provisional period'}</Status></div><div className="calculation-config-fields"><SelectField label="Reporting period" value={filters.year} onChange={event => { window.location.hash = ledgerLink('calculations', { ...filters, year: Number(event.target.value), from: '', to: '' }); }}>{[...new Set(allRows.map(row => Number(row.date.slice(0, 4))))].sort((a, b) => b - a).map(year => <option key={year} value={year}>FY {year}</option>)}</SelectField><div className="calculation-standard"><span>GWP 100-year standard</span><strong>{props.calculationRun?.gwpSet ?? 'IPCC AR6 · default'}</strong></div><div className="calculation-config-summary"><strong>{yearRows.length}</strong><span>records in period</span><strong>{approvedForRun.length}</strong><span>approved and eligible</span></div></div>
          <div className="calculation-run-bar"><span>{approvedForRun.length ? `${approvedForRun.length} approved record(s) are ready to calculate.` : 'No approved records in this period yet.'}</span><Button disabled={!canReviewRecords(role) || closedYear || !yearRows.length || !!unconfirmed.length || !!unresolvedReturns.length || yearRows.some(row => row.status !== 'Approved' || !row.evidence)} onClick={props.runCalculation}>Run calculation for FY {filters.year}</Button></div>
        </section>
        <section className="reporting-card calculation-breakdown"><div className="section-card-heading"><h2>What will be calculated</h2></div><div className="calculation-source-grid">{calculationSources.map(({ source, approved: eligible, all }) => <article key={source.id}><div className="calculation-source-icon">{source.scope === 'scope1' ? '01' : source.scope === 'scope2' ? '02' : '03'}</div><div><strong>{source.name}</strong><small>{scopeName(source.scope)} · {source.category || source.origin}</small></div><Status tone={eligible.length ? 'success' : 'inactive'}>{eligible.length} approved</Status>{all.length !== eligible.length && <small className="calculation-excluded">{all.length - eligible.length} record(s) excluded until approved with evidence.</small>}</article>)}</div>{!!unconfirmed.length && <div className="calculation-warning"><div><strong>{unconfirmed.length} warning(s) need confirmation</strong><span>Confirm with a reason before running the calculation.</span></div><Button variant="secondary" disabled={!canReviewRecords(role) || closedYear} onClick={() => props.confirmWarnings(warnings.map(row => `${row.id}:${row.status}`))}>Confirm warnings</Button></div>}{!!unresolvedReturns.length && <div className="calculation-warning is-error">{unresolvedReturns.length} returned record(s) must be corrected and resubmitted.</div>}</section>
        {props.runExists && <section className="reporting-card calculation-latest"><div className="section-card-heading"><div><h2>Latest calculation</h2><p>{props.calculationRun?.id} · {props.calculationRun ? new Date(props.calculationRun.createdAt).toLocaleString() : ''}</p></div><Status tone={props.stale ? 'warning' : closedYear ? 'success' : 'info'}>{props.stale ? 'Stale' : closedYear ? 'Final' : 'Provisional'}</Status></div>{props.previousCalculation !== undefined && <p className="headline-value">{ledgerNumber(props.previousCalculation)} <span>tCO₂e</span></p>}{props.calculationRun && <dl className="reporting-record-detail"><div><dt>Revision</dt><dd>{props.calculationRun.revision}</dd></div><div><dt>Records</dt><dd>{props.calculationRun.recordCount}</dd></div><div><dt>Factor library</dt><dd>{props.calculationRun.factorLibrary} · {props.calculationRun.factorVersion}</dd></div><div><dt>GWP set</dt><dd>{props.calculationRun.gwpSet}</dd></div></dl>}<CompletenessLine state={props.stale ? 'Stale' : closedYear ? 'Final' : 'Provisional'} coverage={props.stale ? 'Records changed since this calculation revision' : 'Run matches the current reporting revision'} excluded={unresolvedReturns.length} action={recordsAction} /></section>}
      </div>;
    }
    case 'factors': return <FactorLibrary factorAvailable={props.factorAvailable} factorRequested={props.factorRequested}
      restoreFactor={props.restoreFactor} scenario={props.scenario} canPublish={canReviewRecords(role)} />;
    case 'queries': return <ReviewerWorkspace page={page} actor={role === 'Verifier' ? 'Verifier' : role === 'Reviewer' ? 'Reviewer' : 'Tenant Admin'} rows={engagementRows} filters={{ ...filters, site: '', source: '', scope: '', category: '', status: '', evidence: '' }} organisation={organisationSetup.name} setup={organisationSetup} audit={audit} calculationRun={props.calculationRun} stale={props.stale} />;
    case 'close': {
      const isClosed = closed.includes(filters.year);
      const draftCount = yearRows.filter(row => row.status === 'Draft').length;
      const waitingCount = yearRows.filter(row => row.status === 'Awaiting review' || row.status === 'Estimated').length;
      const returnedCount = yearRows.filter(row => row.status === 'Returned').length;
      const approvedCount = yearRows.filter(row => row.status === 'Approved').length;
      const closeChecks = [
        { label: 'No draft records', detail: draftCount ? `${draftCount} draft record(s) remain.` : '', ready: draftCount === 0 },
        { label: 'Every submitted record reviewed', detail: waitingCount ? `${waitingCount} record(s) are awaiting review.` : '', ready: waitingCount === 0 },
        { label: 'No records returned for correction', detail: returnedCount ? `${returnedCount} record(s) returned and not yet resubmitted.` : '', ready: returnedCount === 0, href: ledgerLink('records', { ...filters, status: 'Returned' }), action: 'Open returned' },
        { label: 'At least one approved record', detail: `${approvedCount} approved record(s).`, ready: approvedCount > 0, href: ledgerLink('review', filters), action: 'Review queue' },
        { label: 'Calculation run is up to date', detail: props.stale ? 'Records changed since the latest calculation.' : props.runExists ? 'Latest run matches current records.' : 'No calculation run yet.', ready: !!props.runExists && !props.stale, href: ledgerLink('calculations', filters), action: 'Run calculation' },
        { label: 'No blocked calculations', detail: blockers.length ? `${blockers.length} record blocker(s) remain.` : '', ready: blockers.length === 0 },
        { label: 'Every warning confirmed with a reason', detail: unconfirmed.length ? `${unconfirmed.length} warning(s) need confirmation.` : '', ready: unconfirmed.length === 0, href: ledgerLink('calculations', filters), action: 'Review warnings' },
      ];
      const readyToClose = closeChecks.every(check => check.ready) && !!yearRows.length;
      return <div className="period-close-page"><section className="reporting-card period-select-card"><SelectField label="Reporting period" value={filters.year} onChange={event => { window.location.hash = ledgerLink('close', { ...filters, year: Number(event.target.value), from: '', to: '' }); }}>{[...new Set(allRows.map(row => Number(row.date.slice(0, 4))))].sort((a, b) => b - a).map(year => <option key={year} value={year}>FY {year}</option>)}</SelectField></section>
        <section className="reporting-card period-close-card"><div className="section-card-heading"><div><h2>FY {filters.year}</h2></div><Status tone={isClosed ? 'success' : readyToClose ? 'info' : 'warning'}>{isClosed ? 'Closed' : 'Open'}</Status></div>
          <ul className="period-close-checks">{closeChecks.map(check => <li key={check.label} data-ready={check.ready}><span className="period-check-icon" aria-hidden="true">{check.ready ? '✓' : '×'}</span><div><strong>{check.label}</strong>{check.detail && <small>{check.detail}</small>}</div>{!check.ready && check.href && <ActionLink variant="secondary" href={check.href}>{check.action}</ActionLink>}</li>)}</ul>
          {isClosed ? <div className="period-close-actions"><Button variant="secondary" disabled={!canReviewRecords(role)} onClick={() => props.reopenPeriod(filters.year)}>Reopen period</Button></div> : confirmingClose ? <div className="confirmation-panel" role="group" aria-label="Confirm period close"><p><strong>Close FY {filters.year}?</strong> Record edits and filings for this period will be locked.</p><Button onClick={() => { closePeriod(filters.year); setConfirmingClose(false); }}>Confirm close</Button><Button variant="tertiary" onClick={() => setConfirmingClose(false)}>Cancel</Button></div> : <div className="period-close-actions"><Button disabled={!canReviewRecords(role) || !readyToClose} onClick={() => setConfirmingClose(true)}>Lock period</Button><ActionLink variant="secondary" href={ledgerLink('filings', filters)}>Open report</ActionLink></div>}
          <details className="period-audit"><summary>Session audit history</summary>{audit.filter(event => event.year === filters.year).length ? <ul>{audit.filter(event => event.year === filters.year).map(event => <li key={event.id}>{event.record} · {event.action} · {new Date(event.createdAt).toLocaleString()} · <code>{event.signature}</code></li>)}</ul> : <p>No audit events recorded for this period.</p>}</details>
        </section>
      </div>;
    }
    case 'filings': {
      if (role === 'Verifier') return <ReportingPackageFlow role={role} organisation={organisationSetup.name} year={filters.year} rows={engagementRows} basis={filters.basis} calculationId={props.calculationRun?.id} calculationReady={!!props.calculationRun} periodClosed={closed.includes(filters.year)} stale={props.stale} />;
      if (role === 'Reviewer') return <ReviewerPeriodReport rows={rows} filters={filters} organisation={organisationSetup.name} closed={closed.includes(filters.year)} />;
      return <div className="filings-page">
        {role === 'Tenant Admin' && <ReportingPackageFlow role={role} organisation={organisationSetup.name} year={filters.year} rows={yearRows} basis={filters.basis} calculationId={props.calculationRun?.id} calculationReady={!!props.calculationRun} periodClosed={closed.includes(filters.year)} stale={props.stale} />}
        {role === 'Tenant Admin' && <ReviewerPeriodReport
          rows={yearRows}
          filters={{ ...filters, scope: '', from: '', to: '', site: '', source: '', category: '', status: '', evidence: '' }}
          organisation={organisationSetup.name}
          closed={closed.includes(filters.year)}
          downloadLabel="Download PDF"
        />}
      </div>;
    }
    case 'setup': return <SetupChecklist setup={organisationSetup} />;
    case 'organisation': {
      const isNew = new URLSearchParams(window.location.hash.split('?')[1]).get('new') === '1';
      return <OrganisationSetup key={isNew ? 'new-organisation' : 'active-organisation'}
        setup={isNew ? props.newOrganisationSetup : organisationSetup}
        onSave={isNew ? props.saveNewOrganisationSetup : saveOrganisationSetup}
        onStart={isNew ? props.startNewOrganisationSetup : undefined} isNew={isNew} canEdit={role === 'Tenant Admin'} records={allRows} />;
    }
    case 'periods': return <ReportingPeriods filters={filters} allRows={allRows} closed={closed} showChecklist={role === 'Tenant Admin'} setup={organisationSetup} onSave={saveOrganisationSetup} />;
    case 'people': return <div className="people-page">
      <section className="reporting-card people-summary" aria-label="People summary">
        <div><strong>{organisationSetup.people.length}</strong><span>people</span></div>
        <div><strong>{organisationSetup.people.filter(person => person.status === 'Active').length}</strong><span>active</span></div>
        <div><strong>{organisationSetup.people.filter(person => person.status === 'Invited').length}</strong><span>invitations pending</span></div>
        <ActionLink href="#organisation?step=people" variant="primary">Manage people and roles</ActionLink>
      </section>
      <section className="reporting-card people-directory" aria-labelledby="people-directory-title">
        <div className="section-card-heading"><h3 id="people-directory-title">Workspace access</h3><Status tone="info">{organisationSetup.people.length} members</Status></div>
        {organisationSetup.people.length ? <div className="table-scroll" role="region" aria-label="People with workspace access" tabIndex={0}><table><thead><tr><th scope="col">Name</th><th scope="col">Email</th><th scope="col">Role</th><th scope="col">Access status</th></tr></thead><tbody>{organisationSetup.people.map(person => <tr key={person.id}><th scope="row">{person.name}</th><td>{person.email}</td><td>{person.role}</td><td><Status tone={person.status === 'Active' ? 'success' : 'warning'}>{person.status === 'Active' ? 'Active' : 'Invitation pending'}</Status></td></tr>)}</tbody></table></div> : <EmptyState heading="No people added yet" description="Add team members and choose their workspace roles in Organisation setup." action={{ href: '#organisation?step=people', label: 'Add people' }} />}
      </section>
    </div>;
    default: return null;
  }
}
