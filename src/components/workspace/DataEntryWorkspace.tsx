import { ArrowRight, ClipboardList, FilePlus2, RotateCcw } from 'lucide-react';
import { demoDataEntrySiteIds, ledgerLink, ledgerSites, scopeName, siteFor, sourceFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import { Button, Status } from './Controls';

const draftKey = (year: number) => `tula-approval-draft-${encodeURIComponent('Data Entry Admin (Hyderabad)')}-${year}`;

export function DataEntryHome({ rows, filters }: { rows: DemoRecord[]; filters: LedgerFilters }) {
  const site = ledgerSites.find(item => demoDataEntrySiteIds.includes(item.id as typeof demoDataEntrySiteIds[number]) && item.status === 'Active');
  const returned = rows.filter(row => row.status === 'Returned');
  const pending = rows.filter(row => row.status === 'Awaiting review');
  const verified = rows.filter(row => row.status === 'Approved');
  const drafts = rows.filter(row => row.status === 'Draft' || row.status === 'Estimated');
  const missingEvidence = rows.filter(row => !row.evidence && row.status !== 'Approved');
  let savedDraft = false;
  try { savedDraft = !!localStorage.getItem(draftKey(filters.year)); } catch { /* Browser storage may be disabled. */ }
  const tasks = [...returned, ...drafts, ...pending].slice(0, 5);

  return <div className="data-entry-home">
    <section className="data-entry-workspace-card">
      <div className="data-entry-home-header">
        <div><span className="data-entry-eyebrow">My workspace</span><h2>{site?.name ?? 'Assigned site'}</h2><span className="data-entry-site-meta">{site ? `${site.code} · ${site.location}` : 'Assigned facility'}</span></div>
        <label className="control data-entry-period"><span>Reporting period</span><select aria-label="Reporting period" value={filters.year} onChange={event => { window.location.hash = ledgerLink('overview', { ...filters, year: Number(event.target.value) }); }}>
          {[filters.year, filters.year - 1, filters.year + 1].sort((a, b) => b - a).map(year => <option key={year} value={year}>FY {year}-{String((year + 1) % 100).padStart(2, '0')}</option>)}
        </select></label>
      </div>
      <div className="data-entry-status-grid">
        <a href={savedDraft ? ledgerLink('add-record', filters) : ledgerLink('records', { ...filters, status: 'Draft' })}><strong>{drafts.length + (savedDraft ? 1 : 0)}</strong><span>To complete</span></a>
        <a href={ledgerLink('records', { ...filters, status: 'Returned' })}><strong>{returned.length}</strong><span>Returned</span></a>
        <a href={ledgerLink('records', { ...filters, evidence: 'missing' })}><strong>{missingEvidence.length}</strong><span>Evidence missing</span></a>
        <a href={ledgerLink('records', { ...filters, status: 'Awaiting review' })}><strong>{pending.length}</strong><span>Awaiting review</span></a>
        <a href={ledgerLink('records', { ...filters, status: 'Approved' })}><strong>{verified.length}</strong><span>Internally approved</span></a>
      </div>
      <div className="data-entry-home-actions"><Button onClick={() => { window.location.hash = ledgerLink('add-record', filters); }}><FilePlus2 size={16} aria-hidden="true" /> Add a record</Button>
        <a href={ledgerLink('records', filters)}>Activity records <ArrowRight size={15} aria-hidden="true" /></a>
        {savedDraft && <a href={ledgerLink('add-record', filters)}>Continue saved draft <ArrowRight size={15} aria-hidden="true" /></a>}
      </div>
    </section>

    <section className="data-entry-task-card">
      <div className="data-entry-task-heading"><div><ClipboardList size={18} aria-hidden="true" /><h3>Collection tasks</h3></div><a href={ledgerLink('add-record', filters)}>New record <ArrowRight size={15} aria-hidden="true" /></a></div>
      {!tasks.length ? <div className="data-entry-empty"><p>No records need action for this period.</p><Button variant="secondary" onClick={() => { window.location.hash = ledgerLink('add-record', filters); }}>Add activity data</Button></div> : <div className="data-entry-task-list">{tasks.map(row => {
        const isReturned = row.status === 'Returned';
        const isDraft = row.status === 'Draft' || row.status === 'Estimated';
        const needsEvidence = !row.evidence;
        const status = isReturned ? 'Correction required' : needsEvidence ? 'Evidence required' : isDraft ? 'Draft' : 'Awaiting verification';
        const taskFilters = { ...filters, status: row.status, evidence: '' };
        const recordHref = `${ledgerLink('records', taskFilters)}&record=${encodeURIComponent(row.id)}`;
        return <a className="data-entry-task-row" key={row.id} href={recordHref}>
          <span className="data-entry-task-copy"><strong>{row.category ?? row.sourceLabel ?? sourceFor(row).name}</strong><span>{row.id} · {siteFor(row).name} · {scopeName(sourceFor(row).scope)}</span>{isReturned && row.reviewFeedback && <small><RotateCcw size={13} aria-hidden="true" /> {row.reviewFeedback}</small>}</span>
          <Status tone={isReturned ? 'error' : needsEvidence || isDraft ? 'warning' : 'info'}>{status}</Status>
        </a>;
      })}</div>}
    </section>
  </div>;
}
