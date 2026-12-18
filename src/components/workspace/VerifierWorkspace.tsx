import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, CheckCircle2, FileText, ListFilter, Search, ShieldCheck, X } from 'lucide-react';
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

export function VerifierHome({ rows, filters }: { rows: DemoRecord[]; filters: LedgerFilters }) {
  const state = loadState();
  const awaitingRows = rows.filter(row => row.status === 'Awaiting review').sort((a, b) => b.date.localeCompare(a.date));
  const awaiting = awaitingRows.length;
  const returned = rows.filter(row => row.status === 'Returned').length;
  const verified = rows.filter(row => row.status === 'Approved').length;
  const inReview = state.inReview.filter(id => rows.some(row => row.id === id && row.status === 'Awaiting review')).length;
  return <div className="verifier-home">
    <section className="verifier-home-card">
      <div className="verifier-home-heading"><div><span className="verifier-kicker"><ShieldCheck size={16} aria-hidden="true" /> Internal review</span><h2>Records to review</h2><p>{filters.year} · {new Set(rows.map(row => row.site)).size} facilities in this view</p></div><Status tone={awaiting ? 'warning' : 'success'}>{awaiting ? 'Review in progress' : 'Queue clear'}</Status></div>
      <div className="verifier-home-stats"><a href="#review"><strong>{awaiting}</strong><span>Awaiting review</span></a><a href="#review"><strong>{inReview}</strong><span>In review</span></a><a href="#review"><strong>{returned}</strong><span>Returned</span></a><a href="#review"><strong>{verified}</strong><span>Approved</span></a></div>
      <div className="verifier-home-queue" aria-label="Priority records awaiting internal review">
        {awaitingRows.slice(0, 4).map(row => <a className="verifier-home-queue-row" key={row.id} href={`#review?record=${encodeURIComponent(row.id)}`}>
          <span><strong>{row.category ?? row.sourceLabel ?? sourceFor(row).name}</strong><small>{row.id} · {siteFor(row).name} · {scopeName(sourceFor(row).scope)}</small></span>
          <span className="verifier-home-queue-state"><Status tone={row.evidence ? 'info' : 'warning'}>{row.evidence ? 'Ready to review' : 'Evidence missing'}</Status><span aria-hidden="true">→</span></span>
        </a>)}
        {!awaitingRows.length && <p className="verifier-empty" role="status">No records awaiting review.</p>}
      </div>
      <div className="verifier-home-next"><strong>{awaiting ? 'Review the next submitted record' : 'Queue clear'}</strong><a href="#review">{awaiting ? 'Open review queue' : 'View review history'} <span aria-hidden="true">→</span></a></div>
    </section>
  </div>;
}

export function VerifierWorkspace({ rows, filters, onChangeStatus }: { rows: DemoRecord[]; filters: LedgerFilters; onChangeStatus: (id: string, status: LedgerStatus, feedback?: string) => void }) {
  const [state, setState] = useState<VerifierState>(loadState);
  const requestedRecordId = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('record') ?? '';
  const [selectedId, setSelectedId] = useState(requestedRecordId);
  const [siteFilter, setSiteFilter] = useState('');
  const [scopeFilter, setScopeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('Awaiting review');
  const [evidenceFilter, setEvidenceFilter] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [concernOpen, setConcernOpen] = useState(false);
  const filterDialog = useRef<HTMLDialogElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filterSlot, setFilterSlot] = useState<HTMLElement | null>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  const selected = rows.find(row => row.id === selectedId);
  const checks = selected ? state.checks[selected.id] ?? checklistLabels.map(() => false) : checklistLabels.map(() => false);
  const sites = [...new Set(rows.map(row => row.site))].map(id => ledgerSites.find(site => site.id === id)).filter((site): site is NonNullable<typeof site> => !!site);
  const filteredRows = useMemo(() => rows.filter(row => {
    const text = `${row.id} ${siteFor(row).name} ${row.sourceLabel ?? sourceFor(row).name} ${row.status}`.toLowerCase();
    return (!siteFilter || row.site === siteFilter) && (!scopeFilter || scopeKey(row) === scopeFilter) && (!statusFilter || row.status === statusFilter) &&
      (!evidenceFilter || (evidenceFilter === 'With evidence' ? row.evidence : !row.evidence)) && text.includes(search.toLowerCase());
  }), [rows, siteFilter, scopeFilter, statusFilter, evidenceFilter, search]);
  const orderedRows = [...filteredRows].sort((a, b) => b.date.localeCompare(a.date));
  const activeFilterCount = [siteFilter, scopeFilter, statusFilter !== 'Awaiting review' ? statusFilter : '', evidenceFilter, search].filter(Boolean).length;
  const readyToVerify = !!selected && selected.status === 'Awaiting review' && selected.evidence && checks.every(Boolean);
  useEffect(() => { setFilterSlot(document.getElementById('review-queue-filter-slot')); }, []);
  useEffect(() => {
    if (selected?.status === 'Awaiting review' && !state.inReview.includes(selected.id)) {
      setState(current => ({ ...current, inReview: [...new Set([...current.inReview, selected.id])] }));
    }
  }, [selected, state.inReview]);
  useEffect(() => {
    const dialog = detailDialog.current;
    if (selected && dialog && !dialog.open) dialog.showModal();
    if (!selected && dialog?.open) dialog.close();
  }, [selected]);
  const setCheck = (index: number, checked: boolean) => {
    if (!selected) return;
    setState(current => ({ ...current, inReview: checked ? [...new Set([...current.inReview, selected.id])] : current.inReview, checks: { ...current.checks, [selected.id]: checks.map((value, item) => item === index ? checked : value) } }));
  };
  useEffect(() => { try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* Keep this review active for the current page. */ } }, [state]);
  const markApproved = () => {
    if (!selected || !readyToVerify) return;
    onChangeStatus(selected.id, 'Approved');
    setState(current => ({ ...current, inReview: current.inReview.filter(id => id !== selected.id) }));
    setNotice(`${selected.id} approved for consolidation.`);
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
    const feedback = `${category} · ${severity}${concern.blocking ? ' · Blocks approval' : ''} · Assigned to ${owner}${due ? ` · Due ${due}` : ''}: ${description}`;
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
      <div className="verifier-queue-count"><Status tone={orderedRows.length ? 'info' : 'success'}>{orderedRows.length} records</Status></div>
      {filterSlot && createPortal(
        <Button variant="secondary" className="page-filter-toggle verifier-filter-trigger" aria-haspopup="dialog" aria-expanded={filtersOpen} aria-controls="verifier-filter-title" onClick={() => { filterDialog.current?.showModal(); setFiltersOpen(true); }}><ListFilter size={18} aria-hidden="true" /> Filters{activeFilterCount > 0 && <span className="verifier-filter-count">{activeFilterCount}</span>}</Button>,
        filterSlot,
      )}
      <dialog ref={filterDialog} className="verifier-filter-dialog" aria-labelledby="verifier-filter-title" onClose={() => setFiltersOpen(false)}>
        <header className="verifier-filter-dialog-header"><h2 id="verifier-filter-title">Filters</h2><Button variant="tertiary" aria-label="Close filters" onClick={() => filterDialog.current?.close()}><X size={18} aria-hidden="true" /></Button></header>
        <div className="verifier-filter-dialog-fields">
          <label className="control"><span>Assigned site</span><select value={siteFilter} onChange={event => setSiteFilter(event.target.value)}><option value="">All assigned sites</option>{sites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}</select></label>
          <label className="control"><span>Scope</span><select value={scopeFilter} onChange={event => setScopeFilter(event.target.value)}><option value="">All scopes</option><option value="scope1">Scope 1</option><option value="scope2">Scope 2</option><option value="scope3">Scope 3</option></select></label>
          <label className="control"><span>Review status</span><select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}><option value="">All statuses</option><option>Awaiting review</option><option>Approved</option><option>Returned</option><option>Estimated</option><option>Draft</option></select></label>
          <label className="control"><span>Evidence</span><select value={evidenceFilter} onChange={event => setEvidenceFilter(event.target.value)}><option value="">All evidence states</option><option>With evidence</option><option>Missing evidence</option></select></label>
          <label className="control verifier-search"><span>Search records</span><span className="verifier-search-input"><Search size={16} aria-hidden="true" /><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Record, facility or source" /></span></label>
        </div>
        <footer className="verifier-filter-dialog-footer"><Button variant="secondary" onClick={() => { setSiteFilter(''); setScopeFilter(''); setStatusFilter(''); setEvidenceFilter(''); setSearch(''); }}>Clear all</Button><Button onClick={() => filterDialog.current?.close()}>Apply filters</Button></footer>
      </dialog>
      <div className="verifier-queue-list">{orderedRows.slice(0, 100).map(row => {
        const source = sourceFor(row);
        const stateLabel = state.inReview.includes(row.id) && row.status === 'Awaiting review' ? 'In review' : row.status === 'Approved' ? 'Approved' : row.status === 'Awaiting review' ? 'Awaiting review' : row.status;
        const tone = row.status === 'Approved' ? 'success' : row.status === 'Returned' ? 'error' : row.status === 'Draft' || row.status === 'Estimated' ? 'warning' : 'info';
        return <button type="button" key={row.id} className="verifier-queue-row" aria-current={selectedId === row.id ? 'true' : undefined} onClick={() => startReview(row)}>
          <span className="verifier-queue-main"><strong>{row.category ?? row.sourceLabel ?? source.name}</strong><span>{row.id} · {siteFor(row).name} · {scopeName(source.scope)}</span></span><span className="verifier-queue-meta"><Status tone={tone}>{stateLabel}</Status><span>Period {row.periodStart ?? row.date}</span></span>
        </button>;
      })}{!orderedRows.length && <p className="verifier-empty">No records match these filters.</p>}</div>
      <p className="verifier-queue-notice" role="status">{notice}</p>
    </section>

    <dialog ref={detailDialog} className="workspace-dialog verifier-detail-dialog" aria-labelledby="verifier-detail-title" onCancel={event => { event.preventDefault(); setSelectedId(''); setConcernOpen(false); }}>
      <div className="verifier-detail-dialog-header"><span>Internal record review</span><Button variant="tertiary" aria-label="Close record review" onClick={() => { setSelectedId(''); setConcernOpen(false); }}><X size={18} aria-hidden="true" /> Close</Button></div>
      {!selected ? <div className="verifier-detail-empty"><FileText size={28} aria-hidden="true" /><strong>Select a record to review</strong><span>Check its values, evidence and calculation basis in one place.</span></div> : <>
        <div className="verifier-detail-heading"><div><span>{selected.id} · {siteFor(selected).name}</span><h2 id="verifier-detail-title">{selected.category ?? selected.sourceLabel ?? sourceFor(selected).name}</h2></div><Status tone={selected.status === 'Approved' ? 'success' : selected.status === 'Returned' ? 'error' : 'warning'}>{state.inReview.includes(selected.id) && selected.status === 'Awaiting review' ? 'In review' : selected.status === 'Approved' ? 'Approved' : selected.status === 'Awaiting review' ? 'Awaiting review' : selected.status}</Status></div>
        <div className="verifier-record-evidence-grid"><article><h3>Submitted activity</h3><dl><div><dt>Facility</dt><dd>{siteFor(selected).name}</dd></div><div><dt>Source</dt><dd>{selected.sourceLabel ?? sourceFor(selected).name}</dd></div><div><dt>Scope</dt><dd>{scopeName(sourceFor(selected).scope)}</dd></div><div><dt>Activity date</dt><dd>{selected.periodStart ?? selected.date}{selected.periodEnd ? ` – ${selected.periodEnd}` : ''}</dd></div><div><dt>Submitted by</dt><dd>{selected.status === 'Awaiting review' || selected.status === 'Returned' ? 'Site Data Entry' : 'Tenant Admin'}</dd></div><div><dt>Activity quantity</dt><dd>{selected.quantity === undefined ? 'Not recorded' : `${ledgerNumber(selected.quantity)} ${selected.unit ?? ''}`}</dd></div><div><dt>Estimated emissions</dt><dd>{tonnesFor(selected, filters.basis) === undefined ? 'Unavailable' : `${ledgerNumber(tonnesFor(selected, filters.basis) ?? 0)} tCO₂e`}</dd></div></dl></article>
          <article className="verifier-evidence-card"><h3>Supporting evidence</h3><div className="verifier-evidence-preview"><FileText aria-hidden="true" /><strong>{selected.evidence ? selected.evidenceName ?? 'Evidence linked to record' : 'No evidence attached'}</strong><span>{selected.evidence ? 'File preview is unavailable.' : 'Missing evidence is a verification concern.'}</span></div><h3>Calculation &amp; factor</h3><dl><div><dt>Method</dt><dd>{selected.method}</dd></div><div><dt>Factor reference</dt><dd>{sourceFor(selected).factor}</dd></div><div><dt>Calculation revision</dt><dd>{selected.run}</dd></div><div><dt>Quality flag</dt><dd>{selected.status === 'Estimated' ? 'Estimated record' : !selected.evidence ? 'Evidence missing' : 'No automatic flag'}</dd></div></dl></article></div>
        {selected.status === 'Returned' && selected.reviewFeedback && <div className="verifier-return-history"><AlertTriangle size={17} aria-hidden="true" /><span><strong>Previous concern</strong>{selected.reviewFeedback}</span></div>}
        {selected.status === 'Awaiting review' && <section className="verifier-checklist"><div className="verifier-panel-heading"><div><h3>Review checklist</h3><p>Complete each check before approving the accepted revision.</p></div><Status tone={checks.every(Boolean) ? 'success' : 'warning'}>{checks.filter(Boolean).length} of {checklistLabels.length} checked</Status></div><div className="verifier-checklist-items">{checklistLabels.map((label, index) => <label key={label}><input type="checkbox" checked={checks[index] ?? false} onChange={event => setCheck(index, event.target.checked)} /><span>{label}</span></label>)}</div>
          {!concernOpen ? <div className="verifier-detail-actions"><Button variant="secondary" onClick={() => setConcernOpen(true)}>Return with feedback</Button><Button disabled={!readyToVerify} onClick={markApproved}><CheckCircle2 size={17} aria-hidden="true" /> Approve record</Button></div> : <form className="verifier-concern-form" onSubmit={returnForCorrection}><div className="verifier-panel-heading"><h3>Return record with feedback</h3><Button variant="tertiary" type="button" onClick={() => setConcernOpen(false)}>Cancel</Button></div><div className="verifier-concern-fields"><label className="control"><span>Issue type</span><select name="category" required>{concernTypes.map(item => <option key={item}>{item}</option>)}</select></label><label className="control"><span>Severity</span><select name="severity"><option>Low</option><option>Medium</option><option>High</option></select></label><label className="control"><span>Assign to</span><select name="owner"><option>Data Entry Admin</option><option>Tenant Admin</option><option>Methodology owner</option></select></label><label className="control"><span>Due date</span><input type="date" name="due" /></label><label className="control verifier-concern-description"><span>What needs correction?</span><textarea name="description" rows={3} maxLength={1000} required placeholder="State the issue and the correction or evidence needed." /></label><label className="verifier-blocking-check"><input type="checkbox" name="blocking" defaultChecked /><span>Blocks approval</span></label></div><Button variant="secondary" type="submit">Send feedback</Button></form>}
        </section>}
        {selected.status === 'Approved' && <div className="verifier-verified-callout"><Check size={18} aria-hidden="true" /><span>Approved revision is ready for consolidation.</span></div>}
        {!!state.concerns[selected.id]?.length && <section className="verifier-checklist"><h3>Concern history</h3>{state.concerns[selected.id].map((concern, index) => <article className="verifier-concern-history" key={`${concern.category}-${index}`}><Status tone={concern.severity === 'High' ? 'error' : 'warning'}>{concern.severity}</Status><strong>{concern.category}</strong><span>{concern.description}</span><small>Assigned to {concern.owner} · Due {concern.due} · {concern.blocking ? 'Blocks review' : 'Advisory'}</small></article>)}</section>}
      </>}
    </dialog>
  </div>;
}
