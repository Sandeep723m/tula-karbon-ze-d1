import { ledgerSites, seedDemoLedger, type DemoRecord } from './demoLedger';

export const approvalYear = 2024;

export const approvalScenarios = [
  ['standard', 'Standard demo'],
  ['complete', 'Complete inventory'],
  ['day-one', 'Day one'],
  ['partial', 'Mid-period'],
  ['blocked', 'Blocked records'],
  ['stale', 'Stale calculation'],
] as const;

export type ApprovalScenario = typeof approvalScenarios[number][0];

const fuel = seedDemoLedger.find(row => row.source === 'fuel')!;
const grid = seedDemoLedger.find(row => row.source === 'grid')!;
function sample(row: DemoRecord, index: number, location: number, overrides: Partial<DemoRecord> = {}): DemoRecord {
  return {
    ...row, id: `QA-2024-${index}`, date: row.site === 'south' ? '2024-01-08' : '2024-02-21',
    run: 'QA-RUN-2024', location, market: row.source === 'grid' ? location : undefined,
    status: 'Approved', evidence: true, biogenicMemo: undefined, ...overrides,
  };
}

function distribute(amount: number, sites: readonly (typeof ledgerSites)[number][], status: DemoRecord['status'] = 'Approved') {
  const total = Math.round(amount * 1000);
  const share = Math.floor(total / sites.length);
  return sites.map((site, index) => sample(fuel, index + 10, (share + (index === 0 ? total % sites.length : 0)) / 1000, {
    site: site.id, status, evidence: status === 'Approved',
  }));
}

export function approvalFixture(scenario: ApprovalScenario) {
  const full = [...distribute(1842.1, ledgerSites), sample(grid, 2, 964.3, { site: 'west', date: '2024-02-21' })];
  const blocked = [
    ...distribute(1800.3, ledgerSites), full[full.length - 1],
    sample(fuel, 3, 20.9, { status: 'Returned', evidence: false }),
    sample(fuel, 4, 20.9, { status: 'Returned', evidence: false, site: 'west' }),
  ];
  switch (scenario) {
    case 'complete': return { rows: full, closed: [approvalYear], revision: 0, calculatedRevision: 0 };
    case 'day-one': return { rows: [], closed: [], revision: 0, calculatedRevision: null };
    case 'partial': return { rows: distribute(1644.2, ledgerSites.slice(0, 11), 'Estimated'), closed: [], revision: 0, calculatedRevision: null };
    case 'blocked': return { rows: blocked, closed: [], revision: 0, calculatedRevision: null };
    case 'stale': return { rows: [...full, sample(fuel, 3, 10.5, { status: 'Awaiting review' })], closed: [], revision: 1, calculatedRevision: 0 };
    default: return { rows: seedDemoLedger, closed: [], revision: 0, calculatedRevision: null };
  }
}

/** Fixture-only assumption: a returned entry contributes between zero and its recorded amount. */
export function sampleReportingRange(total: number, returned: number) {
  return { lower: total, upper: Math.round((total + returned) * 1000) / 1000 };
}

export const missingFactorExample = {
  source: 'Boiler 2',
  period: 'September 2024',
  library: 'CEA v21',
  pinned: '1 April 2024',
  reason: 'Boiler 2 was added after the library was pinned.',
};
