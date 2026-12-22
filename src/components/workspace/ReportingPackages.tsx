import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronRight, FileCheck2, FileText, LockKeyhole, Send, ShieldCheck } from 'lucide-react';
import { ledgerNumber, siteFor, sourceFor, sumTonnes, tonnesFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import type { DemoRole } from './profiles';
import { Button, Status } from './Controls';

type PackageStatus = 'Submitted' | 'In verification' | 'Returned' | 'Verified';
type PackageEvent = { id: string; type: 'submitted' | 'review-started' | 'returned' | 'verified'; message: string; createdAt: string };
type PackageRecord = { id: string; site: string; source: string; scope: string; date: string; quantity?: number; unit?: string; emissions: number; evidence: boolean; evidenceName?: string };
type PackageVersion = { id: string; organisation: string; year: number; version: number; status: PackageStatus; createdAt: string; submittedBy: string; recordCount: number; facilityCount: number; emissions: number; calculationId: string; records: PackageRecord[]; returnNote?: string; verifierPdf?: string; events: PackageEvent[] };
type ReportingPackage = PackageVersion & { priorVersions?: PackageVersion[] };
const key = (organisation: string, year: number) => `tula-reporting-package-v1:${encodeURIComponent(organisation.trim().toLowerCase())}:${year}`;
const changed = () => window.dispatchEvent(new Event('tula-reporting-package-updated'));
function loadPackage(organisation: string, year: number): ReportingPackage | null {
  try { const value = JSON.parse(localStorage.getItem(key(organisation, year)) ?? 'null'); return value && typeof value.id === 'string' ? value as ReportingPackage : null; } catch { return null; }
}
function savePackage(value: ReportingPackage) { try { localStorage.setItem(key(value.organisation, value.year), JSON.stringify(value)); changed(); return true; } catch { return false; } }
function saveVerifierReport(packageId: string, file: File) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('tula-reporting-documents', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('reports');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const transaction = request.result.transaction('reports', 'readwrite');
      transaction.objectStore('reports').put(file, packageId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
  });
}
function downloadVerifierReport(packageId: string, filename: string) {
  return new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('tula-reporting-documents', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      if (!request.result.objectStoreNames.contains('reports')) { reject(new Error('Report file is unavailable.')); return; }
      const transaction = request.result.transaction('reports', 'readonly');
      const get = transaction.objectStore('reports').get(packageId);
      get.onsuccess = () => {
        if (!(get.result instanceof Blob)) { reject(new Error('Report file is unavailable.')); return; }
        const url = URL.createObjectURL(get.result);
        const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000); resolve();
      };
      get.onerror = () => reject(get.error);
    };
  });
}

export function ReportingPackageFlow({ role, organisation, year, rows, basis, calculationId, calculationReady, periodClosed, stale }: {
  role: DemoRole; organisation: string; year: number; rows: DemoRecord[]; basis?: LedgerFilters['basis']; calculationId?: string; calculationReady: boolean; periodClosed: boolean; stale: boolean;
}) {
  const [revision, setRevision] = useState(0);
  const [returnNote, setReturnNote] = useState('');
  const [pdfName, setPdfName] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [reviewChecks, setReviewChecks] = useState<string[]>([]);
  const [reportError, setReportError] = useState('');
  const value = useMemo(() => { void revision; return loadPackage(organisation, year); }, [organisation, year, revision]);
  useEffect(() => {
    const refresh = () => setRevision(n => n + 1);
    window.addEventListener('storage', refresh); window.addEventListener('tula-reporting-package-updated', refresh);
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener('tula-reporting-package-updated', refresh); };
  }, []);

  const approved = rows.filter(row => row.status === 'Approved');
  const openItems = rows.filter(row => row.status !== 'Approved');
  const missingEvidence = approved.filter(row => !row.evidence);
  const ready = rows.length > 0 && approved.length === rows.length && missingEvidence.length === 0 && calculationReady && !stale && periodClosed;
  const packageState = value?.status;
  const isVerifier = role === 'Verifier';
  const isTenant = role === 'Tenant Admin';
  const recalculatedAfterReturn = !!(packageState === 'Returned' && calculationId && value?.calculationId !== calculationId);
  const canSubmitPackage = ready && (packageState !== 'Returned' || recalculatedAfterReturn);
  if (!isVerifier && !isTenant) return null;

  function transition(status: PackageStatus, extra: Partial<ReportingPackage>, type: PackageEvent['type'], message: string) {
    if (!value) return false;
    const saved = savePackage({ ...value, ...extra, status, events: [...value.events, { id: `${Date.now()}`, type, message, createdAt: new Date().toISOString() }] });
    setReportError(saved ? '' : 'The package update could not be saved in this browser. Check available storage and retry.');
    return saved;
  }
  function submit() {
    if (!canSubmitPackage || !calculationId) return;
    const prior = loadPackage(organisation, year);
    const next: ReportingPackage = {
      id: `PKG-${year}-${Date.now()}`, organisation, year, version: (prior?.version ?? 0) + 1, status: 'Submitted', createdAt: new Date().toISOString(),
      submittedBy: 'Tenant Admin', recordCount: approved.length, facilityCount: new Set(approved.map(row => row.site)).size,
      emissions: sumTonnes(approved, basis ?? 'location'), calculationId,
      records: approved.map(row => ({ id: row.id, site: siteFor(row).name, source: sourceFor(row).name, scope: sourceFor(row).scope.replace('scope', 'Scope '), date: row.date, quantity: row.quantity, unit: row.unit, emissions: tonnesFor(row, basis ?? 'location') ?? 0, evidence: row.evidence, evidenceName: row.evidenceName })),
      priorVersions: [...(prior?.priorVersions ?? []), ...(prior ? [{ ...prior, priorVersions: undefined }] : [])],
      events: [...(prior?.events ?? []), { id: `${Date.now()}`, type: 'submitted', message: `FY ${year} package v${(prior?.version ?? 0) + 1} submitted for external verification.`, createdAt: new Date().toISOString() }],
    };
    if (!savePackage(next)) setReportError('The package could not be saved in this browser. Check available storage and retry.');
    else setReportError('');
  }
  async function issueReport() {
    if (!pdfFile || !value || reviewChecks.length !== 4) return;
    try {
      const signature = new TextDecoder().decode(await pdfFile.slice(0, 5).arrayBuffer());
      if (signature !== '%PDF-') { setReportError('Select a valid PDF report before issuing.'); return; }
      await saveVerifierReport(value.id, pdfFile);
      if (!transition('Verified', { verifierPdf: pdfName }, 'verified', `Verifier completed the review and issued ${pdfName}.`)) throw new Error('Package state could not be saved.');
      setReportError('');
    } catch {
      setReportError('The report could not be saved. Select the PDF again and retry.');
    }
  }
  async function downloadReport() {
    if (!value?.verifierPdf) return;
    try { await downloadVerifierReport(value.id, value.verifierPdf); setReportError(''); }
    catch { setReportError('The report file is unavailable in this browser. Ask the verifier to upload it again.'); }
  }

  if (isTenant) return <section className="reporting-card package-flow-card" aria-labelledby="package-flow-title">
    <div className="package-flow-heading"><div><span className="package-flow-kicker"><FileCheck2 size={16} aria-hidden="true" /> External verification</span><h2 id="package-flow-title">Reporting package · FY {year}</h2></div><Status tone={packageState === 'Verified' ? 'success' : packageState === 'Returned' ? 'warning' : packageState ? 'info' : ready ? 'success' : 'warning'}>{packageState ?? (ready ? 'Ready to submit' : 'Preparation needed')}</Status></div>
    <div className="package-flow-stats"><div><span>Approved records</span><strong>{approved.length}<small> / {rows.length}</small></strong></div><div><span>Facilities</span><strong>{new Set(approved.map(row => row.site)).size}</strong></div><div><span>Gross emissions</span><strong>{ledgerNumber(sumTonnes(approved, basis ?? 'location'))}<small> tCO₂e</small></strong></div><div><span>Package version</span><strong>{value ? `v${value.version}` : '—'}</strong></div></div>
    <div className="package-flow-readiness" aria-label="Submission readiness">
      <div className={rows.length > 0 && approved.length === rows.length ? 'is-ready' : ''}><span>{rows.length > 0 && approved.length === rows.length ? <Check /> : '1'}</span><div><strong>Internal review complete</strong><small>{openItems.length ? `${openItems.length} record(s) still need approval.` : `${approved.length} approved record(s).`}</small></div></div>
      <div className={approved.length > 0 && missingEvidence.length === 0 ? 'is-ready' : ''}><span>{approved.length > 0 && missingEvidence.length === 0 ? <Check /> : '2'}</span><div><strong>Evidence attached</strong><small>{missingEvidence.length ? `${missingEvidence.length} approved record(s) need evidence.` : 'All approved records have evidence.'}</small></div></div>
      <div className={calculationReady && !stale ? 'is-ready' : ''}><span>{calculationReady && !stale ? <Check /> : '3'}</span><div><strong>Calculation current</strong><small>{!calculationReady ? 'Run a calculation for this reporting period.' : stale ? 'Recalculate after the latest record changes.' : 'Latest calculation matches the records.'}</small></div></div>
      <div className={periodClosed ? 'is-ready' : ''}><span>{periodClosed ? <Check /> : '4'}</span><div><strong>Period locked</strong><small>{periodClosed ? 'This period is closed for edits.' : 'Close the reporting period before submission.'}</small></div></div>
    </div>
    {packageState === 'Returned' && <div className="package-flow-alert" role="status"><strong>Verifier requested changes</strong><p>{value?.returnNote || 'Open the verifier feedback, resolve the requested items, then prepare a new package version.'}</p>{!recalculatedAfterReturn && <p>Reopen the period, update the records, run a fresh calculation and close the period before resubmitting.</p>}<a href="#queries">View verifier findings <ChevronRight size={16} aria-hidden="true" /></a></div>}
    {packageState === 'Verified' && <div className="package-flow-success" role="status"><ShieldCheck size={19} aria-hidden="true" /><span>Verification complete · {value?.verifierPdf || 'Report issued'} · Package v{value?.version}</span><Button variant="secondary" onClick={downloadReport}><FileText size={16} aria-hidden="true" /> Download PDF</Button></div>}
    {reportError && isTenant && <p className="package-flow-error" role="alert">{reportError}</p>}
    <div className="package-flow-footer">{packageState === 'Submitted' || packageState === 'In verification' ? <><span><LockKeyhole size={16} aria-hidden="true" /> Package v{value?.version} is locked while the verifier reviews it.</span><Status tone="info">{packageState}</Status></> : <><span>Submission goes to the assigned third-party verifier.</span><Button disabled={!canSubmitPackage} onClick={submit}><Send size={16} aria-hidden="true" /> {packageState === 'Returned' ? 'Submit revised package' : packageState === 'Verified' ? 'Prepare new version' : 'Submit package'}</Button></>}</div>
  </section>;

  return <section className="reporting-card package-flow-card verifier-package-card" aria-labelledby="verifier-package-title">
    <div className="package-flow-heading"><div><span className="package-flow-kicker"><ShieldCheck size={16} aria-hidden="true" /> Assigned submission</span><h2 id="verifier-package-title">{organisation} · FY {year}</h2></div><Status tone={packageState === 'Verified' ? 'success' : packageState === 'Returned' ? 'warning' : packageState ? 'info' : 'inactive'}>{packageState ?? 'No package submitted'}</Status></div>
    {value ? <>
      <div className="package-flow-stats"><div><span>Package version</span><strong>v{value.version}</strong></div><div><span>Records</span><strong>{value.recordCount}</strong></div><div><span>Facilities</span><strong>{value.facilityCount}</strong></div><div><span>Gross emissions</span><strong>{ledgerNumber(value.emissions)}<small> tCO₂e</small></strong></div></div>
      <div className="package-verifier-checks"><div><Check size={17} /> Locked inventory snapshot</div><div><Check size={17} /> Calculation {value.calculationId}</div><div><Check size={17} /> Submitted {new Date(value.createdAt).toLocaleDateString()}</div></div>
      <section className="package-records" aria-labelledby="package-records-title">
        <h3 id="package-records-title">Submitted activity records</h3>
        <div className="package-record-list">
          {value.records.map(record => <article className="package-record-row" key={record.id}>
            <div><strong>{record.id}</strong><span>{record.site} · {record.source} · {record.scope}</span></div>
            <div><strong>{record.quantity == null ? 'Quantity not recorded' : `${ledgerNumber(record.quantity)} ${record.unit ?? ''}`}</strong><span>{record.date}</span></div>
            <div><strong>{ledgerNumber(record.emissions)} tCO₂e</strong><Status tone={record.evidence ? 'success' : 'error'}>{record.evidence ? 'Evidence attached' : 'Evidence missing'}</Status></div>
          </article>)}
        </div>
      </section>
      {value.returnNote && <div className="package-flow-alert"><strong>Return reason</strong><p>{value.returnNote}</p></div>}
      {value.priorVersions?.length ? <details className="package-history"><summary>Earlier package versions ({value.priorVersions.length})</summary><ol>{value.priorVersions.slice().reverse().map(version => <li key={version.id}><span>v{version.version} · {version.status} · {version.recordCount} records</span><time dateTime={version.createdAt}>{new Date(version.createdAt).toLocaleDateString()}</time></li>)}</ol></details> : null}
      {value.status === 'Submitted' && <div className="package-flow-footer"><span>Review the inventory and evidence before recording a decision.</span><Button onClick={() => transition('In verification', {}, 'review-started', `Verifier started review of package v${value.version}.`)}>Start verification</Button></div>}
      {value.status === 'In verification' && <>
        <fieldset className="package-review-checklist"><legend>Review checks</legend>
          {[['boundary', 'Reporting boundary and included facilities'], ['records', 'Submitted records and supporting evidence'], ['calculation', 'Calculation method and factor references'], ['history', 'Internal review and finding history']].map(([id, label]) => <label key={id}><input type="checkbox" checked={reviewChecks.includes(id)} onChange={event => setReviewChecks(current => event.target.checked ? [...current, id] : current.filter(item => item !== id))} />{label}</label>)}
        </fieldset>
        <div className="package-verifier-actions"><label className="control">Verification report PDF<input type="file" accept="application/pdf,.pdf" onChange={event => { const file = event.currentTarget.files?.[0] ?? null; setPdfFile(file); setPdfName(file?.name ?? ''); setReportError(''); }} /></label><label className="control">Return reason<textarea rows={2} value={returnNote} onChange={event => setReturnNote(event.target.value)} placeholder="Add a reason when returning the package" /></label><div><Button variant="secondary" disabled={!returnNote.trim()} onClick={() => { if (transition('Returned', { returnNote: returnNote.trim() }, 'returned', `Package v${value.version} returned: ${returnNote.trim()}`)) setReturnNote(''); }} >Return to tenant</Button><Button disabled={!pdfFile || reviewChecks.length !== 4} onClick={issueReport}><FileText size={16} aria-hidden="true" /> Issue verification report</Button></div></div>
      </>}
      {reportError && <p className="package-flow-error" role="alert">{reportError}</p>}
      {value.status === 'Verified' && <div className="package-flow-success" role="status"><ShieldCheck size={19} aria-hidden="true" /><span>Verification report issued: {value.verifierPdf}</span></div>}
      <ol className="package-event-list" aria-label="Package history">{value.events.slice().reverse().map(event => <li key={event.id}><span>{event.message}</span><time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time></li>)}</ol>
    </> : <div className="package-empty"><FileText size={22} aria-hidden="true" /><p>The tenant’s locked package will appear here after submission.</p></div>}
  </section>;
}
