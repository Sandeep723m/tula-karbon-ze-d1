import { useEffect, useMemo, useState, type Dispatch, type SetStateAction } from 'react';
import { Check, ChevronRight, FileText, ShieldCheck, Upload } from 'lucide-react';
import { ledgerNumber, scopeName, siteFor, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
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

export function ReviewerHome({ rows, filters, organisation }: { rows: DemoRecord[]; filters: LedgerFilters; organisation: string }) {
  const portal = loadPortal(rows, filters.year, organisation);
  const facilities = new Set(rows.map(row => row.site)).size;
  const emissions = sumTonnes(rows, filters.basis);
  const findings = portal.findings.filter(item => item.status !== 'Resolved').length;
  return <div className="reviewer-home">
    <section className="reviewer-engagement-overview">
      <div className="reviewer-overview-heading"><div><span className="reviewer-eyebrow"><ShieldCheck size={17} aria-hidden="true" /> Third-party verification</span><h2>Submitted packages</h2></div><Status tone={portal.packageState === 'Completed' ? 'success' : portal.packageState === 'Returned' ? 'warning' : 'info'}>{portal.packageState}</Status></div>
      <div className="reviewer-stats"><article><strong>{portal.packageState === 'Completed' || portal.packageState === 'Rejected' ? 0 : 1}</strong><span>Assigned</span></article><article><strong>{portal.packageState === 'In verification' ? 1 : 0}</strong><span>In verification</span></article><article><strong>{portal.packageState === 'Completed' ? 1 : 0}</strong><span>Completed</span></article></div>
      <article className="reviewer-engagement-card"><div className="reviewer-engagement-card-heading"><div><h3>{organisation || 'Organisation'}</h3><p>Organisation-level GHG inventory</p></div><Status tone={portal.packageState === 'Completed' ? 'success' : portal.packageState === 'Returned' ? 'warning' : 'info'}>{portal.packageState}</Status></div>
        <div className="reviewer-package-meta"><div><span>Reporting period</span><strong>FY {filters.year}</strong></div><div><span>Facilities</span><strong>{facilities} included</strong></div></div>
        {portal.accepted ? <>
          <div className="reviewer-emissions"><span>Submitted gross emissions</span><strong>{ledgerNumber(emissions)} <small>tCO₂e</small></strong></div>
          <div className="reviewer-card-footer"><span>Package version <strong>v{portal.version}.0</strong></span><span>Unresolved findings <strong data-attention={findings > 0}>{findings}</strong></span></div>
          <a className="action action--primary reviewer-open-link" href="#review">Open verification package <ChevronRight size={18} aria-hidden="true" /></a>
          <nav className="reviewer-home-links" aria-label="Verification workspace">
            <a href="#records">Submitted inventory</a><a href="#evidence">Evidence &amp; calculations</a><a href="#queries">Findings</a><a href="#filings">Reports</a>
          </nav>
        </> : <div className="reviewer-invitation-pending"><div><strong>Accept the engagement</strong><span>Confirm assignment and independence before opening this package.</span></div><a className="action action--primary" href="#review">Review engagement <ChevronRight size={18} aria-hidden="true" /></a></div>}
      </article>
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
    {actor === 'Verifier' && <div className="reviewer-workspace-top"><div><span className="reviewer-eyebrow"><ShieldCheck size={16} aria-hidden="true" /> External verification</span><h2>{page === 'review' ? 'Engagement' : page === 'records' ? 'Submitted inventory' : page === 'evidence' ? 'Evidence & calculations' : page === 'queries' ? 'Verification findings' : 'Verification report'}</h2></div><Status tone={portal.packageState === 'Completed' ? 'success' : portal.packageState === 'Returned' ? 'warning' : 'info'}>{portal.packageState}</Status></div>}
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

    {page === 'records' && !requiresAcceptance && <section className="reviewer-panel"><div className="reviewer-section-heading"><div><h3>Submitted activity records</h3><p>Read-only · FY {filters.year}</p></div><Status tone="info">{rows.length} records</Status></div><div className="table-scroll"><table><thead><tr><th>Record</th><th>Facility</th><th>Source / scope</th><th>Period</th><th className="numeric">tCO₂e</th><th>Evidence reference</th><th>Status</th></tr></thead><tbody>{rows.map(row => <tr key={row.id}><th>{row.id}</th><td>{siteFor(row).name}</td><td>{row.sourceLabel ?? sourceFor(row).name}<small className="reviewer-table-sub">{scopeName(sourceFor(row).scope)}</small></td><td>{row.periodStart ?? row.date}{row.periodEnd ? ` – ${row.periodEnd}` : ''}</td><td className="numeric">{tonnesFor(row, filters.basis) === undefined ? 'Unavailable' : ledgerNumber(tonnesFor(row, filters.basis) ?? 0)}</td><td>{row.evidence ? row.evidenceName ?? 'Filename reference' : 'Missing'}</td><td>{row.status}</td></tr>)}</tbody></table></div></section>}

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
