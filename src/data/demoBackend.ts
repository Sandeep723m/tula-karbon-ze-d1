import { ledgerSites, ledgerSources, ledgerStatuses, seedDemoLedger, type DemoRecord } from './demoLedger';

/**
 * Browser-backed demo services. The shape deliberately mirrors the data the
 * production API will provide, while remaining self-contained for workshops
 * and client validation. Nothing here represents a real filing or signature.
 */
export type DemoCalculationRun = {
  id: string;
  year: number;
  revision: number;
  createdAt: string;
  createdBy: string;
  recordCount: number;
  result: number;
  factorLibrary: string;
  factorVersion: string;
  gwpSet: string;
};

export type DemoAuditEvent = {
  id: string;
  record: string;
  action: string;
  year: number;
  createdAt: string;
  actor: string;
  signature: string;
};

export type DemoFilingSubmission = {
  id: string;
  year: number;
  createdAt: string;
  state: 'Submitted' | 'Accepted';
  inventoryTotal: number;
  runId: string;
};

export type DemoVerifierQuery = { id: number; record: string; question: string; response?: string };

export type DemoQaCheck = {
  id: 'contrast' | 'axes' | 'patterns' | 'keyboard' | 'zoom' | 'tablet' | 'reduced-motion' | 'dark-navigation';
  label: string;
  completed: boolean;
};

export const initialQaChecks: DemoQaCheck[] = [
  { id: 'contrast', label: 'Validate text contrast on actual light and dark surfaces', completed: false },
  { id: 'axes', label: 'Check chart axes and legend readability', completed: false },
  { id: 'patterns', label: 'Validate scope and carbon-origin patterns under colour vision simulation', completed: false },
  { id: 'keyboard', label: 'Complete keyboard and screen-reader chart review', completed: false },
  { id: 'zoom', label: 'Verify browser zoom and responsive reflow', completed: false },
  { id: 'tablet', label: 'Record real-device operator testing', completed: false },
  { id: 'reduced-motion', label: 'Validate reduced-motion behaviour', completed: false },
  { id: 'dark-navigation', label: 'Validate dark-mode logo, controls and navigation', completed: false },
];

export type DemoBackendState = {
  ledger: DemoRecord[];
  revisions: Record<number, number>;
  closed: number[];
  audit: DemoAuditEvent[];
  calculationRuns: DemoCalculationRun[];
  factorAvailable: boolean;
  factorRequested: boolean;
  filings: DemoFilingSubmission[];
  queries: DemoVerifierQuery[];
  qaChecks: DemoQaCheck[];
};

const storageKey = 'tula-demo-backend-v1';

function isDemoRecord(value: unknown): value is DemoRecord {
  if (!value || typeof value !== 'object') return false;
  const row = value as Partial<DemoRecord>;
  const date = (candidate: unknown) => typeof candidate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(candidate) && !Number.isNaN(Date.parse(candidate));
  return typeof row.id === 'string' && row.id.length <= 120 && date(row.date) &&
    ledgerSites.some(site => site.id === row.site) && ledgerSources.some(source => source.id === row.source) &&
    ledgerStatuses.includes(row.status as typeof ledgerStatuses[number]) &&
    typeof row.location === 'number' && Number.isFinite(row.location) && row.location >= 0 &&
    (row.market === undefined || Number.isFinite(row.market) && row.market >= 0) &&
    (row.reportingYear === undefined || Number.isInteger(row.reportingYear)) &&
    (row.periodStart === undefined || date(row.periodStart)) && (row.periodEnd === undefined || date(row.periodEnd)) &&
    (row.quantity === undefined || Number.isFinite(row.quantity) && row.quantity >= 0) &&
    (row.evidence === true || row.evidence === false) &&
    (row.method === 'Activity-based' || row.method === 'Spend-based');
}

const isObject = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);

export function loadDemoBackend(): DemoBackendState {
  const initial: DemoBackendState = {
    ledger: seedDemoLedger,
    revisions: {},
    closed: [],
    audit: [],
    calculationRuns: [],
    factorAvailable: false,
    factorRequested: false,
    filings: [],
    queries: [],
    qaChecks: initialQaChecks,
  };
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return initial;
    const saved = JSON.parse(raw) as Partial<DemoBackendState>;
    return {
      ...initial,
      ...saved,
      ledger: Array.isArray(saved.ledger) && saved.ledger.length ? saved.ledger.filter(isDemoRecord) : initial.ledger,
      revisions: isObject(saved.revisions) ? Object.fromEntries(Object.entries(saved.revisions).filter(([year, revision]) => /^\d{4}$/.test(year) && Number.isInteger(revision) && Number(revision) >= 0)) as Record<number, number> : initial.revisions,
      closed: Array.isArray(saved.closed) ? saved.closed.filter(year => Number.isInteger(year) && Number(year) >= 2000 && Number(year) <= 2200) : initial.closed,
      audit: Array.isArray(saved.audit) ? saved.audit.filter(event => isObject(event) && typeof event.id === 'string' && typeof event.record === 'string' && typeof event.action === 'string' && typeof event.year === 'number' && Number.isInteger(event.year) && typeof event.createdAt === 'string' && typeof event.actor === 'string' && typeof event.signature === 'string') as DemoAuditEvent[] : initial.audit,
      calculationRuns: Array.isArray(saved.calculationRuns) ? saved.calculationRuns.filter(run => isObject(run) && typeof run.id === 'string' && typeof run.year === 'number' && Number.isInteger(run.year) && typeof run.result === 'number' && Number.isFinite(run.result) && typeof run.revision === 'number' && Number.isInteger(run.revision) && typeof run.recordCount === 'number' && Number.isInteger(run.recordCount)) as DemoCalculationRun[] : initial.calculationRuns,
      factorAvailable: typeof saved.factorAvailable === 'boolean' ? saved.factorAvailable : initial.factorAvailable,
      factorRequested: typeof saved.factorRequested === 'boolean' ? saved.factorRequested : initial.factorRequested,
      filings: Array.isArray(saved.filings) ? saved.filings.filter(filing => isObject(filing) && typeof filing.id === 'string' && typeof filing.year === 'number' && Number.isInteger(filing.year) && (filing.state === 'Submitted' || filing.state === 'Accepted') && typeof filing.inventoryTotal === 'number' && Number.isFinite(filing.inventoryTotal) && typeof filing.runId === 'string') as DemoFilingSubmission[] : initial.filings,
      queries: Array.isArray(saved.queries) ? saved.queries.filter(query => isObject(query) && typeof query.id === 'number' && Number.isInteger(query.id) && typeof query.record === 'string' && typeof query.question === 'string' && (query.response === undefined || typeof query.response === 'string')) as DemoVerifierQuery[] : initial.queries,
      qaChecks: Array.isArray(saved.qaChecks) ? saved.qaChecks.filter(check => isObject(check) && initialQaChecks.some(item => item.id === check.id) && typeof check.completed === 'boolean') as DemoQaCheck[] : initial.qaChecks,
    };
  } catch {
    return initial;
  }
}

export function saveDemoBackend(state: DemoBackendState) {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch { /* A private browser session can still run the demo. */ }
}

export function demoAuditEvent(record: string, action: string, year: number, sequence: number, actor = 'Sandeep · Reviewer'): DemoAuditEvent {
  const createdAt = new Date().toISOString();
  const payload = `${record}|${action}|${year}|${createdAt}|${sequence}`;
  // A deterministic local receipt for the dummy service—not a cryptographic signature.
  const signature = `AUD-${Array.from(payload).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 17).toString(16).toUpperCase()}`;
  return { id: `AUD-${Date.now()}-${sequence}`, record, action, year, createdAt, actor, signature };
}
