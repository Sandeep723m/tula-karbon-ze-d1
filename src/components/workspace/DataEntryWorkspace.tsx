import { AlertTriangle, ArrowRight, BarChart3, ChevronRight, Clock3, List, RotateCcw } from 'lucide-react';
import { activityQuantityFor, demoDataEntrySiteIds, ledgerLink, ledgerNumber, ledgerSites, scopeName, siteFor, sourceFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import { Status } from './Controls';

const recordHref = (row: DemoRecord, filters: LedgerFilters) => `${ledgerLink('records', { ...filters, status: row.status, evidence: '' })}&record=${encodeURIComponent(row.id)}`;

export function DataEntryHome({ rows, filters }: { rows: DemoRecord[]; filters: LedgerFilters }) {
  const assignedEmissions = rows.reduce((total, row) => total + (filters.basis === 'market' ? row.market ?? row.location : row.location), 0);
  const pending = rows.filter(row => row.status === 'Awaiting review');
  const returned = rows.filter(row => row.status === 'Returned');
  const drafts = rows.filter(row => row.status === 'Draft' || row.status === 'Estimated');
  const missingEvidence = rows.filter(row => !row.evidence && row.status !== 'Approved');
  const siteCount = new Set(rows.map(row => siteFor(row).id)).size;
  const attention = [...returned, ...drafts, ...missingEvidence.filter(row => !drafts.some(draft => draft.id === row.id))]
    .filter((row, index, list) => list.findIndex(item => item.id === row.id) === index)
    .slice(0, 8);
  const summaryCards = [
    { label: 'Assigned emissions', value: <>{ledgerNumber(assignedEmissions)} <small>tCO₂e</small></>, note: 'Current reporting period', icon: BarChart3, href: ledgerLink('records', filters), tone: 'neutral' },
    { label: 'Records', value: rows.length, note: `Across ${siteCount} accessible ${siteCount === 1 ? 'site' : 'sites'}`, icon: List, href: ledgerLink('records', filters), tone: 'neutral' },
    { label: 'Awaiting review', value: pending.length, note: 'Internal review queue', icon: Clock3, href: ledgerLink('records', { ...filters, status: 'Awaiting review' }), tone: 'neutral' },
    { label: 'Open corrections', value: returned.length, note: returned.length ? 'Requires attention' : 'No corrections requested', icon: AlertTriangle, href: ledgerLink('records', { ...filters, status: 'Returned' }), tone: returned.length ? 'warning' : 'neutral' },
  ] as const;

  return <div className="data-entry-overview">
    <div className="data-entry-summary-grid" aria-label="Reporting summary">
      {summaryCards.map(({ label, value, note, icon: Icon, href, tone }) => <a className="data-entry-summary-card" data-tone={tone} href={href} key={label}>
        <span className="data-entry-summary-label">{label}<Icon size={20} aria-hidden="true" /></span>
        <strong className="data-entry-summary-value">{value}</strong>
        <span className="data-entry-summary-note">{note}<span className="data-entry-summary-arrow" aria-hidden="true"><ChevronRight size={18} /></span></span>
      </a>)}
    </div>

    <section className="data-entry-attention-card" aria-labelledby="data-entry-attention-title">
      <header className="data-entry-attention-heading">
        <div><h2 id="data-entry-attention-title">Work requiring attention</h2><p>{attention.length} {attention.length === 1 ? 'record' : 'records'}</p></div>
        <a className="action action--secondary" href={ledgerLink('records', filters)}>View all records <ArrowRight size={16} aria-hidden="true" /></a>
      </header>
      {!attention.length ? <div className="data-entry-attention-empty"><p>Nothing needs attention right now.</p><a className="action action--primary" href={ledgerLink('add-record', filters)}>Add a record</a></div> : <div className="data-entry-attention-table-wrap">
        <table className="data-entry-attention-table">
          <thead><tr><th scope="col">Activity / source</th><th scope="col">Site</th><th scope="col">Period</th><th scope="col">Quantity</th><th scope="col">Status</th><th scope="col">Next action owner</th><th scope="col"><span className="visually-hidden">Open record</span></th></tr></thead>
          <tbody>{attention.map(row => {
            const source = sourceFor(row);
            const owner = row.status === 'Returned' ? 'Data Entry' : row.status === 'Awaiting review' ? 'Reviewer' : 'Data Entry';
            const statusLabel = row.status === 'Returned' ? 'Returned' : row.status === 'Draft' || row.status === 'Estimated' ? row.status : !row.evidence ? 'Evidence needed' : row.status;
            return <tr key={row.id}>
              <td><a className="data-entry-record-link" href={recordHref(row, filters)}><strong>{row.category ?? row.sourceLabel ?? source.name}</strong><span>{scopeName(source.scope)} · {row.id}</span></a>{row.status === 'Returned' && row.reviewFeedback && <small className="data-entry-row-feedback"><RotateCcw size={13} aria-hidden="true" />{row.reviewFeedback}</small>}</td>
              <td>{siteFor(row).name}</td><td>{row.date.slice(0, 7)}</td>
              <td>{ledgerNumber(activityQuantityFor(row).value)} {activityQuantityFor(row).unit}</td>
              <td><Status tone={row.status === 'Returned' ? 'warning' : row.status === 'Draft' || row.status === 'Estimated' || !row.evidence ? 'warning' : 'info'}>{statusLabel}</Status></td>
              <td>{owner}</td>
              <td><a className="data-entry-open-record" href={recordHref(row, filters)} aria-label={`Open ${row.id}`}><ChevronRight size={19} aria-hidden="true" /></a></td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
      <footer className="data-entry-attention-footer">Showing {attention.length ? `1–${attention.length} of ${attention.length}` : '0 records'}</footer>
    </section>
  </div>;
}
