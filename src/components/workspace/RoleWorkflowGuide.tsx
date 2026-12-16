import { ArrowRight } from 'lucide-react';
import { ledgerLink, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import { ActionLink, Status } from './Controls';
import type { DemoRole } from './profiles';
import type { OrganisationSetupState } from './SetupPages';
import type { DemoCalculationRun, DemoVerifierQuery } from '../../data/demoBackend';

type StepState = 'done' | 'next' | 'waiting' | 'blocked';
type Step = { page: string; title: string; detail: string; state: StepState };

const labels: Record<StepState, string> = { done: 'Done', next: 'Next', waiting: 'Waiting', blocked: 'Blocked' };
const tones: Record<StepState, 'success' | 'info' | 'inactive' | 'warning'> = {
  done: 'success', next: 'info', waiting: 'inactive', blocked: 'warning',
};

export function RoleWorkflowGuide({ role, filters, allRows, setup, calculation, stale, closed, queries }: {
  role: DemoRole; filters: LedgerFilters; allRows: DemoRecord[]; setup: OrganisationSetupState;
  calculation?: DemoCalculationRun; stale: boolean; closed: boolean; queries: DemoVerifierQuery[];
}) {
  if (role === 'Super Admin') return <section className="role-workflow" aria-labelledby="role-workflow-title">
    <div className="role-workflow-heading"><div><p className="role-workflow-kicker">Workspace workflow</p><h2 id="role-workflow-title">Tenant workspace access</h2></div></div>
    <p className="role-workflow-super-admin">This profile is for platform-level access. Switch to a tenant role from the profile menu to work with its emissions data.</p>
  </section>;

  const rows = allRows.filter(row => row.date.startsWith(String(filters.year)));
  const awaiting = rows.filter(row => row.status === 'Awaiting review').length;
  const evidenceMissing = rows.filter(row => !row.evidence).length;
  const returned = rows.filter(row => row.status === 'Returned').length;
  const approved = rows.length > 0 && rows.every(row => row.status === 'Approved' && row.evidence);
  const openQueries = queries.filter(query => !query.response && rows.some(row => row.id === query.record)).length;
  const sourcesReady = setup.enabledSourceIds.includes('fuel');
  const calcReady = !!calculation && !stale;
  const periodReady = closed;
  const qualityReady = rows.length > 0 && evidenceMissing === 0 && returned === 0;
  let steps: Step[];

  if (role === 'Tenant Admin') {
    steps = [
      { page: 'organisation', title: 'Configure organisation', detail: sourcesReady ? 'Reporting source is enabled.' : 'Enable stationary fuel before activity can be entered.', state: sourcesReady ? 'done' : 'next' },
      { page: 'sites', title: 'Confirm facilities and sources', detail: `${setup.sites.length} sites / facilities are configured.`, state: setup.sites.length ? 'done' : 'next' },
      { page: 'periods', title: 'Choose the reporting period', detail: `Current context: FY ${filters.year}.`, state: 'done' },
      { page: 'records', title: 'Collect activity records', detail: rows.length ? `${rows.length} records in the current view.` : 'No records match the current reporting filters.', state: rows.length ? 'done' : 'next' },
      { page: 'quality', title: 'Resolve data quality findings', detail: evidenceMissing || returned ? `${evidenceMissing} missing evidence · ${returned} returned.` : rows.length ? 'No evidence gaps or returned records in this view.' : 'Add records before running inventory checks.', state: qualityReady ? 'done' : rows.length ? 'next' : 'waiting' },
      { page: 'reconciliation', title: 'Reconcile the inventory', detail: returned ? `${returned} returned records need correction.` : 'Compare scope totals and unmatched records.', state: rows.length && !returned ? 'done' : rows.length ? 'next' : 'waiting' },
      { page: 'review', title: 'Approve submitted records', detail: awaiting ? `${awaiting} records are awaiting review.` : approved ? 'All records in this view are approved.' : 'Waiting for Data Entry submissions.', state: approved ? 'done' : awaiting ? 'next' : 'waiting' },
      { page: 'queries', title: 'Resolve verifier queries', detail: openQueries ? `${openQueries} open queries need a response.` : 'No open queries in this view.', state: openQueries ? 'next' : 'done' },
      { page: 'calculations', title: 'Run current calculations', detail: calcReady ? 'Latest calculation matches the current records.' : stale ? 'Records changed since the last calculation.' : 'Run after records are approved and evidence is complete.', state: calcReady ? 'done' : approved ? 'next' : 'blocked' },
      { page: 'close', title: 'Close the reporting period', detail: periodReady ? `FY ${filters.year} is closed.` : 'Close after approvals, evidence, queries, and calculations are ready.', state: periodReady ? 'done' : calcReady && approved && !openQueries ? 'next' : 'blocked' },
      { page: 'filings', title: 'Prepare the final report', detail: periodReady ? 'Export the approved period results.' : 'Final reporting unlocks after period close.', state: periodReady ? 'next' : 'blocked' },
    ];
  } else if (role === 'Data Entry (Hyderabad)') {
    steps = [
      { page: 'sites', title: 'Confirm your facility', detail: 'Use the Hyderabad facilities and the source configured for your workspace.', state: 'done' },
      { page: 'add-record', title: 'Enter activity data', detail: rows.length ? `${rows.length} records in the current view.` : 'Add a bill, meter reading, or activity log.', state: rows.length ? 'done' : sourcesReady ? 'next' : 'blocked' },
      { page: 'records', title: 'Attach missing evidence', detail: evidenceMissing ? `${evidenceMissing} records need supporting evidence.` : rows.length ? 'Evidence is present for the current records.' : 'Evidence checks start after records are added.', state: evidenceMissing ? 'next' : rows.length ? 'done' : 'waiting' },
      { page: 'records', title: 'Submit records for review', detail: awaiting ? `${awaiting} records are with the Reviewer.` : returned ? `${returned} returned records need correction and resubmission.` : rows.length ? 'Review the status of your submissions.' : 'Submit a complete record to start review.', state: returned ? 'next' : awaiting || approved ? 'done' : 'waiting' },
      { page: 'quality', title: 'Check data quality', detail: evidenceMissing || returned ? `${evidenceMissing} evidence gaps · ${returned} returned records.` : rows.length ? 'No evidence gaps or returned records in this view.' : 'Add records to see data quality findings.', state: qualityReady ? 'done' : rows.length ? 'next' : 'waiting' },
      { page: 'reconciliation', title: 'Review scope totals', detail: 'Compare totals for your assigned facilities. The Reviewer resolves inventory discrepancies.', state: rows.length ? 'next' : 'waiting' },
    ];
  } else if (role === 'Reviewer') {
    steps = [
      { page: 'sites', title: 'Check coverage', detail: `${setup.sites.length} active facilities are configured.`, state: setup.sites.length ? 'done' : 'next' },
      { page: 'review', title: 'Review submitted records', detail: awaiting ? `${awaiting} records are ready for review.` : 'Waiting for Data Entry to submit records.', state: awaiting ? 'next' : rows.length ? 'done' : 'waiting' },
      { page: 'quality', title: 'Resolve data quality issues', detail: evidenceMissing || returned ? `${evidenceMissing} evidence gaps · ${returned} returned records.` : rows.length ? 'No evidence gaps or returned records in this view.' : 'Quality checks start when records arrive.', state: qualityReady ? 'done' : rows.length ? 'next' : 'waiting' },
      { page: 'reconciliation', title: 'Reconcile scope totals', detail: 'Compare reported totals and identify unmatched activity.', state: rows.length ? returned ? 'next' : 'done' : 'waiting' },
      { page: 'queries', title: 'Respond to verifier queries', detail: openQueries ? `${openQueries} open queries need a response.` : 'No open queries in this view.', state: openQueries ? 'next' : 'done' },
      { page: 'calculations', title: 'Run current calculations', detail: calcReady ? 'Latest calculation matches the current records.' : stale ? 'Records changed; rerun calculations.' : 'Approve records and attach evidence before calculating.', state: calcReady ? 'done' : approved ? 'next' : 'blocked' },
      { page: 'close', title: 'Close the reporting period', detail: periodReady ? `FY ${filters.year} is closed.` : 'Close after records, queries, and calculations are clear.', state: periodReady ? 'done' : calcReady && approved && !openQueries ? 'next' : 'blocked' },
      { page: 'filings', title: 'Prepare the report', detail: periodReady ? 'Export approved results for the closed period.' : 'Final reporting unlocks after period close.', state: periodReady ? 'next' : 'blocked' },
    ];
  } else {
    steps = [
      { page: 'sites', title: 'Review the reporting boundary', detail: `${setup.sites.length} active facilities are in the workspace map.`, state: setup.sites.length ? 'done' : 'waiting' },
      { page: 'records', title: 'Inspect activity records', detail: rows.length ? `${rows.length} records are available in this view.` : 'No records are available in this reporting context.', state: rows.length ? 'done' : 'waiting' },
      { page: 'evidence', title: 'Review supporting evidence', detail: evidenceMissing ? `${evidenceMissing} records have no linked evidence.` : rows.length ? 'Evidence is linked to the visible records.' : 'Evidence is available after records are shared.', state: evidenceMissing ? 'next' : rows.length ? 'done' : 'waiting' },
      { page: 'factors', title: 'Inspect factor references', detail: 'Check the factor library and calculation provenance.', state: 'next' },
      { page: 'queries', title: 'Raise or track queries', detail: openQueries ? `${openQueries} open queries are awaiting a response.` : 'Raise a query against a record that needs clarification.', state: openQueries ? 'waiting' : 'next' },
      { page: 'filings', title: 'Review approved results', detail: periodReady ? 'The reporting period is closed.' : 'The report remains provisional until period close.', state: periodReady ? 'next' : 'blocked' },
    ];
  }

  const doneCount = steps.filter(step => step.state === 'done').length;
  const nextStep = steps.find(step => step.state === 'next') ?? steps.find(step => step.state === 'waiting') ?? steps.find(step => step.state === 'blocked');
  const countLabel = `${doneCount} of ${steps.length} steps complete`;

  return <section className="role-workflow" aria-labelledby="role-workflow-title">
    <div className="role-workflow-heading">
      <div><p className="role-workflow-kicker">{role} · FY {filters.year}</p><h2 id="role-workflow-title">Your workflow</h2></div>
      <Status tone={doneCount === steps.length ? 'success' : nextStep?.state === 'blocked' ? 'warning' : 'info'}>{countLabel}</Status>
    </div>
    <ol className="role-workflow-steps">
      {steps.map((step, index) => <li key={`${step.page}-${step.title}`} data-state={step.state}>
        <span className="role-workflow-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <div className="role-workflow-copy"><div className="role-workflow-step-heading"><h3>{step.title}</h3><Status tone={tones[step.state]}>{labels[step.state]}</Status></div>
          <p>{step.detail}</p>
        </div>
        <ActionLink variant={step === nextStep && step.state === 'next' ? 'primary' : 'tertiary'} href={ledgerLink(step.page, filters)} aria-label={`Open ${step.title}`}>
          {step === nextStep && step.state === 'next' ? 'Continue' : 'Open'} <ArrowRight size={15} aria-hidden="true" />
        </ActionLink>
      </li>)}
    </ol>
  </section>;
}
