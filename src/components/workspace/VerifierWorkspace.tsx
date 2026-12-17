import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { AlertTriangle, Check, CheckCircle2, FileText, Search, ShieldCheck } from 'lucide-react';
import { ledgerNumber, ledgerSites, scopeName, siteFor, sourceFor, tonnesFor, type DemoRecord, type LedgerFilters, type LedgerStatus } from '../../data/demoLedger';
import { Button, Status } from './Controls';

const storageKey = 'tula-verifier-workspace-v1';
const checklistLabels = [
  'Facility and reporting period are correct',
  'Activity category and unit are correct',
  'Quantity agrees with supporting evidence',
  'Emission factor and methodology are applicable',
  'No unresolved material discrepancies',
];
const concernTypes = ['Incorrect quantity', 'Incorrect unit', 'Missing evidence', 'Unreadable evidence', 'Incorrect emission classification', 'Missing emission factor', 'Incorrect reporting period', 'Duplicate record', 'Boundary inconsistency', 'Unexplained emissions variation', 'Reconciliation discrepancy', 'Other clarification'];
type VerifierState = { inReview: string[]; checks: Record<string, boolean[]>; concerns: Record<string, { category: string; severity: string; owner: string; due: string; blocking: boolean; description: string }[]> };
const emptyState: VerifierState = { inReview: [], checks: {}, concerns: {} };
function loadState(): VerifierState {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Partial<VerifierState> | null;
    return value ? { inReview: Array.isArray(value.inReview) ? value.inReview : [], checks: value.checks ?? {}, concerns: value.concerns ?? {} } : emptyState;
  } catch { return emptyState; }
}
const scopeKey = (row: DemoRecord) => sourceFor(row).scope;
const addDays = (value: string, days: number) => { const date = new Date(`${value}T00:00:00`); date.setDate(date.getDate() + days); return date.toLocaleDateString('en-GB'); };

export function VerifierHome({ rows, filters }: { rows: DemoRecord[]; filters: LedgerFilters }) {
  const state = loadState();
  const awaiting = rows.filter(row => row.status === 'Awaiting review').length;
  const returned = rows.filter(row => row.status === 'Returned').length;
  const verified = rows.filter(row => row.status === 'Approved').length;
  const inReview = state.inReview.filter(id => rows.some(row => row.id === id && row.status === 'Awaiting review')).length;
  return <div className="verifier-home">
    <section className="verifier-home-card">
      <div className="verifier-home-heading"><div><span className="verifier-kicker"><ShieldCheck size={16} aria-hidden="true" /> Verification workspace</span><h2>Assigned records</h2><p>{filters.year} · {new Set(rows.map(row => row.site)).size} facilities in this view</p></div><Status tone={awaiting ? 'warning' : 'success'}>{awaiting ? 'Review in progress' : 'Queue clear'}</Status></div>
      <div className="verifier-home-stats"><a href="#review"><strong>{awaiting}</strong><span>Awaiting verification</span></a><a href="#review"><strong>{inReview}</strong><span>In verification</span></a><a href="#review"><strong>{returned}</strong><span>Returned</span></a><a href="#review"><strong>{verified}</strong><span>Verified</span></a></div>
      <div className="verifier-home-next"><div><strong>{awaiting ? 'Continue verification' : 'No records awaiting verification'}</strong><span>{awaiting ? 'Review submitted values, evidence and calculation basis.' : 'New submissions will appear in the queue.'}</span></div><a href="#review">Open verification queue <span aria-hidden="true">→</span></a></div>
    </section>
  </div>;
}

export function VerifierWorkspace({ rows, filters, onChangeStatus }: { rows: DemoRecord[]; filters: LedgerFilters; onChangeStatus: (id: string, status: LedgerStatus, feedback?: string) => void }) {
  const [state, setState] = useState<VerifierState>(loadState);
  const [selectedId, setSelectedId] = useState('');
  const [siteFilter, setSiteFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('Awaiting review');
  const [evidenceFilter, setEvidenceFilter] = useState('');
  const [qualityFilter, setQualityFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [submitterFilter, setSubmitterFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [concernOpen, setConcernOpen] = useState(false);
  const selected = rows.find(row => row.id === selectedId);
  const checks = selected ? state.checks[selected.id] ?? checklistLabels.map(() => false) : checklistLabels.map(() => false);
  const sites = [...new Set(rows.map(row => row.site))].map(id => ledgerSites.find(site => site.id === id)).filter((site): site is NonNullable<typeof site> => !!site);
  const filteredRows = useMemo(() => rows.filter(row => {
    const text = `${row.id} ${siteFor(row).name} ${row.sourceLabel ?? sourceFor(row).name} ${row.status}`.toLowerCase();
    const submittedBy = row.status === 'Awaiting review' || row.status === 'Returned' ? 'Site Data Entry' : 'Tenant Admin';
    const age = Math.floor((Date.now() - new Date(`${row.date}T00:00:00`).getTime()) / 86400000);
    const priority = age >= 14 ? 'High' : age >= 7 ? 'Medium' : 'Routine';
    return (!siteFilter || row.site === siteFilter) && (!scopeFilter || scopeKey(row) === scopeFilter) && (!statusFilter || row.status === statusFilter) &&
      (!evidenceFilter || (evidenceFilter === 'With evidence' ? row.evidence : !row.evidence)) && (!qualityFilter || (qualityFilter === 'Needs attention' ? row.status === 'Estimated' || !row.evidence : row.status !== 'Estimated' && row.evidence)) &&
      (!priorityFilter || priority === priorityFilter) && (!submitterFilter || submittedBy === submitterFilter) && (!dateFilter || row.date >= dateFilter) && text.includes(search.toLowerCase());
  }), [rows, siteFilter, scopeFilter, statusFilter, evidenceFilter, qualityFilter, priorityFilter, submitterFilter, dateFilter, search]);
  const orderedRows = [...filteredRows].sort((a, b) => b.date.localeCompare(a.date));
  const readyToVerify = !!selected && selected.status === 'Awaiting review' && selected.evidence && checks.every(Boolean);
  const setCheck = (index: number, checked: boolean) => {
    if (!selected) return;
    setState(current => ({ ...current, inReview: checked ? [...new Set([...current.inReview, selected.id])] : current.inReview, checks: { ...current.checks, [selected.id]: checks.map((value, item) => item === index ? checked : value) } }));
  };
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Keep this review active for the current page. */ } }, [state]);
  const markVerified = () => {
    if (!selected || !readyToVerify) return;
    onChangeStatus(selected.id, 'Approved');
    setState(current => ({ ...current, inReview: current.inReview.filter(id => id !== selected.id) }));
    setNotice(`${selected.id} verified and moved to consolidation.`);
    setSelectedId('');
  };
  const returnForCorrection = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selected) return;
    const form = new FormData(event.currentTarget);
    const category = String(form.get('category'));
    const severity = String(form.get('severity'));
    const owner = String(form.get('owner'));
    const due = String(form.get('due'));
    const description = String(form.get('description')).trim();
    if (!description) return;
    const concern = { category, severity, owner, due, blocking: form.get('blocking') === 'on', description };
    const feedback = `${category} · ${severity}${concern.blocking ? ' · Blocks verification' : ''} · Assigned to ${owner} · Due ${due}: ${description}`;
    onChangeStatus(selected.id, 'Returned', feedback);
    setState(current => ({ ...current, inReview: current.inReview.filter(id => id !== selected.id), concerns: { ...current.concerns, [selected.id]: [...(current.concerns[selected.id] ?? []), concern] } }));
    setConcernOpen(false);
    setNotice(`Concern sent to ${owner}; the record must be corrected and resubmitted.`);
    setSelectedId('');
  };
  const startReview = (row: DemoRecord) => {
    setSelectedId(row.id);
    if (row.status === 'Awaiting review') setState(current => ({ ...current, inReview: [...new Set([...current.inReview, row.id])] }));
    setConcernOpen(false);
  };

  return <div className="verifier-workspace">
    <section className="verifier-queue-panel">
      <div className="verifier-panel-heading"><div><h2>Verification queue</h2><p>Organisation · FY {filters.year}</p></div><Status tone={orderedRows.length ? 'info' : 'success'}>{orderedRows.length} records</Status></div>
      <div className="verifier-filter-grid" aria-label="Verification queue filters">
        <label className="control"><span>Assigned site</span><select value={siteFilter} onChange={event => setSiteFilter(event.target.value)}><option value="">All assigned sites</option>{sites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}</select></label>
        <label className="control"><span>Scope</span><select value={scopeFilter} onChange={event => setScopeFilter(event.target.value)}><option value="">All scopes</option><option value="scope1">Scope 1</option><option value="scope2">Scope 2</option><option value="scope3">Scope 3</option></select></label>
        <label className="control"><span>Verification status</span><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">All statuses</option><option>Awaiting review</option><option>Approved</option><option>Returned</option><option>Estimated</option><option>Draft</option></select></label>
        <label className="control"><span>Evidence</span><select value={evidenceFilter} onChange={event => setEvidenceFilter(event.target.value)}><option value="">All evidence states</option><option>With evidence</option><option>Missing evidence</option></select></label>
        <label className="control"><span>Data quality</span><select value={qualityFilter} onChange={event => setQualityFilter(event.target.value)}><option value="">All quality states</option><option>Needs attention</option><option>Clear</option></select></label>
        <label className="control"><span>Submitted by</span><select value={submitterFilter} onChange={event => setSubmitterFilter(event.target.value)}><option value="">All submitters</option><option>Site Data Entry</option><option>Tenant Admin</option></select></label>
        <label className="control"><span>Priority</span><select value={priorityFilter} onChange={event => setPriorityFilter(event.target.value)}><option value="">All priorities</option><option>High</option><option>Medium</option><option>Routine</option></select></label>
        <label className="control"><span>Submitted on or after</span><input type="date" value={dateFilter} onChange={event => setDateFilter(event.target.value)} /></label>
        <label className="control verifier-search"><span>Search records</span><span className="verifier-search-input"><Search size={16} aria-hidden="true" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Record, facility or source" /></span></label>
      </div>
      <div className="verifier-queue-list">{orderedRows.slice(0, 100).map(row => {
        const source = sourceFor(row);
        const stateLabel = state.inReview.includes(row.id) && row.status === 'Awaiting review' ? 'In verification' : row.status === 'Approved' ? 'Verified' : row.status === 'Awaiting review' ? 'Awaiting verification' : row.status;
        const tone = row.status === 'Approved' ? 'success' : row.status === 'Returned' ? 'error' : row.status === 'Draft' || row.status === 'Estimated' ? 'warning' : 'info';
        const age = Math.floor((Date.now() - new Date(`${row.date}T00:00:00`).getTime()) / 86400000);
        const priority = age >= 14 ? 'High' : age >= 7 ? 'Medium' : 'Routine';
        return <button type="button" key={row.id} className="verifier-queue-row" aria-current={selectedId === row.id ? 'true' : undefined} onClick={() => startReview(row)}>
          <span className="verifier-queue-main"><strong>{row.category ?? row.sourceLabel ?? source.name}</strong><span>{row.id} · {siteFor(row).name} · {scopeName(source.scope)}</span></span><span className="verifier-queue-meta"><Status tone={tone}>{stateLabel}</Status><span>{priority} · due {addDays(row.date, 7)}</span></span>
        </button>;
      })}{!orderedRows.length && <p className="verifier-empty">No records match these filters.</p>}</div>
      <p className="verifier-queue-notice" role="status">{notice}</p>
    </section>

    <section className="verifier-detail-panel" aria-label="Selected record verification">
      {!selected ? <div className="verifier-detail-empty"><FileText size={28} aria-hidden="true" /><strong>Select a record to review</strong><span>Check its values, evidence and calculation basis in one place.</span></div> : <>
        <div className="verifier-detail-heading"><div><span>{selected.id} · {siteFor(selected).name}</span><h2>{selected.category ?? selected.sourceLabel ?? sourceFor(selected).name}</h2></div><Status tone={selected.status === 'Approved' ? 'success' : selected.status === 'Returned' ? 'error' : 'warning'}>{state.inReview.includes(selected.id) && selected.status === 'Awaiting review' ? 'In verification' : selected.status === 'Approved' ? 'Verified' : selected.status === 'Awaiting review' ? 'Awaiting verification' : selected.status}</Status></div>
        <div className="verifier-record-evidence-grid"><article><h3>Submitted activity</h3><dl><div><dt>Organisation</dt><dd>Zenith Testing</dd></div><div><dt>Facility</dt><dd>{siteFor(selected).name}</dd></div><div><dt>Source</dt><dd>{selected.sourceLabel ?? sourceFor(selected).name}</dd></div><div><dt>Scope</dt><dd>{scopeName(sourceFor(selected).scope)}</dd></div><div><dt>Activity date</dt><dd>{selected.periodStart ?? selected.date}{selected.periodEnd ? ` – ${selected.periodEnd}` : ''}</dd></div><div><dt>Submitted by</dt><dd>{selected.status === 'Awaiting review' || selected.status === 'Returned' ? 'Site Data Entry' : 'Tenant Admin'}</dd></div><div><dt>Activity quantity</dt><dd>Not recorded in this demo fixture</dd></div><div><dt>Estimated emissions</dt><dd>{tonnesFor(selected, filters.basis) === undefined ? 'Unavailable' : `${ledgerNumber(tonnesFor(selected, filters.basis) ?? 0)} tCO₂e`}</dd></div></dl></article>
          <article className="verifier-evidence-card"><h3>Supporting evidence</h3><div className="verifier-evidence-preview"><FileText aria-hidden="true" /><strong>{selected.evidence ? selected.evidenceName ?? 'Evidence linked to record' : 'No evidence attached'}</strong><span>{selected.evidence ? 'File content is not available in this browser demo.' : 'Missing evidence is a verification concern.'}</span></div><h3>Calculation &amp; factor</h3><dl><div><dt>Method</dt><dd>{selected.method}</dd></div><div><dt>Factor reference</dt><dd>{sourceFor(selected).factor}</dd></div><div><dt>Calculation revision</dt><dd>{selected.run}</dd></div><div><dt>Quality flag</dt><dd>{selected.status === 'Estimated' ? 'Estimated record' : !selected.evidence ? 'Evidence missing' : 'No automatic flag'}</dd></div></dl></article></div>
        {selected.status === 'Returned' && selected.reviewFeedback && <div className="verifier-return-history"><AlertTriangle size={17} aria-hidden="true" /><span><strong>Previous concern</strong>{selected.reviewFeedback}</span></div>}
        {selected.status === 'Awaiting review' && <section className="verifier-checklist"><div className="verifier-panel-heading"><div><h3>Verification checklist</h3><p>Complete each check before marking the accepted revision verified.</p></div><Status tone={checks.every(Boolean) ? 'success' : 'warning'}>{checks.filter(Boolean).length} of {checklistLabels.length} checked</Status></div><div className="verifier-checklist-items">{checklistLabels.map((label, index) => <label key={label}><input type="checkbox" checked={checks[index] ?? false} onChange={event => setCheck(index, event.target.checked)} /><span>{label}</span></label>)}</div>
          {!concernOpen ? <div className="verifier-detail-actions"><Button variant="secondary" onClick={() => setConcernOpen(true)}>Raise concern / return</Button><Button disabled={!readyToVerify} onClick={markVerified}><CheckCircle2 size={17} aria-hidden="true" /> Mark verified</Button></div> : <form className="verifier-concern-form" onSubmit={returnForCorrection}><div className="verifier-panel-heading"><h3>Raise a structured concern</h3><Button variant="tertiary" type="button" onClick={() => setConcernOpen(false)}>Cancel</Button></div><div className="verifier-concern-fields"><label className="control"><span>Concern type</span><select name="category" required>{concernTypes.map(item => <option key={item}>{item}</option>)}</select></label><label className="control"><span>Severity</span><select name="severity"><option>Low</option><option>Medium</option><option>High</option></select></label><label className="control"><span>Responsible role</span><select name="owner"><option>Site Data Entry</option><option>Tenant Admin</option><option>Methodology owner</option></select></label><label className="control"><span>Due date</span><input type="date" name="due" required defaultValue={new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)} /></label><label className="control verifier-concern-description"><span>Issue and expected correction</span><textarea name="description" rows={3} maxLength={1000} required placeholder="Describe the discrepancy and what the owner should correct or provide." /></label><label className="verifier-blocking-check"><input type="checkbox" name="blocking" defaultChecked /><span>Blocks verification</span></label></div><Button variant="secondary" type="submit">Send concern and return record</Button></form>}
        </section>}
        {selected.status === 'Approved' && <div className="verifier-verified-callout"><Check size={18} aria-hidden="true" /><span>Verified revision is ready for consolidation.</span></div>}
        {!!state.concerns[selected.id]?.length && <section className="verifier-checklist"><h3>Concern history</h3>{state.concerns[selected.id].map((concern, index) => <article className="verifier-concern-history" key={`${concern.category}-${index}`}><Status tone={concern.severity === 'High' ? 'error' : 'warning'}>{concern.severity}</Status><strong>{concern.category}</strong><span>{concern.description}</span><small>Assigned to {concern.owner} · Due {concern.due} · {concern.blocking ? 'Blocks verification' : 'Advisory'}</small></article>)}</section>}
      </>}
    </section>
  </div>;
}
