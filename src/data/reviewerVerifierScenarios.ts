import { seedDemoLedger, sumTonnes, type DemoRecord } from './demoLedger';
import type { DemoCalculationRun, DemoVerifierQuery } from './demoBackend';

export const reviewerVerifierScenarios = [
  ['live', 'Live workspace'],
  ['mixed', 'Mixed review queue'],
  ['pending', 'Awaiting review'],
  ['missing-evidence', 'Missing evidence'],
  ['returned', 'Returned for correction'],
  ['approved', 'Approved record'],
  ['ticket-open', 'Open verifier ticket'],
  ['ticket-answered', 'Answered verifier ticket'],
  ['report-ready', 'Report ready to export'],
  ['report-blocked', 'Report blocked'],
  ['stale', 'Stale calculation'],
  ['empty', 'No records in period'],
] as const;

export type ReviewerVerifierScenario = typeof reviewerVerifierScenarios[number][0];

export const reviewerScenarioNotes: Record<ReviewerVerifierScenario, string> = {
  live: 'Saved workspace data; changes persist normally.',
  mixed: 'Review a pending record, then reply to an open verifier ticket.',
  pending: 'Approve a complete record or return it with feedback.',
  'missing-evidence': 'Return the record; switch to Data Entry to attach evidence and resubmit.',
  returned: 'Switch to Data Entry to attach evidence and resubmit, then review it again.',
  approved: 'Approved example; use the year report to view its totals.',
  'ticket-open': 'Open Activity records and reply to the ticket on its record.',
  'ticket-answered': 'Review the existing feedback and response thread.',
  'report-ready': 'Closed period with a current calculation; export the PDF from Filings.',
  'report-blocked': 'Pending records and an open ticket keep the PDF export unavailable.',
  stale: 'The calculation predates the latest record change; rerun it after review.',
  empty: 'No records in this period; restore Live workspace or choose another year.',
};

export const verifierScenarioNotes: Record<ReviewerVerifierScenario, string> = {
  live: 'Shared workspace data; feedback tickets persist normally.',
  mixed: 'Inspect shared records and track open and answered tickets.',
  pending: 'Inspect the pending record and raise a ticket if it needs clarification.',
  'missing-evidence': 'Raise a ticket about missing evidence; the Reviewer can return it for correction.',
  returned: 'Read the Reviewer feedback; switch to Data Entry to attach evidence and resubmit.',
  approved: 'Inspect the approved record and its supporting evidence.',
  'ticket-open': 'Track the open ticket; switch to Reviewer for a reply, then return here.',
  'ticket-answered': 'Read the reply and check the record thread.',
  'report-ready': 'Inspect the closed period; PDF export is available to the Reviewer.',
  'report-blocked': 'Inspect the outstanding records; the Reviewer resolves report blockers.',
  stale: 'The calculation is stale; the Reviewer must rerun it before exporting.',
  empty: 'No shared records in this period; restore Live workspace or choose another year.',
};

export type ReviewerVerifierFixture = {
  rows: DemoRecord[];
  queries: DemoVerifierQuery[];
  closed: number[];
  revision: number;
  runs: DemoCalculationRun[];
};

function first(rows: DemoRecord[], predicate: (row: DemoRecord) => boolean): DemoRecord {
  const record = rows.find(predicate);
  if (!record) throw new Error('The demo scenario fixture is missing a matching ledger row.');
  return record;
}

function withStatus(row: DemoRecord, status: DemoRecord['status'], overrides: Partial<DemoRecord> = {}): DemoRecord {
  return { ...row, status, ...overrides };
}

/** Deterministic local examples. They change the selected year only and do not represent live tenant data. */
export function reviewerVerifierFixture(scenario: Exclude<ReviewerVerifierScenario, 'live'>, year: number): ReviewerVerifierFixture {
  const sourceRows = seedDemoLedger.filter(row => row.date.startsWith(String(year)));
  const pending = sourceRows.find(row => row.site === 'west' && row.status === 'Awaiting review' && row.evidence) ?? first(sourceRows, row => row.status === 'Awaiting review' && row.evidence);
  const approved = first(sourceRows, row => row.status === 'Approved' && row.evidence);
  const missing = sourceRows.find(row => row.site === 'west' && !row.evidence) ?? first(sourceRows, row => !row.evidence);
  const dataEntryApproved = first(sourceRows, row => row.site === 'west' && row.status === 'Approved' && row.evidence);
  const returned = withStatus(dataEntryApproved, 'Returned', { evidence: false, evidenceName: undefined, reviewFeedback: 'Please attach the invoice and confirm the billing period before resubmitting.' });
  const openQuery: DemoVerifierQuery = { id: 1, record: approved.id, question: 'Please confirm the reported electricity quantity against the supporting bill.' };
  const answeredQuery: DemoVerifierQuery = { ...openQuery, response: 'Confirmed against the bill. The approved record reflects the stated reporting period.' };
  let rows = [...sourceRows];
  let queries: DemoVerifierQuery[] = [];
  let closed: number[] = [];
  let revision = 0;
  let runs: DemoCalculationRun[] = [];

  switch (scenario) {
    case 'mixed':
      queries = [openQuery, { ...answeredQuery, id: 2, record: pending.id }];
      break;
    case 'pending':
      rows = [withStatus(pending, 'Awaiting review'), withStatus(approved, 'Approved')];
      break;
    case 'missing-evidence':
      rows = [withStatus(missing, 'Awaiting review', { evidence: false, evidenceName: undefined }), withStatus(approved, 'Approved')];
      break;
    case 'returned':
      rows = [returned, withStatus(approved, 'Approved')];
      break;
    case 'approved':
      rows = [withStatus(approved, 'Approved')];
      break;
    case 'ticket-open':
      rows = [withStatus(approved, 'Approved')];
      queries = [openQuery];
      break;
    case 'ticket-answered':
      rows = [withStatus(approved, 'Approved')];
      queries = [answeredQuery];
      break;
    case 'report-ready': {
      rows = sourceRows.map(row => withStatus(row, 'Approved', { evidence: true, evidenceName: row.evidenceName ?? `invoice-${row.id}.pdf` }));
      const total = sumTonnes(rows, 'location');
      closed = [year];
      runs = [{ id: `DEMO-CALC-${year}-READY`, year, revision, createdAt: new Date().toISOString(), createdBy: 'Demo Reviewer',
        recordCount: rows.length, result: total, factorLibrary: 'Tula demo factor library', factorVersion: 'v2 · verified', gwpSet: 'IPCC AR6 GWP100' }];
      break;
    }
    case 'report-blocked':
      rows = [withStatus(pending, 'Awaiting review'), withStatus(missing, 'Draft', { evidence: false }), withStatus(approved, 'Approved')];
      queries = [openQuery];
      break;
    case 'stale':
      rows = sourceRows.map(row => withStatus(row, 'Approved', { evidence: true }));
      revision = 1;
      runs = [{ id: `DEMO-CALC-${year}-STALE`, year, revision: 0, createdAt: new Date().toISOString(), createdBy: 'Demo Reviewer',
        recordCount: rows.length, result: sumTonnes(rows, 'location'), factorLibrary: 'Tula demo factor library', factorVersion: 'v1 · pinned', gwpSet: 'IPCC AR6 GWP100' }];
      break;
    case 'empty':
      rows = [];
      break;
  }
  return { rows, queries, closed, revision, runs };
}
