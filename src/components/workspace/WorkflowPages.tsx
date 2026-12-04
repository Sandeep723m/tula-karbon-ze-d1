import { useState, type ChangeEvent } from 'react';
import {
  downloadLedger, isDemoDate, ledgerLink, ledgerNumber, ledgerScopes, ledgerSites, ledgerSources, scopeName,
  siteFor, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters, type LedgerStatus,
} from '../../data/demoLedger';
import { missingFactorExample, type ApprovalScenario } from '../../data/approvalScenarios';
import { REPORTING_YEARS } from '../../data/emissionsData';
import { ActionLink, Button, SelectField, Status } from './Controls';
import { CompletenessLine, EmptyInventory, EmptyState, LedgerCompleteness, reportingRows } from './ReportingState';
import { AddRecord } from './Records';
import type { Page } from './navigation';
import type { DemoCalculationRun, DemoFilingSubmission, DemoQaCheck, DemoAuditEvent, DemoVerifierQuery } from '../../data/demoBackend';

export type DemoRole = 'Reviewer' | 'Verifier';
export type DemoAudit = DemoAuditEvent;
export type DemoQuery = DemoVerifierQuery;
type Props = {
  scenario: ApprovalScenario; stale: boolean; runExists: boolean; previousCalculation?: number;
  calculationRun?: DemoCalculationRun;
  factorRequested: boolean; factorAvailable: boolean; requestFactor: () => void; restoreFactor: () => void;
  confirmedWarnings: string[]; confirmWarnings: (ids: string[]) => void; runCalculation: () => void;
  page: Page; rows: DemoRecord[]; allRows: DemoRecord[]; filters: LedgerFilters;
  role: DemoRole; setRole: (role: DemoRole) => void;
  append: (rows: Omit<DemoRecord, 'id' | 'run'>[]) => boolean;
  changeStatus: (id: string, status: LedgerStatus) => void;
  evidence: (id: string) => void;
  closed: number[]; closePeriod: (year: number) => void; audit: DemoAudit[];
  queries: DemoQuery[]; addQuery: (record: string, question: string) => void; answerQuery: (id: number, response: string) => void;
  filings: DemoFilingSubmission[]; submitFiling: () => void;
  qaChecks: DemoQaCheck[]; toggleQaCheck: (id: DemoQaCheck['id']) => void;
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

function InventoryBreakdown({ rows, filters, mode }: { rows: DemoRecord[]; filters: LedgerFilters; mode: 'site' | 'source' }) {
  const groups = groupedRows(rows, filters, mode);
  const categoryRows = groupedRows(rows, filters, 'category');
  return <section className="reporting-card">
    <h2>{mode === 'site' ? 'Facility emissions' : 'Emissions by source'}</h2>
    <p className="metadata">Filtered inventory · tCO₂e</p>
    {mode === 'source' && !!categoryRows.length && <ul className="reporting-drill-links">{categoryRows.map(group => <li key={group.id}>
      <a href={ledgerLink('sites', { ...filters, scope: 'scope3', category: group.id })}>{group.label}</a> · {ledgerNumber(group.total)} tCO₂e
    </li>)}</ul>}
    {!!groups.length ? <div className="table-scroll" role="region" aria-label="Emissions by group" tabIndex={0}><table>
      <thead><tr><th scope="col">{mode === 'site' ? 'Facility' : 'Source'}</th><th scope="col" className="numeric">Records</th><th scope="col" className="numeric">tCO₂e</th></tr></thead>
      <tbody>{groups.map(group => <tr key={group.id}><th scope="row"><a href={ledgerLink('records', { ...filters, [mode]: group.id })}>{group.label}</a></th>
        <td className="numeric">{group.count}</td><td className="numeric">{ledgerNumber(group.total)}</td></tr>)}</tbody>
    </table></div> : <p>No groups match these filters.</p>}
  </section>;
}

function recordTone(status: LedgerStatus) {
  return status === 'Approved' ? 'success' : status === 'Returned' ? 'error' : status === 'Draft' ? 'inactive' : 'warning';
}

function LedgerTable({ rows, filters, role, closed, changeStatus, evidence, audit, queries }: Pick<Props, 'rows' | 'filters' | 'role' | 'closed' | 'changeStatus' | 'evidence' | 'audit' | 'queries'>) {
  const [shown, setShown] = useState(25);
  const ordered = [...rows].sort((a, b) => b.date.localeCompare(a.date));
  return !ordered.length ? <p>No matching records.</p> : <>
    <div className="table-scroll" role="region" aria-label="Filtered activity records" tabIndex={0}>
      <table className="reporting-ledger"><thead><tr>
        <th scope="col">Record</th><th scope="col">Date</th><th scope="col">Facility · Source</th>
        <th scope="col">Scope</th><th scope="col" className="numeric">tCO₂e</th><th scope="col">Evidence</th><th scope="col">Status</th>
      </tr></thead>
      <tbody>{ordered.slice(0, shown).map(row => {
        const source = sourceFor(row);
        const tonnes = tonnesFor(row, filters.basis);
        const readOnly = role === 'Verifier' || closed.includes(Number(row.date.slice(0, 4)));
        return <tr key={row.id}>
          <th scope="row"><details>
            <summary>{row.id}</summary>
            <dl className="reporting-record-detail">
              <div><dt>Calculation run</dt><dd>{row.run}</dd></div>
              <div><dt>Demo factor</dt><dd>{source.factor} · v1</dd></div>
              <div><dt>Calculation method</dt><dd>{row.method}</dd></div>
              <div><dt>Carbon origin</dt><dd>{source.origin}</dd></div>
              <div><dt>Calorific value</dt><dd>{row.confirmation?.calorific ?? 'Unavailable'}</dd></div>
              {row.confirmation && <div><dt>Demo confirmation</dt><dd>{row.confirmation.source} · {row.confirmation.confirmedBy} · {row.confirmation.confirmedAt}</dd></div>}
              <div><dt>GWP set</dt><dd>Unavailable</dd></div>
              {row.biogenicMemo !== undefined && <div><dt>Biogenic memo · tCO₂</dt><dd>{ledgerNumber(row.biogenicMemo)}</dd></div>}
            </dl>
            {audit.some(event => event.record === row.id) && <ul className="record-history" aria-label="Session approval history">
              {audit.filter(event => event.record === row.id).map((event, index) => <li key={index}>{event.action}</li>)}
            </ul>}
            {queries.some(query => query.record === row.id && !query.response) && <p className="metadata">Open verifier query</p>}
            {!readOnly && <div className="reporting-action-row">
              {!row.evidence && <Button variant="secondary" onClick={() => evidence(row.id)}>Mark demo evidence available</Button>}
              {row.evidence && row.status !== 'Approved' && row.status !== 'Awaiting review' &&
                <Button variant="secondary" onClick={() => changeStatus(row.id, 'Awaiting review')}>Submit for review</Button>}
              {row.status === 'Awaiting review' && row.evidence &&
                <Button variant="secondary" onClick={() => changeStatus(row.id, 'Approved')}>Approve demo record</Button>}
              {row.status === 'Awaiting review' && <Button variant="tertiary" onClick={() => changeStatus(row.id, 'Returned')}>Return for correction</Button>}
            </div>}
          </details></th>
          <td>{row.date}</td><td>{siteFor(row).name}<span className="metadata table-note">{source.name}</span></td>
          <td>{scopeName(source.scope)}{source.category && <span className="metadata table-note">{source.category}</span>}</td>
          <td className="numeric">{tonnes === undefined ? 'Unavailable' : ledgerNumber(tonnes)}</td>
          <td>{row.evidence ? 'Demo linked' : 'Missing'}</td><td><Status tone={recordTone(row.status)}>{row.status}</Status></td>
        </tr>;
      })}</tbody>
      <tfoot><tr><th scope="row" colSpan={4}>Reportable total</th><td className="numeric">{ledgerNumber(sumTonnes(reportingRows(rows, filters.basis), filters.basis))}</td><td colSpan={2} /></tr></tfoot>
      </table>
    </div>
    <div className="reporting-action-row"><p className="metadata">Showing {Math.min(shown, ordered.length)} of {ordered.length} records</p>
      {shown < ordered.length && <Button variant="secondary" onClick={() => setShown(shown + 25)}>Show more records</Button>}
    </div>
  </>;
}

const fuelFactor = .000209;
type DraftRecord = Omit<DemoRecord, 'id' | 'run'>;
function ImportRecords({ append, role, closed }: Pick<Props, 'append' | 'role' | 'closed'>) {
  const [text, setText] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<DraftRecord[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  async function readFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = '';
    setLoading(true); setPreview([]); setErrors([]); setNotice('');
    try {
      if (file.size > 250000) throw new Error('File exceeds 250 KB.');
      setText(await file.text());
    } catch (error) { setErrors([error instanceof Error ? error.message : 'File could not be read.']); }
    finally { setLoading(false); }
  }

  function validate() {
    const lines = text.trim().split(/\r?\n/);
    if (lines.shift()?.trim() !== 'date,facility,quantity_kg') {
      setErrors(['Use the header date,facility,quantity_kg.']); setPreview([]); return;
    }
    if (lines.length === 0 || lines.length > 500) {
      setErrors(['Preview supports 1 to 500 rows.']); setPreview([]); return;
    }
    const valid: DraftRecord[] = [];
    const issues: string[] = [];
    lines.forEach((line, index) => {
      const [date, site, quantity, ...extra] = line.split(',').map(value => value.trim());
      const tonnes = Math.round(Number(quantity) * fuelFactor * 1000) / 1000;
      if (extra.length || !isDemoDate(date) || !ledgerSites.some(facility => facility.id === site) ||
        !Number.isFinite(tonnes) || tonnes <= 0 || !Number.isSafeInteger(Math.round(tonnes * 1000)) || Number(quantity) > 1e9 ||
        closed.includes(Number(date.slice(0, 4)))) {
        issues.push(`Row ${index + 2} has an invalid date, facility, quantity, or closed period.`);
        return;
      }
      valid.push({ date, site: site as DemoRecord['site'], source: 'fuel', location: tonnes,
        status: 'Draft', evidence: false, method: 'Activity-based' });
    });
    setPreview(valid); setErrors(issues); setNotice('');
  }

  return <details className="reporting-import" open={new URLSearchParams(window.location.hash.split('?')[1]).has('import') || undefined}><summary>Import activity data</summary>
    {role === 'Verifier' ? <p><Status tone="info">Permission denied in the verifier demo role</Status></p> :
      <div className="reporting-import-content">
        <p>Import demo fuel activity. Use <code>date,facility,quantity_kg</code> with facility codes <code>south</code> or <code>west</code>. Calculated values use the illustrative fuel factor.</p>
        <label className="control">Choose CSV<input type="file" accept=".csv,text/csv" onChange={readFile} /></label>
        {loading && <p role="status">Reading file…</p>}
        <label className="control">CSV content<textarea rows={5} value={text} onChange={event => { setText(event.target.value); setPreview([]); setErrors([]); setNotice(''); }} placeholder={'date,facility,quantity_kg\n2026-01-08,south,1000'} /></label>
        <Button variant="secondary" onClick={validate} disabled={!text.trim() || loading}>Validate and preview</Button>
        {!!errors.length && <ul role="alert">{errors.slice(0, 15).map(error => <li key={error}>{error}</li>)}</ul>}
        {!!preview.length && <div className="table-scroll" role="region" aria-label="Preview results" tabIndex={0}><table>
          <thead><tr><th scope="col">Date</th><th scope="col">Facility</th><th scope="col" className="numeric">Draft tCO₂e</th></tr></thead>
          <tbody>{preview.map((row, index) => <tr key={index}><th scope="row">{row.date}</th><td>{siteFor({ ...row, id: '', run: '' }).name}</td><td className="numeric">{ledgerNumber(row.location)}</td></tr>)}</tbody>
        </table></div>}
        {!!preview.length && <Button disabled={!!errors.length} onClick={() => {
          if (append(preview)) { setNotice(`${preview.length} drafts added to the local ledger.`); setPreview([]); setText(''); }
          else setNotice('Drafts could not be added in this role or period.');
        }}>Add drafts to ledger</Button>}
        <p role="status">{notice}</p>
      </div>}
  </details>;
}

function VerifierQueries({ rows, role, queries, addQuery, answerQuery }: Pick<Props, 'rows' | 'role' | 'queries' | 'addQuery' | 'answerQuery'>) {
  const [record, setRecord] = useState('');
  const [question, setQuestion] = useState('');
  const visible = queries.filter(query => rows.some(row => row.id === query.record));

  return <section className="reporting-card">
    <h2>Record queries</h2>
    <p>Verifiers can raise questions about filtered demo records. Reviewers own the response.</p>
    {role === 'Verifier' && rows.length > 0 && <form className="reporting-import-content" onSubmit={event => {
      event.preventDefault();
      if (!rows.some(row => row.id === record) || !question.trim()) return;
      addQuery(record, question.trim());
      setQuestion('');
    }}>
      <SelectField label="Record for query" value={record} required onChange={event => setRecord(event.target.value)}>
        <option value="">Select a record</option>
        {rows.map(row => <option key={row.id} value={row.id}>{row.id} · {sourceFor(row).name}</option>)}
      </SelectField>
      <label className="control">Question<textarea value={question} rows={3} maxLength={600} required onChange={event => setQuestion(event.target.value)} /></label>
      <Button type="submit">Add demo query</Button>
    </form>}
    {visible.length ? visible.map(query => <details key={query.id}>
      <summary>{query.record} · {query.response ? 'Answered' : 'Open'}</summary>
      <p>{query.question}</p>
      {query.response && <p>Reviewer response · {query.response}</p>}
      {!query.response && role === 'Reviewer' && <form className="reporting-import-content" onSubmit={event => {
        event.preventDefault();
        const response = String(new FormData(event.currentTarget).get('response') ?? '').trim();
        if (response) answerQuery(query.id, response);
      }}>
        <label className="control">Reviewer response<textarea name="response" rows={3} maxLength={600} required /></label>
        <Button type="submit" variant="secondary">Answer query</Button>
      </form>}
    </details>) : <p>No verifier queries match these filters.</p>}
  </section>;
}

export function WorkflowPages(props: Props) {
  const { page, rows, allRows, filters, role, setRole, closed, closePeriod, audit, append } = props;
  const warnings = allRows.filter(row => row.date.startsWith(String(filters.year)) && (row.status === 'Estimated' || row.status === 'Awaiting review'));
  const unconfirmed = warnings.filter(row => !props.confirmedWarnings.includes(`${row.id}:${row.status}`));
  const unresolvedReturns = allRows.filter(row => row.date.startsWith(String(filters.year)) && row.status === 'Returned');
  const [entryYear, setEntryYear] = useState(filters.year);
  const [confirmedExport, setConfirmedExport] = useState('');
  const included = reportingRows(rows, filters.basis);
  const approved = included.filter(row => row.status === 'Approved');
  const excluded = rows.filter(row => !included.includes(row));
  const closedYear = closed.includes(filters.year);
  const closedView = closedYear && rows.every(row => row.date.startsWith(String(filters.year)));
  const exportFinal = closedView && rows.length === approved.length;
  const exportKey = JSON.stringify([filters, approved.map(row => row.id), excluded.map(row => row.id)]);
  const pending = rows.filter(row => row.status === 'Awaiting review');
  const missing = rows.filter(row => !row.evidence);
  const estimated = rows.filter(row => row.status === 'Estimated');
  const yearRows = allRows.filter(row => row.date.startsWith(String(filters.year)));
  const openQueryRecords = new Set(props.queries.filter(query => !query.response).map(query => query.record));
  const blockers = yearRows.filter(row => row.status !== 'Approved' || !row.evidence || openQueryRecords.has(row.id));
  const calculationBlocker = !props.calculationRun || props.stale;
  const readonly = role === 'Verifier' || closedYear;
  const empty = <EmptyInventory allRows={allRows} filters={filters} page={page} />;
  const completeness = <LedgerCompleteness rows={rows} included={included} filters={filters} closed={closedView} stale={props.stale} fixtureCoverage={props.scenario !== 'standard'} />;
  const recordsAction = { href: ledgerLink('records', filters), label: 'View activity records' };
  const ledger = (subset: DemoRecord[]) => <LedgerTable {...props} rows={subset} key={JSON.stringify(filters)} />;

  switch (page) {
    case 'sites': case 'sources': return <>
      <InventoryBreakdown rows={rows} filters={filters} mode={page === 'sites' ? 'site' : 'source'} />
      {page === 'sites' && <details className="reporting-card">
        <summary>Reporting roster and calculation freshness</summary>
        <p className="metadata">Coverage is calculated from the selected reporting context. Each facility shows whether it has a record and whether that record is included in the current inventory.</p>
        <ul>{ledgerSites.filter(site => !filters.organisation || site.organisation === filters.organisation).map(site => {
          const facilityRows = rows.filter(row => row.site === site.id);
          return <li key={site.id}>{site.name} · {facilityRows.length ? `${facilityRows.length} records` : 'Outstanding'} · {facilityRows.some(row => row.status === 'Approved' && row.evidence) ? 'Evidence-ready' : 'Needs review'}</li>;
        })}</ul>
      </details>}
    </>;
    case 'add-record': return <>
      <SelectField label="Record reporting year" value={entryYear} onChange={event => setEntryYear(Number(event.target.value))}>
        {REPORTING_YEARS.map(year => <option key={year} value={year}>FY {year}</option>)}
      </SelectField>
      {role === 'Verifier' || closed.includes(entryYear) ?
        <section className="reporting-card"><Status tone="info">Record entry is read-only for this role or closed period</Status></section> :
        <AddRecord key={entryYear} year={entryYear} factorAvailable={props.factorAvailable}
          factorRequested={props.factorRequested} requestFactor={props.requestFactor} onSubmit={(tonnes, confirmation) => append([{ date: `${entryYear}-01-08`, site: 'south', source: 'fuel',
          location: Math.round(tonnes * 1000) / 1000, confirmation, status: 'Awaiting review', evidence: false, method: 'Activity-based' }])} />}
    </>;
    case 'records': return <section className="reporting-card">
      <div className="reporting-action-row"><h2>{rows.length} activity records</h2>
        <Button variant="secondary" disabled={!rows.length} onClick={() => downloadLedger(rows, filters)}>Export filtered CSV</Button>
        {!readonly && <ActionLink variant="primary" href={ledgerLink('add-record', filters)}>Add a record</ActionLink>}
      </div>
      <ImportRecords {...props} />{rows.length ? <><div className="reporting-kpis compact">
        <div><span>Reportable inventory · tCO₂e</span><strong>{included.length ? ledgerNumber(sumTonnes(included, filters.basis)) : 'Unavailable'}</strong></div>
        <div><span>Approved · tCO₂e</span><strong>{ledgerNumber(sumTonnes(approved, filters.basis))}</strong></div>
      </div>{completeness}{ledger(rows)}</> : empty}
    </section>;
    case 'quality': return !rows.length ? <EmptyState heading="Nothing to assess" description="Add activity records or broaden the filters to assess data quality." action={recordsAction} /> : <section className="reporting-card">
      <h2>Inventory checks</h2>{completeness}<div className="reporting-kpis compact">
        <div><span>Missing evidence</span><strong>{missing.length}</strong><a href={ledgerLink('records', { ...filters, evidence: 'missing' })}>View records</a></div>
        <div><span>Estimated</span><strong>{estimated.length}</strong><a href={ledgerLink('records', { ...filters, status: 'Estimated' })}>View records</a></div>
        <div><span>Period blockers · FY {filters.year}</span><strong>{blockers.length}</strong><a href={ledgerLink('close', filters)}>Review period close</a></div>
      </div>
      <p className="metadata">{props.scenario === 'partial' ? 'Checks cover only the sample records received so far.' : 'Checks cover the selected sample records.'}</p>
    </section>;
    case 'review': return <section className="reporting-card"><h2>{pending.length} awaiting review</h2>
      <p>Approval requires evidence. Expand a record to review its details.</p>{ledger(pending)}</section>;
    case 'documents': case 'evidence': return rows.some(row => row.evidence) ? <section className="reporting-card">
      <h2>{rows.length - missing.length} records with linked demo evidence</h2>
      {!!missing.length && <p>{missing.length} records are missing evidence. <a href={ledgerLink('records', { ...filters, evidence: 'missing' })}>Review missing evidence</a>.</p>}
      <p>Evidence availability is tracked on the record. Original bills and attachments require a connected document service.</p>
      {ledger(rows.filter(row => row.evidence))}</section> :
      <EmptyState heading="No evidence attached in this view" description="Open an activity record to review and link its supporting evidence."
        action={recordsAction} />;
    case 'reconciliation': return !rows.length ? <EmptyState heading="Nothing to reconcile" description="Add or find activity records before reconciling totals." action={recordsAction} /> : <section className="reporting-card"><h2>Scope reconciliation</h2>{completeness}
      <p className="metadata">{rows.filter(row => row.evidence && row.status !== 'Returned').length} matched · {rows.filter(row => !row.evidence && row.status !== 'Returned').length} outstanding · {rows.filter(row => row.status === 'Returned').length} unable to match in the sample.
      {rows.some(row => row.status === 'Returned') && <> <a href={ledgerLink('records', { ...filters, status: 'Returned' })}>Review unmatched records</a>.</>}</p>
      <div className="table-scroll" role="region" aria-label="Scope reconciliation" tabIndex={0}><table>
        <thead><tr><th scope="col">Scope</th><th scope="col" className="numeric">Records</th><th scope="col" className="numeric">tCO₂e</th></tr></thead>
        <tbody>{groupedRows(rows, filters, 'scope').map(group => <tr key={group.id}>
          <th scope="row"><a href={ledgerLink('records', { ...filters, scope: group.id })}>{group.label}</a></th><td className="numeric">{group.count}</td><td className="numeric">{ledgerNumber(group.total)}</td>
        </tr>)}</tbody><tfoot><tr><th scope="row">Ledger total</th><td className="numeric">{rows.length}</td><td className="numeric">{ledgerNumber(sumTonnes(rows, filters.basis))}</td></tr></tfoot>
      </table></div>
    </section>;
    case 'calculations': return <section className="reporting-card">
      <h2>Calculation runs</h2>
      <>
          {props.runExists ? <>
            {props.previousCalculation !== undefined && <p className="headline-value">
              {ledgerNumber(props.previousCalculation)} <span>tCO₂e · Latest run</span>
            </p>}
            {props.calculationRun && <dl className="reporting-record-detail">
              <div><dt>Run ID</dt><dd>{props.calculationRun.id}</dd></div><div><dt>Created</dt><dd>{new Date(props.calculationRun.createdAt).toLocaleString()}</dd></div>
              <div><dt>Revision</dt><dd>{props.calculationRun.revision}</dd></div><div><dt>Records</dt><dd>{props.calculationRun.recordCount}</dd></div>
              <div><dt>Factor library</dt><dd>{props.calculationRun.factorLibrary} · {props.calculationRun.factorVersion}</dd></div><div><dt>GWP set</dt><dd>{props.calculationRun.gwpSet}</dd></div>
            </dl>}
            <CompletenessLine state={props.stale ? 'Stale' : closedYear ? 'Final' : 'Provisional'}
            coverage={props.stale ? 'Records changed since this calculation revision' : 'Run matches the current reporting revision'}
            excluded={unresolvedReturns.length} action={recordsAction} /></> :
            <EmptyState heading="Calculations have not run for this reporting context" description="Review records and resolve warnings before running the durable demo calculation."
              action={recordsAction} />}
          {!!unconfirmed.length && <div>
            <Status tone="warning">{unconfirmed.length} warnings need confirming</Status>
            <ul>{unconfirmed.map(row => <li key={row.id}>{row.id} · {row.status}</li>)}</ul>
            <Button variant="secondary" disabled={readonly} onClick={() => props.confirmWarnings(warnings.map(row => `${row.id}:${row.status}`))}>
              Confirm sample warnings
            </Button>
          </div>}
          {!!unresolvedReturns.length && <p><Status tone="error">Blocked</Status> Resolve {unresolvedReturns.length} returned records to run calculations.</p>}
          <Button disabled={readonly || !yearRows.length || !!unconfirmed.length || !!unresolvedReturns.length}
            onClick={props.runCalculation}>Run calculations</Button>
        </>
      {rows.length > 0 && ledger(rows)}
    </section>;
    case 'factors': return <section className="reporting-card"><h2>Verified factor references</h2>
      {props.factorAvailable ? <Status tone="success">Sample Boiler 2 factor available</Status> :
        <><Status tone="warning">{props.scenario === 'day-one' ? 'Factor library not pinned' : 'Missing sample factor for Boiler 2'}</Status>
          <p>{missingFactorExample.library} · {missingFactorExample.period} · {missingFactorExample.reason}</p></>}
      {props.factorRequested && !props.factorAvailable && <p><Button variant="secondary" disabled={role === 'Verifier'} onClick={props.restoreFactor}>
        Publish sample factor
      </Button></p>}
      {props.factorAvailable && <ActionLink href="#add-record">Return to record entry</ActionLink>}
      <div className="table-scroll" role="region" aria-label="Verified demo factors" tabIndex={0}><table><thead><tr><th scope="col">Factor</th><th scope="col">Source</th><th scope="col">Version</th><th scope="col">GWP set</th><th scope="col">Origin</th><th scope="col">Verification</th></tr></thead>
        <tbody>{ledgerSources.map(source => <tr key={source.id}><th scope="row"><code>{source.factor}</code></th><td>{source.name}</td><td>{props.factorAvailable ? 'v2' : 'v1'}</td><td>AR6 GWP100</td><td>{source.origin}</td><td><Status tone={props.factorAvailable ? 'success' : 'warning'}>{props.factorAvailable ? 'Verified demo' : 'Pinned demo'}</Status></td></tr>)}</tbody></table></div>
      <p className="metadata">Factor library version, GWP set and verification state are durable in this demo workspace.</p>
    </section>;
    case 'queries': return <VerifierQueries {...props} key={JSON.stringify(filters)} />;
    case 'close': return <section className="reporting-card"><h2>FY {filters.year} period close</h2>
      <p>{closed.includes(filters.year) ? 'Period closed in this demo workspace.' : `${blockers.length + Number(calculationBlocker)} blockers require attention before close.`}</p>
      <p className="metadata">Closure checks the full demo reporting year, including records outside the current filters.</p>
      <Button disabled={role === 'Verifier' || blockers.length > 0 || calculationBlocker || !yearRows.length || closed.includes(filters.year)}
        onClick={() => closePeriod(filters.year)}>Close demo period</Button>
      <ActionLink href={ledgerLink('records', { ...filters, from: '', to: '', organisation: '', site: '', source: '', scope: '', category: '', status: '', evidence: '', method: '' })}>View full year ledger</ActionLink>
      {(!!blockers.length || calculationBlocker) && <details><summary>Blocking records and reasons</summary><ul>
        {calculationBlocker && <li>{props.stale ? 'Calculation is stale after a record revision' : 'No calculation has run for this reporting year'}</li>}
        {blockers.map(row => <li key={row.id}>{row.id} · {[
          row.status !== 'Approved' && row.status,
          !row.evidence && 'Missing evidence',
          openQueryRecords.has(row.id) && 'Open verifier query',
        ].filter(Boolean).join(' · ')}</li>)}
      </ul></details>}
      <h3>Session audit history</h3>
      {audit.filter(event => event.year === filters.year).length ? <ul>{audit.filter(event => event.year === filters.year).map(event => <li key={event.id}>{event.record} · {event.action} · {new Date(event.createdAt).toLocaleString()} · <code>{event.signature}</code></li>)}</ul> : <p>No audit events recorded for this period.</p>}
    </section>;
    case 'filings': return !approved.length ?
      <EmptyState heading="No approved records to export" description="Review activity records to find items awaiting approval or a calculated result."
        action={recordsAction} /> :
      <section className="reporting-card">
        <h2>Approved inventory export</h2>
        <p>{approved.length} approved records · {ledgerNumber(sumTonnes(approved, filters.basis))} tCO₂e under the current filters.</p>
        <CompletenessLine coverage={`${approved.length} of ${rows.length} selected records are approved and reportable`}
          excluded={rows.length - approved.length} state={props.stale ? 'Stale' : exportFinal ? 'Final' : 'Provisional'} action={recordsAction} />
        {!exportFinal && <label>
          <input type="checkbox" checked={confirmedExport === exportKey}
            onChange={event => setConfirmedExport(event.target.checked ? exportKey : '')} />
          I understand this export is provisional.
        </label>}
        <div className="reporting-action-row">
          <Button disabled={!exportFinal && confirmedExport !== exportKey}
            onClick={() => downloadLedger(approved, filters, true, excluded, exportFinal ? 'Final' : 'Provisional')}>Export approved demo CSV</Button>
          <Button variant="secondary" disabled={!exportFinal || props.stale || !props.runExists || role === 'Verifier'} onClick={props.submitFiling}>Submit approved demo filing</Button>
        </div>
        {props.filings.filter(filing => filing.year === filters.year).length > 0 && <ul className="record-history">{props.filings.filter(filing => filing.year === filters.year).map(filing => <li key={filing.id}>{filing.id} · {filing.state} · {new Date(filing.createdAt).toLocaleString()} · run {filing.runId}</li>)}</ul>}
        <p className="metadata">Submissions are durable dummy-backend receipts for client workflow testing; they do not send a regulatory filing.</p>
      </section>;
    case 'organisation': return <section className="reporting-card"><h2>Demo organisation boundary</h2>
      <ul>{ledgerSites.map(site => <li key={site.id}>{site.organisation} · <a href={ledgerLink('sites', { ...filters, site: site.id })}>{site.name}</a></li>)}</ul></section>;
    case 'periods': return <section className="reporting-card"><h2>Reporting periods</h2><ul>{REPORTING_YEARS.map(year => <li key={year}>
      <a href={ledgerLink('overview', { ...filters, year, from: '', to: '' })}>FY {year}</a> · {closed.includes(year) ? 'Closed in this session' : 'Open'}</li>)}</ul></section>;
    case 'people': return <section className="reporting-card"><h2>Demo roles and validation</h2><p>Switch the local role to test read-only and review states. This durable demo records the validation checklist for client UAT.</p>
      <SelectField label="Demo role" aria-label="Demo role" value={role} onChange={event => setRole(event.target.value as DemoRole)}>
        <option>Reviewer</option><option>Verifier</option>
      </SelectField>
      <h3>Accessibility and device validation</h3>
      <p className="metadata">{props.qaChecks.filter(check => check.completed).length} of {props.qaChecks.length} checks recorded. Manual validation is intentionally explicit rather than inferred.</p>
      <ul className="qa-checklist">{props.qaChecks.map(check => <li key={check.id}><label><input type="checkbox" checked={check.completed} onChange={() => props.toggleQaCheck(check.id)} disabled={role === 'Verifier'} /> {check.label}</label></li>)}</ul>
    </section>;
    default: return null;
  }
}
