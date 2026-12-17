import { seedDemoLedger, type DemoRecord } from './demoLedger';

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
      ledger: Array.isArray(saved.ledger) && saved.ledger.length ? saved.ledger : initial.ledger,
      revisions: saved.revisions && typeof saved.revisions === 'object' ? saved.revisions : initial.revisions,
      closed: Array.isArray(saved.closed) ? saved.closed : initial.closed,
      audit: Array.isArray(saved.audit) ? saved.audit : initial.audit,
      calculationRuns: Array.isArray(saved.calculationRuns) ? saved.calculationRuns : initial.calculationRuns,
      filings: Array.isArray(saved.filings) ? saved.filings : initial.filings,
      queries: Array.isArray(saved.queries) ? saved.queries : initial.queries,
      qaChecks: Array.isArray(saved.qaChecks) ? saved.qaChecks : initial.qaChecks,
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
  const signature = `DEMO-${Array.from(payload).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) >>> 0, 17).toString(16).toUpperCase()}`;
  return { id: `AUD-${Date.now()}-${sequence}`, record, action, year, createdAt, actor, signature };
}
