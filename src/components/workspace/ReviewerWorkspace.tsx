import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { AlertTriangle, BarChart3, Check, ChevronRight, Clock3, Columns3, FileText, List, Search, ShieldCheck, Upload } from 'lucide-react';
import { activityQuantityFor, downloadLedger, ledgerNumber, ledgerScopes, ledgerStatuses, scopeName, siteFor, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import type { DemoAuditEvent, DemoCalculationRun } from '../../data/demoBackend';
import { Button, Status } from './Controls';
import type { OrganisationSetupState } from './SetupPages';
import type { Page } from './navigation';
import { VerifierReportBuilder } from './VerifierReportBuilder';

type Finding = { id: string; title: string; detail: string; severity: 'Low' | 'Medium' | 'High'; blocking: boolean; owner: string; due: string; status: 'Open' | 'Answered' | 'Resolved'; response?: string };
type PortalState = { accepted: boolean; reviewerName: string; reviewerOrg: string; registration: string; framework: string; independence: boolean; packageState: 'In verification' | 'Returned' | 'Completed' | 'Rejected'; version: number; conclusion: string; document: string; findings: Finding[]; history: { label: string; date: string }[] };
const portalKey = (organisation: string, year: number) => `tula-independent-review-workspace-v1:${encodeURIComponent(organisation.trim().toLowerCase())}:${year}`;
const releasedReportsKey = (organisation: string, year: number) => `tula-verifier-released-reports-v1:${encodeURIComponent(organisation.trim().toLowerCase())}:${year}`;

function initialPortal(rows: DemoRecord[], year: number): PortalState {
  const records = rows.slice(0, 2);
  return {
    accepted: false, reviewerName: '', reviewerOrg: '', registration: '', framework: 'GHG Protocol Corporate Standard', independence: false,
    packageState: 'In verification', version: 2, conclusion: '', document: '',
    findings: records.map((row, index) => ({ id: `F-${year}-${index + 1}`, title: index ? 'Confirm emission factor reference' : 'Confirm supporting evidence', detail: index ? `Confirm the factor source and calculation basis for ${row.id}.` : `Please confirm the evidence for ${row.id} supports the reported activity and period.`, severity: index ? 'Medium' : 'High', blocking: index === 0, owner: 'Tenant Admin', due: new Date(Date.now() + (index + 5) * 86400000).toISOString().slice(0, 10), status: index ? 'Answered' : 'Open', response: index ? 'The factor reference and calculation basis are included in the submitted package.' : undefined })),
    history: [{ label: 'Package submitted for external verification', date: new Date().toISOString() }],
  };
}

function loadPortal(rows: DemoRecord[], year: number, organisation: string): PortalState {
  try {
    const value = JSON.parse(localStorage.getItem(portalKey(organisation, year)) ?? 'null') as Partial<PortalState> | null;
    if (value && typeof value === 'object' && Array.isArray(value.findings) && Array.isArray(value.history)) {
      const migratedState = String(value.packageState) === 'In review' ? 'In verification' : value.packageState;
      return { ...initialPortal(rows, year), ...value, packageState: migratedState, findings: value.findings, history: value.history } as PortalState;
    }
  } catch { /* Continue with local fixture if browser storage is unavailable. */ }
  return initialPortal(rows, year);
}

function VerifierActivityRecords({ rows, filters }: { rows: DemoRecord[]; filters: LedgerFilters }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [site, setSite] = useState('');
  const [scope, setScope] = useState('');
  const [page, setPage] = useState(1);
  const [visible, setVisible] = useState({ activity: true, site: true, period: true, quantity: true, status: true, owner: true });
  const pageSize = 10;
  const scoped = rows.filter(row => {
    const source = sourceFor(row);
    return (!status || row.status === status) && (!site || row.site === site) && (!scope || source.scope === scope) &&
      [row.id, row.date, row.category, row.sourceLabel ?? source.name, siteFor(row).name, row.status].join(' ').toLowerCase().includes(search.toLowerCase());
  }).sort((a, b) => b.date.localeCompare(a.date));
  const pageCount = Math.max(1, Math.ceil(scoped.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const pageRows = scoped.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const changeFilter = (setter: (value: string) => void) => (value: string) => { setter(value); setPage(1); };

  return <section className="reporting-card records-page reviewer-records-page data-entry-attention-card">
    <header className="ledger-card-heading"><div><h2>Activity records</h2><p>{scoped.length} {scoped.length === 1 ? 'record' : 'records'}</p></div><div className="ledger-card-actions"><details className="ledger-column-picker"><summary><Columns3 size={17} aria-hidden="true" />Columns</summary><div role="group" aria-label="Visible activity record columns">{(Object.keys(visible) as (keyof typeof visible)[]).map(column => <label key={column}><input type="checkbox" checked={visible[column]} onChange={event => setVisible(current => ({ ...current, [column]: event.target.checked }))} />{column === 'activity' ? 'Activity / source' : column === 'owner' ? 'Next action owner' : column[0].toUpperCase() + column.slice(1)}</label>)}</div></details><Button variant="secondary" onClick={() => downloadLedger(scoped, filters)}>Export</Button></div></header>
    <div className="ledger-filter-bar">
      <label className="ledger-search"><Search size={18} aria-hidden="true" /><span className="visually-hidden">Search activity records</span><input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} placeholder="Search records…" /></label>
      <label className="ledger-select"><span className="visually-hidden">Filter by status</span><select aria-label="Filter by status" value={status} onChange={event => changeFilter(setStatus)(event.target.value)}><option value="">All statuses</option>{ledgerStatuses.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <label className="ledger-select"><span className="visually-hidden">Filter by site</span><select aria-label="Filter by site" value={site} onChange={event => changeFilter(setSite)(event.target.value)}><option value="">All sites</option>{[...new Set(rows.map(row => row.site))].map(id => <option key={id} value={id}>{siteFor(rows.find(row => row.site === id)!).name}</option>)}</select></label>
      <label className="ledger-select"><span className="visually-hidden">Filter by scope</span><select aria-label="Filter by scope" value={scope} onChange={event => changeFilter(setScope)(event.target.value)}><option value="">All scopes</option>{ledgerScopes.map(item => <option key={item} value={item}>{scopeName(item)}</option>)}</select></label>
      {(search || status || site || scope) && <Button variant="tertiary" onClick={() => { setSearch(''); setStatus(''); setSite(''); setScope(''); setPage(1); }}>Clear</Button>}
    </div>
    {!scoped.length ? <p className="ledger-empty" role="status">No activity records match these filters.</p> : <>
      <div className="table-scroll" role="region" aria-label="Filtered activity records" tabIndex={0}><table className="reporting-ledger activity-records-table"><thead><tr>
        {visible.activity && <th scope="col">Activity / source</th>}{visible.site && <th scope="col">Site</th>}{visible.period && <th scope="col">Period</th>}{visible.quantity && <th scope="col">Quantity</th>}{visible.status && <th scope="col">Status</th>}{visible.owner && <th scope="col">Next action owner</th>}<th scope="col" className="ledger-open-column"><span className="visually-hidden">Open record</span></th>
      </tr></thead><tbody>{pageRows.map(row => { const source = sourceFor(row); const owner = ['Draft', 'Estimated', 'Returned'].includes(row.status) ? 'Data Entry' : row.status === 'Awaiting review' ? 'Reviewer' : 'Tenant Admin'; return <tr key={row.id}>
        {visible.activity && <th scope="row" className="activity-cell"><a className="activity-record-button" href={`#evidence?record=${encodeURIComponent(row.id)}`}><strong>{row.category ?? row.sourceLabel ?? source.name}</strong><span>{scopeName(source.scope)} · Rev {row.revision ?? 1}</span></a></th>}{visible.site && <td>{siteFor(row).name}</td>}{visible.period && <td>{row.date.slice(0, 7)}</td>}{visible.quantity && <td className="activity-quantity">{ledgerNumber(activityQuantityFor(row).value)} {activityQuantityFor(row).unit}</td>}{visible.status && <td><Status tone={row.status === 'Approved' ? 'success' : row.status === 'Returned' ? 'warning' : row.status === 'Draft' ? 'inactive' : row.status === 'Awaiting review' ? 'info' : 'warning'}>{row.status === 'Awaiting review' ? 'In review' : row.status}</Status></td>}{visible.owner && <td>{owner}</td>}<td className="ledger-open-column"><a className="record-open-button" href={`#evidence?record=${encodeURIComponent(row.id)}`} aria-label={`Open ${row.id}`}><ChevronRight size={18} aria-hidden="true" /></a></td>
      </tr>; })}</tbody></table></div>
      <footer className="ledger-pagination"><span>Showing {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, scoped.length)} of {scoped.length}</span><nav aria-label="Activity record pages"><button type="button" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>‹</button>{Array.from({ length: pageCount }, (_, index) => index + 1).slice(Math.max(0, currentPage - 3), Math.max(0, currentPage - 3) + Math.min(5, pageCount)).map(number => <button type="button" key={number} aria-current={currentPage === number ? 'page' : undefined} onClick={() => setPage(number)}>{number}</button>)}<button type="button" aria-label="Next page" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>›</button></nav></footer>
    </>}
  </section>;
}

export function ReviewerHome({ rows, filters, organisation }: { rows: DemoRecord[]; filters: LedgerFilters; organisation: string }) {
  const portal = loadPortal(rows, filters.year, organisation);
  const emissions = sumTonnes(rows, filters.basis);
  const findings = portal.findings.filter(item => item.status !== 'Resolved').length;
  const awaiting = rows.filter(row => row.status === 'Awaiting review').length;
  const returned = rows.filter(row => row.status === 'Returned').length;
  const snapshotStatus = portal.packageState === 'Completed' ? 'Report issued' : portal.packageState === 'Returned' ? 'Clarification requested' : portal.packageState === 'Rejected' ? 'Rejected' : 'Package submitted';
  const snapshotTone = portal.packageState === 'Completed' ? 'success' : portal.packageState === 'Returned' ? 'warning' : portal.packageState === 'Rejected' ? 'error' : 'info';
  const cards = [
    { label: 'Assigned emissions', value: <>{ledgerNumber(emissions)} <small>tCO₂e</small></>, note: 'Current reporting period', icon: BarChart3, href: '#records' },
    { label: 'Records', value: rows.length, note: 'Across accessible sites', icon: List, href: '#records' },
    { label: 'Awaiting review', value: awaiting || (portal.packageState === 'In verification' ? 1 : 0), note: 'Verification queue', icon: Clock3, href: '#review' },
    { label: 'Open corrections', value: Math.max(returned, findings), note: findings || returned ? 'Requires attention' : 'No corrections requested', icon: AlertTriangle, href: '#queries' },
  ];
  return <div className="reviewer-home">
    <header className="reviewer-overview-header"><div><h2>Verification workspace</h2><p>{organisation || 'Organisation'} · FY {filters.year}</p></div><a className="action action--primary" href="#review">Open verification <ChevronRight size={17} aria-hidden="true" /></a></header>
    <div className="data-entry-summary-grid reviewer-summary-grid-cards" aria-label="Verification summary">
      {cards.map(({ label, value, note, icon: Icon, href }) => <a className="data-entry-summary-card reviewer-summary-card" href={href} key={label}>
        <span className="data-entry-summary-label">{label}<Icon size={20} aria-hidden="true" /></span>
        <strong className="data-entry-summary-value">{value}</strong>
        <span className="data-entry-summary-note">{note}<span className="data-entry-summary-arrow" aria-hidden="true"><ChevronRight size={18} /></span></span>
      </a>)}
    </div>
    <section className="data-entry-attention-card verifier-snapshots-card" aria-labelledby="verifier-snapshots-title">
      <header className="data-entry-attention-heading"><div><h2 id="verifier-snapshots-title">Verification snapshots</h2><p>Locked inventory snapshot submitted for independent verification</p></div></header>
      <div className="data-entry-attention-table-wrap"><table className="data-entry-attention-table verifier-snapshots-table"><thead><tr><th scope="col">Package</th><th scope="col">Period</th><th scope="col">Version</th><th scope="col">Records</th><th scope="col">Snapshot tCO₂e</th><th scope="col">Status</th><th scope="col"><span className="visually-hidden">Open package</span></th></tr></thead>
        <tbody><tr><td><a className="data-entry-record-link" href="#review"><strong>{`FY ${filters.year} · ${organisation || 'Inventory'} package`}</strong></a></td><td>FY {filters.year}</td><td>v{portal.version}</td><td>{rows.length}</td><td>{ledgerNumber(emissions)}</td><td><Status tone={snapshotTone}>{snapshotStatus}</Status></td><td><a className="data-entry-open-record" href="#review" aria-label="Open verification package"><ChevronRight size={19} aria-hidden="true" /></a></td></tr></tbody>
      </table></div>
      {!portal.accepted && <p className="verifier-snapshot-note"><ShieldCheck size={16} aria-hidden="true" /> Accept the engagement and independence declaration to open the submitted snapshot.</p>}
    </section>
  </div>;
}

export function ReviewerWorkspace({ page, rows, filters, organisation, setup, audit, calculationRun, stale, actor = 'Verifier' }: { page: Page; rows: DemoRecord[]; filters: LedgerFilters; organisation: string; setup: OrganisationSetupState; audit: DemoAuditEvent[]; calculationRun?: DemoCalculationRun; stale: boolean; actor?: 'Verifier' | 'Reviewer' | 'Tenant Admin' }) {
  const workspaceKey = portalKey(organisation, filters.year);
  const reportKey = releasedReportsKey(organisation, filters.year);
  const [portalCache, setPortalCache] = useState(() => ({ key: workspaceKey, value: loadPortal(rows, filters.year, organisation) }));
  const portal = portalCache.key === workspaceKey ? portalCache.value : loadPortal(rows, filters.year, organisation);
  const setPortal: Dispatch<SetStateAction<PortalState>> = action => setPortalCache(current => {
    const currentValue = current.key === workspaceKey ? current.value : loadPortal(rows, filters.year, organisation);
    return { key: workspaceKey, value: typeof action === 'function' ? action(currentValue) : action };
  });
  const [notice, setNotice] = useState('');
  const [fileName, setFileName] = useState('');
  const [packageDecision, setPackageDecision] = useState<'Returned' | 'Rejected' | null>(null);
  const [releasedCache, setReleasedCache] = useState(() => {
    try { const saved = JSON.parse(localStorage.getItem(reportKey) ?? '[]'); return { key: reportKey, value: Array.isArray(saved) ? saved.filter((item): item is string => typeof item === 'string') : [] }; } catch { return { key: reportKey, value: [] as string[] }; }
  });
  const releasedReports = releasedCache.key === reportKey ? releasedCache.value : [];
  const setReleasedReports: Dispatch<SetStateAction<string[]>> = action => setReleasedCache(current => {
    const currentValue = current.key === reportKey ? current.value : [];
    return { key: reportKey, value: typeof action === 'function' ? action(currentValue) : action };
  });
  const acceptedRows = useMemo(() => rows.filter(row => row.status === 'Approved'), [rows]);
  const openBlocking = portal.findings.some(item => item.blocking && item.status !== 'Resolved');
  const packageReady = acceptedRows.length === rows.length && rows.length > 0 && rows.every(row => row.evidence) && !stale && !!calculationRun;
  useEffect(() => { if (portalCache.key === workspaceKey) try { localStorage.setItem(workspaceKey, JSON.stringify(portalCache.value)); } catch { /* Keep the workflow active for this session. */ } }, [portalCache, workspaceKey]);
  useEffect(() => { if (releasedCache.key === reportKey) try { localStorage.setItem(reportKey, JSON.stringify(releasedCache.value)); } catch { /* Keep the report list available for this session. */ } }, [releasedCache, reportKey]);
  const updatePortal = (next: PortalState, message: string) => { setPortal(next); setNotice(message); };

  const requiresAcceptance = actor === 'Verifier' && page !== 'review' && !portal.accepted;

  return <div className="reviewer-workspace">
    {actor === 'Verifier' && page !== 'records' && <div className="reviewer-workspace-top"><div><span className="reviewer-eyebrow"><ShieldCheck size={16} aria-hidden="true" /> External verification</span><h2>{page === 'review' ? 'Engagement' : page === 'evidence' ? 'Evidence & calculations' : page === 'queries' ? 'Verification findings' : 'Verification report'}</h2></div><Status tone={portal.packageState === 'Completed' ? 'success' : portal.packageState === 'Returned' ? 'warning' : 'info'}>{portal.packageState}</Status></div>}
    {notice && <p className="reviewer-notice" role="status">{notice}</p>}

    {requiresAcceptance && <section className="reviewer-panel reviewer-access-locked"><h3>Accept the engagement to continue</h3><p>Review access is limited to the submitted package and opens after you confirm the assignment and independence declaration.</p><a className="action action--secondary" href="#review">Open engagement</a></section>}

    {page === 'review' && <>
      {!portal.accepted ? <section className="reviewer-panel reviewer-invitation"><div className="reviewer-section-heading"><div><h3>Verification assignment</h3><p>{organisation} · FY {filters.year} · Package v{portal.version}.0</p></div><Status tone="warning">Acceptance required</Status></div>
        <div className="reviewer-callout"><strong>Assignment confirmation</strong><span>Confirm your identity, professional registration, independence, review scope and engagement dates before opening the package.</span></div>
        <form className="reviewer-onboarding-form" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); const independence = form.get('independence') === 'on'; if (!independence) { setNotice('Confirm independence to accept this engagement.'); return; } updatePortal({ ...portal, accepted: true, reviewerName: String(form.get('name')), reviewerOrg: String(form.get('reviewerOrg')), registration: String(form.get('registration')), framework: String(form.get('framework')), independence, history: [...portal.history, { label: 'Verifier accepted assignment and independence declaration', date: new Date().toISOString() }] }, 'Engagement accepted. Review access is limited to this submitted package.'); }}>
          <label className="control"><span>Verifier name</span><input name="name" required defaultValue={portal.reviewerName} /></label><label className="control"><span>Provider organisation</span><input name="reviewerOrg" required defaultValue={portal.reviewerOrg} /></label>
          <label className="control"><span>Professional registration (if applicable)</span><input name="registration" defaultValue={portal.registration} placeholder="Registration or accreditation reference" /></label><label className="control"><span>Applicable framework</span><select name="framework" defaultValue={portal.framework}><option>GHG Protocol Corporate Standard</option><option>ISO 14064-3</option><option>Other scheme</option></select></label>
          <label className="reviewer-check-field"><input type="checkbox" name="independence" required /><span>I confirm there is no conflict of interest for this engagement.</span></label>
          <div className="reviewer-scope-summary"><span>Scope</span><strong>Organisation inventory · FY {filters.year} · {new Set(rows.map(row => row.site)).size} facilities</strong><span>Access</span><strong>Until the engagement end date</strong></div>
          <Button type="submit">Accept assignment</Button>
        </form>
      </section> : <>
        <section className="reviewer-panel reviewer-package-summary"><div className="reviewer-section-heading"><div><h3>{organisation} · FY {filters.year}</h3><p>Submitted emissions inventory · Package v{portal.version}.0</p></div><Status tone={packageReady ? 'success' : 'warning'}>{packageReady ? 'Ready to conclude' : 'Verification in progress'}</Status></div>
          <dl className="reviewer-summary-grid"><div><dt>Facilities</dt><dd>{new Set(rows.map(row => row.site)).size}</dd></div><div><dt>Submitted emissions</dt><dd>{ledgerNumber(sumTonnes(rows, filters.basis))} tCO₂e</dd></div><div><dt>Calculation</dt><dd>{calculationRun ? `${calculationRun.id}${stale ? ' · stale' : ''}` : 'Unavailable'}</dd></div><div><dt>Internal verification</dt><dd>{acceptedRows.length} of {rows.length} records approved</dd></div></dl>
        </section>
        <section className="reviewer-panel reviewer-decision-panel"><div className="reviewer-section-heading"><div><h3>Verification outcome</h3><p>Complete checks and resolve blocking findings before issuing the report.</p></div><Status tone={packageReady && !openBlocking ? 'success' : 'warning'}>{packageReady && !openBlocking ? 'Ready to conclude' : 'Checks outstanding'}</Status></div>
          {portal.packageState === 'Returned' && <div className="reviewer-callout" role="status"><strong>Revised package expected</strong><span>The organisation must correct findings and complete internal re-verification before resubmitting.</span><Button disabled={!packageReady || portal.findings.some(item => item.status !== 'Resolved')} onClick={() => updatePortal({ ...portal, packageState: 'In verification', version: portal.version + 1, conclusion: '', history: [...portal.history, { label: `Revised package v${portal.version + 1}.0 received for reassessment`, date: new Date().toISOString() }] }, 'Revised package opened for reassessment.')}>Reassess revised package</Button></div>}
          {portal.packageState === 'In verification' && !packageDecision && <div className="reviewer-decision-actions"><Button variant="secondary" onClick={() => setPackageDecision('Returned')}>Return for correction</Button><Button variant="tertiary" onClick={() => setPackageDecision('Rejected')}>Reject package</Button></div>}
          {portal.packageState === 'In verification' && packageDecision && <form className="reviewer-package-decision-form" onSubmit={event => { event.preventDefault(); const reason = String(new FormData(event.currentTarget).get('reason')).trim(); if (!reason) return; const next = { ...portal, packageState: packageDecision, history: [...portal.history, { label: `Package ${packageDecision.toLowerCase()}: ${reason}`, date: new Date().toISOString() }] }; updatePortal(next, packageDecision === 'Returned' ? 'Package returned. The organisation must correct and internally re-verify before resubmission.' : 'Package rejection recorded with a reason.'); setPackageDecision(null); }}><label className="control"><span>{packageDecision === 'Returned' ? 'Corrections required' : 'Reason for rejection'}</span><textarea name="reason" rows={3} maxLength={1000} required autoFocus /></label><div className="reviewer-decision-actions"><Button type="submit">Confirm {packageDecision === 'Returned' ? 'return' : 'rejection'}</Button><Button type="button" variant="tertiary" onClick={() => setPackageDecision(null)}>Cancel</Button></div></form>}
          {portal.packageState === 'In verification' && <label className="control reviewer-conclusion-select"><span>Verification outcome</span><select value={portal.conclusion} onChange={event => setPortal({ ...portal, conclusion: event.target.value })}><option value="">Choose outcome</option><option>Verified</option><option>Verified with observations</option><option>Not verified</option></select></label>}
          <div className="reviewer-credential-lock"><ShieldCheck aria-hidden="true" /><span><strong>Credential validation required for official release</strong><small>Provider credentials and signed report authenticity must be confirmed through an authorised service.</small></span></div>
        </section>
      </>}
    </>}

    {page === 'records' && !requiresAcceptance && <VerifierActivityRecords rows={rows} filters={filters} />}

    {page === 'evidence' && !requiresAcceptance && <div className="reviewer-evidence-grid"><section className="reviewer-panel"><div className="reviewer-section-heading"><div><h3>Boundary &amp; methodology</h3></div></div><dl className="reviewer-summary-grid"><div><dt>Consolidation approach</dt><dd>{setup.boundaryMethod}</dd></div><div><dt>Boundary coverage</dt><dd>{setup.boundary}</dd></div><div><dt>Base year</dt><dd>{setup.boundaryBaseYear}</dd></div><div><dt>Effective date</dt><dd>{setup.boundaryEffectiveFrom || 'Not provided'}</dd></div><div><dt>Factor library</dt><dd>{calculationRun?.factorLibrary ?? 'Not included'}</dd></div><div><dt>Factor version</dt><dd>{calculationRun?.factorVersion ?? 'Not included'}</dd></div><div><dt>GWP standard</dt><dd>{calculationRun?.gwpSet ?? 'Not included'}</dd></div><div><dt>Calculation revision</dt><dd>{calculationRun ? `${calculationRun.revision}${stale ? ' · stale' : ''}` : 'No run'}</dd></div></dl></section><section className="reviewer-panel"><div className="reviewer-section-heading"><div><h3>Evidence register</h3></div><Status tone="info">{rows.filter(row => row.evidence).length} references</Status></div><ul className="reviewer-evidence-list">{rows.filter(row => row.evidence).map(row => <li key={row.id}><FileText aria-hidden="true" /><span><strong>{row.evidenceName ?? `Evidence reference for ${row.id}`}</strong><small>{row.id} · {siteFor(row).name} · {row.date}</small></span><span>Filename reference</span></li>)}</ul><p className="reviewer-readonly-note">Only filenames are available in this workspace.</p></section><section className="reviewer-panel"><div className="reviewer-section-heading"><div><h3>Internal verification history</h3></div></div>{audit.filter(event => event.year === filters.year).length ? <ol className="reviewer-timeline">{audit.filter(event => event.year === filters.year).map(event => <li key={event.id}><span>{event.action}</span><small>{event.record} · {new Date(event.createdAt).toLocaleString()} · {event.actor}</small></li>)}</ol> : <p className="reviewer-empty-inline">No internal verification events.</p>}</section></div>}

    {page === 'queries' && !requiresAcceptance && <section className="reviewer-panel reviewer-findings"><div className="reviewer-section-heading"><div><h3>Verification findings</h3></div><Status tone={portal.findings.some(item => item.status !== 'Resolved') ? 'warning' : 'success'}>{portal.findings.filter(item => item.status !== 'Resolved').length} unresolved</Status></div>
      {actor === 'Verifier' && portal.packageState === 'In verification' && <form className="reviewer-finding-form" onSubmit={event => { event.preventDefault(); const form = new FormData(event.currentTarget); const title = String(form.get('title')).trim(); const detail = String(form.get('detail')).trim(); if (!title || !detail) return; const finding: Finding = { id: `F-${Date.now()}`, title, detail, severity: String(form.get('severity')) as Finding['severity'], blocking: form.get('blocking') === 'on', owner: String(form.get('owner')), due: String(form.get('due')), status: 'Open' }; setPortal({ ...portal, findings: [finding, ...portal.findings], history: [...portal.history, { label: `Finding raised: ${title}`, date: new Date().toISOString() }] }); event.currentTarget.reset(); setNotice('Finding saved and added to the engagement.'); }}>
        <label className="control"><span>Finding</span><input name="title" required maxLength={120} placeholder="Short title" /></label><label className="control"><span>Severity</span><select name="severity"><option>Low</option><option>Medium</option><option>High</option></select></label><label className="control"><span>Responsible party</span><select name="owner"><option>Tenant Admin</option><option>Data Entry owner</option></select></label><label className="control"><span>Due date</span><input name="due" type="date" required defaultValue={new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)} /></label><label className="control reviewer-finding-detail"><span>Evidence requested / expected correction</span><textarea name="detail" rows={3} required maxLength={1000} placeholder="Describe what must be provided or corrected." /></label><label className="reviewer-check-field"><input type="checkbox" name="blocking" /><span>Blocks the verification conclusion</span></label><Button type="submit">Raise finding</Button>
      </form>}
      <div className="reviewer-finding-list">{portal.findings.map(finding => <article key={finding.id}><div className="reviewer-finding-title"><div><span>{finding.id}</span><h4>{finding.title}</h4></div><Status tone={finding.status === 'Resolved' ? 'success' : finding.status === 'Open' ? finding.severity === 'High' ? 'error' : 'warning' : 'info'}>{finding.status}</Status></div><p>{finding.detail}</p><div className="reviewer-finding-meta"><span>{finding.severity}{finding.blocking ? ' · Blocking' : ''}</span><span>Owner: {finding.owner}</span><span>Due: {finding.due || 'Not set'}</span></div>{finding.response && <div className="reviewer-response"><strong>Organisation response</strong><p>{finding.response}</p></div>}{(actor === 'Reviewer' || actor === 'Tenant Admin') && finding.status !== 'Resolved' && <form className="reviewer-response-form" onSubmit={event => { event.preventDefault(); const response = String(new FormData(event.currentTarget).get('response')).trim(); if (!response) return; setPortal({ ...portal, findings: portal.findings.map(item => item.id === finding.id ? { ...item, response, status: 'Answered' } : item), history: [...portal.history, { label: `Response received for ${finding.id}`, date: new Date().toISOString() }] }); setNotice('Response recorded. Reassess the updated package before resolving this finding.'); }}><label className="control"><span>Tenant response</span><textarea name="response" rows={2} maxLength={1000} required placeholder="Read the correction or clarification supplied by the tenant." /></label><Button variant="secondary" type="submit">Record response</Button></form>}{actor === 'Verifier' && finding.status === 'Answered' && ['In verification', 'Returned'].includes(portal.packageState) && <Button variant="secondary" onClick={() => { setPortal({ ...portal, findings: portal.findings.map(item => item.id === finding.id ? { ...item, status: 'Resolved' } : item), history: [...portal.history, { label: `Finding ${finding.id} reassessed and resolved`, date: new Date().toISOString() }] }); setNotice('Correction reassessed and finding resolved.'); }}>Confirm correction</Button>}</article>)}</div>{(actor === 'Reviewer' || actor === 'Tenant Admin') && portal.packageState === 'Returned' && portal.findings.some(item => item.status === 'Answered') && <div className="reviewer-callout"><strong>Revised package required</strong><span>The organisation must correct source records and complete internal re-verification before the external verifier can reassess them.</span></div>}
    </section>}

    {page === 'filings' && !requiresAcceptance && <><div className="reviewer-documents-grid"><section className="reviewer-panel"><div className="reviewer-section-heading"><div><h3>Verification conclusion</h3></div><Status tone={portal.packageState === 'Completed' ? 'success' : 'info'}>{portal.packageState === 'Completed' ? 'Engagement complete' : 'In progress'}</Status></div><dl className="reviewer-summary-grid"><div><dt>Organisation</dt><dd>{organisation}</dd></div><div><dt>Reporting period</dt><dd>FY {filters.year}</dd></div><div><dt>Gross emissions assessed</dt><dd>{ledgerNumber(sumTonnes(rows, filters.basis))} tCO₂e</dd></div><div><dt>Package</dt><dd>v{portal.version}.0</dd></div><div><dt>Conclusion</dt><dd>{portal.conclusion || 'Not recorded'}</dd></div><div><dt>Unresolved blocking findings</dt><dd>{portal.findings.filter(item => item.blocking && item.status !== 'Resolved').length}</dd></div></dl>
        {portal.packageState === 'In verification' && <div className="reviewer-decision-actions"><Button disabled={!packageReady || openBlocking || !portal.conclusion} onClick={() => updatePortal({ ...portal, packageState: 'Completed', history: [...portal.history, { label: `Conclusion recorded: ${portal.conclusion}`, date: new Date().toISOString() }, { label: 'Verification marked complete', date: new Date().toISOString() }] }, 'Conclusion saved. No official verification has been issued.')}>Record conclusion</Button></div>}
        {portal.packageState === 'Rejected' && <div className="reviewer-callout is-error"><strong>Package rejected</strong><span>The engagement is closed. The tenant must submit a new package to begin another review.</span></div>}
      </section><section className="reviewer-panel"><div className="reviewer-section-heading"><div><h3>Verifier report file reference</h3></div></div><div className="reviewer-callout"><strong>Filename reference</strong><span>File contents and signatures are not available for verification in this workspace.</span></div><label className="reviewer-upload"><Upload aria-hidden="true"/><span><strong>Choose a PDF to reference</strong><small>PDF · up to 10 MB</small></span><input type="file" accept=".pdf,application/pdf" onChange={event => { const file = event.currentTarget.files?.[0]; setFileName(file && file.size <= 10 * 1024 * 1024 && file.type === 'application/pdf' ? file.name : ''); if (file && (file.size > 10 * 1024 * 1024 || file.type !== 'application/pdf')) setNotice('Choose a PDF under 10 MB. Only its filename is recorded here.'); }} /></label>{fileName && <div className="reviewer-upload-ready"><FileText aria-hidden="true"/><span>{fileName}</span><Button variant="secondary" disabled={portal.packageState !== 'Completed'} onClick={() => updatePortal({ ...portal, document: fileName, history: [...portal.history, { label: `PDF filename recorded: ${fileName}`, date: new Date().toISOString() }] }, 'PDF filename reference saved. File contents and signature were not uploaded or verified.')}>Save filename reference</Button></div>}{portal.document && <div className="reviewer-upload-ready"><Check aria-hidden="true"/><span>{portal.document} · filename reference</span></div>}</section>
      <section className="reviewer-panel reviewer-engagement-history"><div className="reviewer-section-heading"><div><h3>Engagement history</h3></div></div><ol className="reviewer-timeline">{portal.history.map((item, index) => <li key={`${item.label}-${index}`}><span>{item.label}</span><small>{new Date(item.date).toLocaleString()}</small></li>)}</ol></section></div>
      <VerifierReportBuilder
        organisation={organisation}
        rows={rows}
        filters={filters}
        setup={setup}
        run={calculationRun}
        version={portal.version}
        conclusion={portal.conclusion}
        packageReady={packageReady && !openBlocking && portal.packageState === 'Completed'}
        released={releasedReports}
        onRelease={name => {
          setReleasedReports(current => [...current, name]);
          setPortal(current => ({ ...current, history: [...current.history, { label: `Report release recorded: ${name}`, date: new Date().toISOString() }] }));
        }}
      />
    </>}
  </div>;
}
