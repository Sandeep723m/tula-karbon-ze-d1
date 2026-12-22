import { DEFAULT_REPORTING_YEAR, DEMO_DASHBOARD_METRICS, EMISSIONS_DATA, REPORTING_YEARS } from './emissionsData';
import type { YearEmissionsData } from '../types';

export const ledgerScopes = ['scope1', 'scope2', 'scope3'] as const;
export type LedgerScope = typeof ledgerScopes[number];
export const ledgerStatuses = ['Draft', 'Estimated', 'Awaiting review', 'Approved', 'Returned'] as const;
export type LedgerStatus = typeof ledgerStatuses[number];
export const standardLedgerSites = [
  { id: 'south', name: 'Tuticorin Plant 1', code: 'TUT1', location: 'Thoothukudi', organisation: 'Zenith Testing', status: 'Active' },
  { id: 'west', name: 'ZET', code: 'T1', location: 'Hyderabad', organisation: 'Zenith Testing', status: 'Active' },
  { id: 'test-bw', name: 'TEST', code: 'BW', location: 'Hyderabad', organisation: 'Zenith Testing', status: 'Active' },
] as const;
export const ledgerSites = standardLedgerSites;
// The demo Data Entry profile is assigned to one facility; this is sample UI scope, not authorization.
export const demoDataEntrySiteIds = ['west'] as const;
export const ledgerSources = [
  { id: 'fuel', name: 'Stationary fuel', scope: 'scope1', category: '', origin: 'Fossil', factor: 'TC-FUEL-01' },
  { id: 'fleet', name: 'Owned fleet fuel', scope: 'scope1', category: '', origin: 'Fossil', factor: 'TC-FLEET-01' },
  { id: 'grid', name: 'Purchased electricity', scope: 'scope2', category: '', origin: 'Grid', factor: 'TC-GRID-01' },
  { id: 'heat', name: 'Purchased heat', scope: 'scope2', category: '', origin: 'Grid', factor: 'TC-HEAT-01' },
  { id: 'freight', name: 'Upstream freight', scope: 'scope3', category: 'Category 4', origin: 'Value chain', factor: 'TC-FREIGHT-01' },
  { id: 'materials', name: 'Purchased materials', scope: 'scope3', category: 'Category 1', origin: 'Value chain', factor: 'TC-MATERIAL-01' },
  { id: 'travel', name: 'Business travel', scope: 'scope3', category: 'Category 6', origin: 'Value chain', factor: 'TC-TRAVEL-01' },
  { id: 'waste', name: 'Waste generated in operations', scope: 'scope3', category: 'Category 5', origin: 'Value chain', factor: 'TC-WASTE-01' },
] as const;

export type DemoRecord = {
  id: string;
  date: string;
  reportingYear?: number;
  periodStart?: string;
  periodEnd?: string;
  category?: string;
  sourceLabel?: string;
  quantity?: number;
  unit?: string;
  enteredBy?: string;
  enteredAt?: string;
  revision?: number;
  site: string;
  source: typeof ledgerSources[number]['id'];
  location: number;
  market?: number;
  biogenicMemo?: number;
  status: LedgerStatus;
  evidence: boolean;
  evidenceName?: string;
  reviewFeedback?: string;
  method: 'Activity-based' | 'Spend-based';
  run: string;
  confirmation?: { calorific: number; source: string; confirmedBy: string; confirmedAt: string };
};

export type LedgerFilters = {
  year: number;
  from: string;
  to: string;
  organisation: string;
  site: string;
  source: string;
  scope: string;
  category: string;
  status: string;
  evidence: string;
  method: string;
  basis: 'location' | 'market';
  comparison: 'prior' | 'baseline' | 'target';
  baselineYear: number;
};

export const defaultLedgerFilters: LedgerFilters = {
  year: DEFAULT_REPORTING_YEAR, from: '', to: '', organisation: '', site: '', source: '', scope: '',
  category: '', status: '', evidence: '', method: '', basis: 'location', comparison: 'prior', baselineYear: 2023,
};
export const scopeName = (scope: LedgerScope) => scope === 'scope1' ? 'Scope 1' : scope === 'scope2' ? 'Scope 2' : 'Scope 3';
/** Fiscal reporting year begins on 1 April. */
export function reportingYearForDate(date: string) {
  const [year, month] = date.split('-').map(Number);
  return month >= 4 ? year : year - 1;
}
export function reportingYearForRecord(row: Pick<DemoRecord, 'date'> & Partial<Pick<DemoRecord, 'periodStart' | 'reportingYear'>>) {
  return row.reportingYear ?? reportingYearForDate(row.periodStart ?? row.date);
}
export const sourceFor = (row: DemoRecord) => ledgerSources.find(source => source.id === row.source)!;
export const siteFor = (row: DemoRecord) => ledgerSites.find(site => site.id === row.site) ?? ({ id: row.site, name: row.site, code: '', location: '', organisation: '', status: 'Active' } as const);
export const tonnesFor = (row: DemoRecord, basis: LedgerFilters['basis']) =>
  basis === 'market' && sourceFor(row).scope === 'scope2' ? row.market : row.location;
const demoActivityFactors: Record<DemoRecord['source'], { unit: string; tonnesPerUnit: number }> = {
  fuel: { unit: 'L', tonnesPerUnit: 0.00268 }, fleet: { unit: 'L', tonnesPerUnit: 0.00268 },
  grid: { unit: 'kWh', tonnesPerUnit: 0.00045 }, heat: { unit: 'MWh', tonnesPerUnit: 0.2 },
  freight: { unit: 'tonne-km', tonnesPerUnit: 0.0001 }, materials: { unit: 'kg', tonnesPerUnit: 0.0005 },
  travel: { unit: 'km', tonnesPerUnit: 0.00018 }, waste: { unit: 'kg', tonnesPerUnit: 0.00045 },
};
/** Actual entered quantities take precedence; demo-only records get a stable quantity from their emissions. */
export function activityQuantityFor(row: DemoRecord) {
  const fallback = demoActivityFactors[row.source];
  if (row.quantity != null) return { value: row.quantity, unit: row.unit ?? fallback.unit };
  return { value: Math.round(row.location / fallback.tonnesPerUnit), unit: row.unit ?? fallback.unit };
}
export const ledgerNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 3 }).format;
const asMillis = (amount: number) => Math.round(amount * 1000);
const asTonnes = (amount: number) => amount / 1000;
export const sumTonnes = (rows: DemoRecord[], basis: LedgerFilters['basis']) =>
  asTonnes(rows.reduce((sum, row) => sum + asMillis(tonnesFor(row, basis) ?? 0), 0));

// Use the original monthly fixture as the ledger authority so all reporting views reconcile.
export const seedDemoLedger: DemoRecord[] = [2022, ...REPORTING_YEARS].flatMap(year => {
  const months = EMISSIONS_DATA[year].monthly;
  const allocation = (month: number, amount: number, scope: LedgerScope) => {
    const annual = months.reduce((sum, row) => sum + row[scope], 0);
    const cumulative = months.slice(0, month).reduce((sum, row) => sum + row[scope], 0);
    return Math.round((cumulative + months[month][scope]) / annual * amount) - Math.round(cumulative / annual * amount);
  };
  return months.flatMap((month, index) => {
    const market = allocation(index, asMillis(DEMO_DASHBOARD_METRICS[year]?.market ?? 1094.6), 'scope2');
    const memo = allocation(index, asMillis(DEMO_DASHBOARD_METRICS[year]?.biogenic ?? 365.8), 'scope1');
    const monthCode = String(index + 1).padStart(2, '0');
    return ledgerSources.flatMap((source, sourceIndex) => {
      const portion = source.id === 'fuel' ? .70 : source.id === 'fleet' ? .30 :
        source.id === 'grid' ? .75 : source.id === 'heat' ? .25 :
          source.id === 'freight' ? .36 : source.id === 'materials' ? .28 : source.id === 'travel' ? .21 : .15;
      const amount = asMillis(month[source.scope] * portion);
      const split = (value: number, siteIndex: number) => siteIndex === 0 ? Math.round(value * .61) :
        siteIndex === 1 ? Math.round(value * .20) : value - Math.round(value * .61) - Math.round(value * .20);
      return standardLedgerSites.map((site, siteIndex) => {
        const sequence = index * 24 + sourceIndex * 3 + siteIndex;
        const evidence = sequence % 11 !== 0;
        const status: LedgerStatus = !evidence ? 'Draft' : sequence % 7 === 0 ? 'Estimated' : sequence % 5 === 0 ? 'Awaiting review' : 'Approved';
        return {
          id: `ACT-${year}-${monthCode}-${sourceIndex + 1}${siteIndex + 1}`,
          date: `${year}-${monthCode}-${siteIndex ? '21' : '08'}`,
          reportingYear: index + 1 >= 4 ? year : year - 1,
          site: site.id, source: source.id, location: asTonnes(split(amount, siteIndex)),
          market: source.scope === 'scope2' ? asTonnes(split(market, siteIndex)) : undefined,
          biogenicMemo: source.scope === 'scope1' ? asTonnes(split(memo, siteIndex)) : undefined,
          status, evidence, method: source.id === 'materials' ? 'Spend-based' : 'Activity-based',
          run: `CALC-${year}-${monthCode}`,
        };
      });
    });
  });
});

export function filterLedger(rows: DemoRecord[], filters: LedgerFilters) {
  const from = filters.from || `${filters.year}-04-01`;
  const to = filters.to || `${filters.year + 1}-03-31`;
  return rows.filter(row => {
    if (reportingYearForRecord(row) !== filters.year) return false;
    const recordFrom = row.periodStart ?? row.date;
    const recordTo = row.periodEnd ?? row.date;
    if (recordFrom > to || recordTo < from) return false;
    const site = siteFor(row);
    const source = sourceFor(row);
    return (!filters.organisation || site.organisation === filters.organisation) &&
      (!filters.site || row.site === filters.site) && (!filters.source || row.source === filters.source) &&
      (!filters.scope || source.scope === filters.scope) && (!filters.category || source.category === filters.category) &&
      (!filters.status || row.status === filters.status) && (!filters.method || row.method === filters.method) &&
      (!filters.evidence || row.evidence === (filters.evidence === 'present'));
  });
}

export function comparisonFilters(filters: LedgerFilters): LedgerFilters | null {
  if (filters.comparison === 'target') return null;
  const referenceYear = filters.comparison === 'baseline' ? filters.baselineYear : filters.year - 1;
  if (filters.comparison === 'baseline' && filters.year === referenceYear) return null;
  function equivalent(date: string) {
    if (!date) return '';
    const [year, month, day] = date.split('-').map(Number);
    const target = year + referenceYear - filters.year;
    const clamped = Math.min(day, new Date(Date.UTC(target, month, 0)).getUTCDate());
    return `${target}-${String(month).padStart(2, '0')}-${String(clamped).padStart(2, '0')}`;
  }
  const from = equivalent(filters.from);
  const to = equivalent(filters.to);
  if (from && from < '2022-01-01') return null;
  return { ...filters, year: referenceYear, from, to };
}

export function aggregateLedger(rows: DemoRecord[], filters: LedgerFilters): YearEmissionsData {
  const base = EMISSIONS_DATA[filters.year] ?? EMISSIONS_DATA[DEFAULT_REPORTING_YEAR];
  const totals = ledgerScopes.map(scope => sumTonnes(rows.filter(row => sourceFor(row).scope === scope), filters.basis));
  const totalEmissions = asTonnes(totals.reduce((sum, value) => sum + asMillis(value), 0));
  const grouped = <T extends { id: string; name: string }>(groups: readonly T[], key: 'site' | 'source') =>
    groups.map(group => {
      const subset = rows.filter(row => row[key] === group.id);
      const emissions = sumTonnes(subset, filters.basis);
      return {
        id: group.id, name: group.name, category: key === 'site' ? 'facility' as const : 'source' as const, emissions,
        percentage: totalEmissions ? emissions / totalEmissions * 100 : 0,
        primaryScope: scopeName(sourceFor(subset[0] ?? seedDemoLedger[0]).scope) as 'Scope 1' | 'Scope 2' | 'Scope 3',
        trend: 0,
      };
    }).filter(row => row.emissions > 0);
  const monthKeys = [...new Set(rows.map(row => row.date.slice(0, 7)))].sort();
  return {
    ...base, year: filters.year, totalEmissions,
    scopes: Object.fromEntries(ledgerScopes.map((scope, index) => [scope, {
      ...base.scopes[scope], value: totals[index], percentage: totalEmissions ? totals[index] / totalEmissions * 100 : 0,
    }])) as YearEmissionsData['scopes'],
    monthly: monthKeys.map(key => {
      const monthRows = rows.filter(row => row.date.startsWith(key));
      const label = new Intl.DateTimeFormat('en', { month: 'short', ...(filters.from && filters.to && filters.from.slice(0, 4) !== filters.to.slice(0, 4) ? { year: '2-digit' } : {}), timeZone: 'UTC' }).format(new Date(`${key}-01T00:00:00Z`));
      return {
        month: label, total: sumTonnes(monthRows, filters.basis),
        scope1: sumTonnes(monthRows.filter(row => sourceFor(row).scope === 'scope1'), filters.basis),
        scope2: sumTonnes(monthRows.filter(row => sourceFor(row).scope === 'scope2'), filters.basis),
        scope3: sumTonnes(monthRows.filter(row => sourceFor(row).scope === 'scope3'), filters.basis),
      };
    }),
    topFacilities: grouped(ledgerSites, 'site'), topSources: grouped(ledgerSources, 'source'),
  };
}

export function filtersFromParams(params: URLSearchParams): LedgerFilters {
  const filters = { ...defaultLedgerFilters };
  const year = Number(params.get('year'));
  if (REPORTING_YEARS.includes(year)) filters.year = year;
  const baseline = Number(params.get('baselineYear'));
  if (REPORTING_YEARS.includes(baseline)) filters.baselineYear = baseline;
  const choices = {
    organisation: ledgerSites.map(site => site.organisation), site: ledgerSites.map(site => site.id), source: ledgerSources.map(source => source.id),
    scope: ledgerScopes, category: ['Category 1', 'Category 4'], status: ledgerStatuses,
    evidence: ['present', 'missing'], method: ['Activity-based', 'Spend-based'],
  };
  for (const key of Object.keys(choices) as (keyof typeof choices)[]) {
    const value = params.get(key) ?? '';
    if ((choices[key] as readonly string[]).includes(value)) filters[key] = value;
  }
  if (params.get('basis') === 'market') filters.basis = 'market';
  const comparison = params.get('comparison');
  if (comparison === 'baseline' || comparison === 'target') filters.comparison = comparison;
  for (const key of ['from', 'to'] as const) {
    const value = params.get(key) ?? '';
    if (isDemoDate(value)) filters[key] = value;
  }
  if (filters.from && filters.to && filters.from <= filters.to) {
    filters.year = reportingYearForDate(filters.to);
  } else {
    filters.from = '';
    filters.to = '';
  }
  return filters;
}

export function isDemoDate(value: string) {
  if (!/^20(23|24|25|26)-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const ledgerLink = (page: string, filters: LedgerFilters) =>
  `#${page}?${new URLSearchParams(Object.entries(filters).map(([key, value]) => [key, String(value)]))}`;

export function downloadLedger(rows: DemoRecord[], filters: LedgerFilters, filing = false, excluded: DemoRecord[] = [], filingState?: 'Final' | 'Provisional') {
  const escape = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = [
    ['Record', 'Date', 'Organisation', 'Facility', 'Source', 'Scope', 'Scope 3 category', 'Activity quantity', 'Unit', 'Scope 2 basis', 'tCO2e', 'Biogenic CO2 memo t', 'Status', 'Evidence', 'Evidence filename', 'Calculation method', 'Factor reference', 'Run', 'Reporting context', 'Dataset'],
    ...rows.map(row => [row.id, row.date, siteFor(row).organisation, siteFor(row).name, sourceFor(row).name, scopeName(sourceFor(row).scope),
      sourceFor(row).category, activityQuantityFor(row).value, activityQuantityFor(row).unit, filters.basis, tonnesFor(row, filters.basis), row.biogenicMemo, row.status, row.evidence ? 'Linked' : 'Missing', row.evidenceName ?? '', row.method, sourceFor(row).factor + ' v1', row.run,
      `${filingState ? filingState + ' · ' : ''}${filters.from || filters.year + '-01-01'} to ${filters.to || filters.year + '-12-31'}`, 'Inventory data']),
    ...excluded.map(row => [row.id, row.date, siteFor(row).organisation, siteFor(row).name, sourceFor(row).name,
      scopeName(sourceFor(row).scope), sourceFor(row).category, '', '', filters.basis, '', '', row.status, '', '', '', '', row.run,
      row.status === 'Returned' ? 'Excluded: returned' : 'Excluded: result unavailable for selected basis', 'Inventory data']),
    ['Total', '', '', '', '', '', '', '', '', filters.basis, sumTonnes(rows, filters.basis), '', '', '', '', '', '', '', filingState, 'Inventory data'],
  ].map(row => row.map(escape).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `tula-${filing ? 'approved-inventory' : 'activity'}-${filters.year}.csv`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
