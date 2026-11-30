import { EMISSIONS_DATA } from '../../data/emissionsData';
import type { YearEmissionsData } from '../../types';
import { sections, type Page } from './navigation';

export const formatAssistantNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format;
const format = formatAssistantNumber;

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
  { title: 'Emissions analytics', text: 'Tula Intelligence dashboard combines Scope 1 and location-based Scope 2. Trends & pathway shows the full inventory with separate scope filters, historical trends and an illustrative scenario.', page: 'trends' },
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

export function assistantReply(question: string, data: YearEmissionsData, priorQuestion?: string): AssistantReply {
  const scopeMatch = /all scopes|scope 1[–-]3/i.test(question) ? null
    : question.match(/scope\s*([123])/i) ?? priorQuestion?.match(/scope\s*([123])/i);
  const scope = scopeMatch ? (`scope${scopeMatch[1]}` as 'scope1' | 'scope2' | 'scope3') : undefined;
  const scopeLabel = scope ? `Scope ${scope.at(-1)}${scope === 'scope2' ? ' location-based' : ''}` : 'Scope 1–3';
  const amount = (item: YearEmissionsData) => scope ? item.scopes[scope].value : item.totalEmissions;
  const year = data.year;
  const inventorySource = `Sample annual inventory · ${year}`;
  const analytics = { label: 'Open Trends & pathway', href: '#trends' };
  const reportedYears = [...question.matchAll(/\b20\d{2}\b/g)].map(match => Number(match[0]));

  if (/market.based|biogenic/i.test(question)) return { text: 'The annual inventory fixture does not provide validated market-based Scope 2 or biogenic CO₂ values. The Tula Intelligence dashboard includes separate illustrative UI examples for those measures.', source: inventorySource };
  if (/compar|last year|previous year|increas|decreas|why|variance/i.test(question)) {
    const current = reportedYears.length > 1 ? EMISSIONS_DATA[reportedYears[1]] : reportedYears.length ? EMISSIONS_DATA[reportedYears[0]] : data;
    const previous = EMISSIONS_DATA[reportedYears.length > 1 ? reportedYears[0] : (current?.year ?? year) - 1];
    if (!previous || !current) return { text: 'Both annual snapshots are needed for a like-for-like comparison. At least one selected sample year is unavailable.', source: inventorySource, link: analytics };
    const delta = amount(current) - amount(previous);
    const change = amount(previous) === 0 ? '' : ` (${format(Math.abs(delta / amount(previous) * 100))}%)`;
    return { metric: `${delta > 0 ? '+' : delta < 0 ? '−' : ''}${format(Math.abs(delta))} tCO₂e`,
      text: `${scopeLabel} ${delta === 0 ? 'was unchanged' : delta > 0 ? 'increased' : 'decreased'} from ${previous.year} to ${current.year}${change}. These totals show the size of the change. Explaining its cause requires the underlying activity and calculation records.`,
      source: `Sample annual inventory · ${previous.year} and ${current.year}`, link: analytics,
      series: [previous, current].map(item => ({ label: String(item.year), value: amount(item) })), seriesLabel: 'Annual comparison · tCO₂e' };
  }
  if (/monthly|six months|last \d+ months|monthly trend/i.test(question)) {
    const count = /six months/i.test(question) ? 6 : Number(question.match(/last (\d+) months/i)?.[1] ?? 12);
    const monthly = data.monthly.slice(-Math.max(1, count));
    const series = monthly.map(item => ({ label: item.month, value: scope ? item[scope] : item.total }));
    if (!series.length) return { text: 'Monthly figures are unavailable for this sample year.' };
    const peak = series.reduce((a, b) => a.value >= b.value ? a : b);
    return { metric: `${format(series.reduce((sum, item) => sum + item.value, 0))} tCO₂e`,
      text: `${scopeLabel} across ${series.length} sample months. ${peak.label} was highest at ${format(peak.value)} tCO₂e.`,
      source: `Sample monthly inventory · ${year}`, series, seriesLabel: 'Monthly emissions · tCO₂e', link: analytics };
  }
  if (/facilit|sources|contribut|rank/i.test(question) && !/unmapped|missing/i.test(question)) {
    const facility = /facilit/i.test(question);
    const ranked = [...(facility ? data.topFacilities : data.topSources)].sort((a,b) => b.emissions - a.emissions).slice(0, 5);
    return { text: ranked.length ? `${ranked[0].name} has the highest reported emissions among the listed sample ${facility ? 'facilities' : 'sources'}.` : 'This sample has no ranked entries.',
      source: `Sample ${facility ? 'facility' : 'source'} inventory · ${year}`, series: ranked.map(item => ({ label: item.name, value: item.emissions })), seriesLabel: 'Ranked emissions · tCO₂e', link: analytics };
  }
  if (/add|enter|create/i.test(question) && /record|activity/i.test(question)) return { text: articles[1].text, link: { label: 'Open Add a record', href: '#add-record' } };
  const unavailable = [
    [/factor|calculation|calorific|gwp/i, 'Applied factors, versions, calorific values, carbon origin and GWP provenance require the calculation service.', 'calculations'],
    [/filing|report readiness/i, 'Filing readiness requires an approved inventory and reporting service.', 'filings'],
    [/evidence|close|reconcil|block|correction|quality|unmapped|processing/i, 'Record-level findings require connected activity, evidence and review services.', 'quality'],
    [/target|pathway|forecast/i, 'An approved reduction target is unavailable. Trends & pathway can show an illustrative scenario using your chosen rate.', 'trends'],
  ] as const;
  for (const [pattern, text, page] of unavailable) {
    if (pattern.test(question)) return { text, link: { label: 'Open workspace page', href: `#${page}` } };
  }
  if (/filter|timeline/i.test(question)) return { text: 'Use the Scope dropdown on the Emission Timeline. Select a bar to see its monthly breakdown.', link: { label: 'Open Tula Intelligence dashboard', href: '#overview' } };
  if (/reporting period|configure/i.test(question)) return { text: articles[0].text, link: { label: 'Open Reporting periods', href: '#periods' } };
  if (/emission|inventory|summari[sz]e|scope|gross/i.test(question)) return {
    metric: `${format(amount(data))} tCO₂e`, text: `${year} sample · ${scopeLabel}. The Tula Intelligence dashboard headline uses Scope 1 plus location-based Scope 2. Biogenic CO₂ sits outside scope totals.`,
    source: inventorySource, link: analytics,
    series: scope ? undefined : (['scope1', 'scope2', 'scope3'] as const).map((key, index) => ({ label: index === 1 ? 'Scope 2 location-based' : `Scope ${index + 1}`, value: data.scopes[key].value })),
    seriesLabel: 'Annual scope breakdown · tCO₂e',
  };
  return { text: 'Try asking about inventory totals, monthly trends, comparisons, facilities or product guidance. For other questions, search the Help tab.' };
}

export function assistantPageLabel(page: Page) {
  for (const section of sections) {
    const match = section.pages.find(([id]) => id === page);
    if (match) return match[1];
  }
  return 'Tula Intelligence';
}
