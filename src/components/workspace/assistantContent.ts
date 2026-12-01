import { aggregateLedger, comparisonFilters, filterLedger, ledgerLink, ledgerNumber, sourceFor, type DemoRecord, type LedgerFilters } from '../../data/demoLedger';
import type { YearEmissionsData } from '../../types';
import { dashboardPages, sections, type Page } from './navigation';

export const formatAssistantNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format;

export type AssistantReply = {
  text: string;
  metric?: string;
  source?: string;
  series?: { label: string; value: number }[];
  seriesLabel?: string;
  link?: { label: string; href: string };
};

export const articles = [
  { title: 'Getting started', text: 'Review your organisation and the available reporting periods in Settings. Change the reporting year on Tula Intelligence dashboard to inspect another sample inventory.', page: 'periods' },
  { title: 'Activity records', text: 'Open Measure → Add a record to review the entry fields and the calculation provenance panel. Saving and live validation require connected activity and calculation services.', page: 'add-record' },
  { title: 'Emissions analytics', text: 'The dashboard and Trends & pathway use the shared reporting filters. Trends & pathway also offers an illustrative scenario.', page: 'trends' },
  { title: 'Evidence and verification', text: 'Use Evidence pack to locate linked records and review history when the evidence service is connected.', page: 'evidence' },
  { title: 'Regulatory filings', text: 'Open Filings to access reporting. The sample workspace provides a sample inventory CSV.', page: 'filings' },
] as const;

const defaults = ['What are my total emissions?', 'Compare emissions with last year.', 'Show my monthly emissions.'];
const prompts: Partial<Record<Page, string[]>> = {
  sites: ['Which facilities emit the most?', 'How do I configure a reporting period?'],
  records: ['How do I add an activity record?', 'Which records need correction?'],
  'add-record': ['Explain this emission calculation.', 'How do I add an activity record?'],
  quality: ['Which records need correction?', 'How do I add an activity record?'],
  calculations: ['Which emission factors were applied?', 'How do I add an activity record?'],
  trends: ['Which sources contribute the most emissions?', 'Show my monthly emissions.', 'Am I on track against my reduction target?'],
  close: ['Which records are blocking period close?', 'What evidence is missing?'],
  filings: ['What is the status of my filing?', 'What are my total emissions?'],
  periods: ['How do I configure a reporting period?'],
};

export function assistantPrompts(page: Page) {
  return prompts[page] ?? defaults;
}

export function assistantReply(question: string, data: YearEmissionsData, filters: LedgerFilters, rows: DemoRecord[], allRows: DemoRecord[]): AssistantReply {
  const source = filters.from ? `Demo inventory · ${filters.from} to ${filters.to}` : `Demo inventory · FY ${filters.year}`;
  const records = { label: 'Open source records', href: ledgerLink('records', filters) };
  const trends = { label: 'Open Trends & pathway', href: ledgerLink('trends', filters) };
  if (/add|enter|create/i.test(question) && /record|activity/i.test(question)) {
    return { text: articles[1].text, link: { label: 'Open Add a record', href: ledgerLink('add-record', filters) } };
  }
  if (/evidence|close|correction|quality/i.test(question)) {
    return { text: `${rows.filter(row => !row.evidence).length} matching demo records lack evidence. Data quality lists estimates and links to the full-year close checks.`, source,
      link: { label: 'Open Data quality', href: ledgerLink('quality', filters) } };
  }
  if (/factor|calculation|calorific|gwp/i.test(question)) return { text: 'Expand a demo activity record to see its factor reference and calculation run. Verified provenance requires the calculation service.', source, link: records };
  if (/filing/i.test(question)) return { text: 'Filings offers a filtered export of approved demo records.', link: { label: 'Open Filings', href: ledgerLink('filings', filters) } };
  if (/target|pathway|forecast/i.test(question)) return { text: 'An approved target is unavailable. Trends & pathway can illustrate a scenario using a rate you enter.', link: trends };
  if (/reporting period|configure/i.test(question)) return { text: articles[0].text, link: { label: 'Open Reporting periods', href: ledgerLink('periods', filters) } };
  if (/filter/i.test(question)) return { text: 'Use the reporting filters above the dashboard. Each chart and its source records follow that context.', source, link: records };
  const requestedYears = [...question.matchAll(/\b20\d{2}\b/g)].map(match => Number(match[0]));
  if (requestedYears.some(year => year !== filters.year)) return { text: 'Change the reporting year or date range in the page filters to ask about a different period.', source };
  const requestedScope = question.match(/scope\s*([123])/i)?.[1];
  if (requestedScope && filters.scope && filters.scope !== `scope${requestedScope}`) {
    return { text: 'That scope is outside the active report filters. Change the Scope filter to include it.', source };
  }
  if (/market.based/i.test(question) && filters.basis !== 'market') return { text: 'Choose Market-based in the Scope 2 basis filter to read that result.', source };
  if (!rows.length) return { text: 'No demo records match the current filters.', source, link: records };
  const scoped = requestedScope ? rows.filter(row => sourceFor(row).scope === `scope${requestedScope}`) : rows;
  const snapshot = requestedScope ? aggregateLedger(scoped, filters) : data;
  const link = requestedScope ? { ...records, href: ledgerLink('records', { ...filters, scope: `scope${requestedScope}` }) } : records;
  if (/biogenic/i.test(question)) return { metric: `${ledgerNumber(scoped.reduce((sum, row) => sum + Math.round((row.biogenicMemo ?? 0) * 1000), 0) / 1000)} tCO₂`,
    text: 'Biogenic CO₂ is a memo item outside gross emissions.', source, link };
  if (/compar|last year|previous year|increas|decreas|why|variance/i.test(question)) {
    const prior = comparisonFilters({ ...filters, scope: requestedScope ? `scope${requestedScope}` : filters.scope });
    const priorRows = prior ? filterLedger(allRows, prior) : [];
    if (!prior || !priorRows.length) return { text: 'There is no comparison data for the active reporting context.', source, link: trends };
    const priorTotal = aggregateLedger(priorRows, prior).totalEmissions;
    const delta = Math.round((snapshot.totalEmissions - priorTotal) * 1000) / 1000;
    return { metric: `${delta > 0 ? '+' : ''}${ledgerNumber(delta)} tCO₂e`,
      text: 'This is the measured difference in the demo records. Explaining its cause requires evidence.', source, link: trends,
      series: [{ label: 'Comparison', value: priorTotal }, { label: 'Current', value: snapshot.totalEmissions }], seriesLabel: 'Period totals · tCO₂e' };
  }
  if (/monthly|months|timeline/i.test(question)) {
    const count = /six months/i.test(question) ? 6 : Number(question.match(/last (\d+) months/i)?.[1] ?? snapshot.monthly.length);
    return { text: 'Monthly emissions for the active reporting context.', source, link,
      series: snapshot.monthly.slice(-Math.max(1, count)).map(month => ({ label: month.month, value: month.total })), seriesLabel: 'Monthly emissions · tCO₂e' };
  }
  if (/facilit|sources|contribut|rank/i.test(question)) {
    const ranked = /facilit/i.test(question) ? snapshot.topFacilities : snapshot.topSources;
    return { text: 'Highest contributors in the active demo inventory.', source, link,
      series: ranked.slice(0, 5).map(item => ({ label: item.name, value: item.emissions })), seriesLabel: 'Ranked emissions · tCO₂e' };
  }
  if (/emission|inventory|summari[sz]e|scope|gross/i.test(question)) return {
    metric: `${ledgerNumber(snapshot.totalEmissions)} tCO₂e`, text: `Gross emissions for the active filters. Scope 2 uses the ${filters.basis === 'market' ? 'market-based' : 'location-based'} method.`,
    source, link,
  };
  return { text: 'Try asking about inventory totals, monthly trends, comparisons, facilities or product guidance. For other questions, search the Help tab.' };
}

export function assistantPageLabel(page: Page) {
  for (const section of sections) {
    const match = section.pages.find(([id]) => id === page);
    if (match) return match[1];
  }
  return dashboardPages.find(([id]) => id === page)?.[1] ?? 'Tula Intelligence';
}
