export const sections = [
  { label: 'Map', pages: [
    ['sites', 'Sites & facilities'], ['sources', 'Emission sources'], ['documents', 'Bills & documents'],
    ['quality', 'Data quality'], ['reconciliation', 'Reconciliation'],
  ] },
  { label: 'Measure', pages: [
    ['add-record', 'Add a record'], ['records', 'Activity records'],
    ['calculations', 'Calculations'], ['factors', 'Factors & fuel data'],
  ] },
  { label: 'Mitigate', pages: [['trends', 'Trends & pathway']] },
  { label: 'Maintain', pages: [
    ['review', 'Review queue'], ['queries', 'Verifier queries'], ['evidence', 'Evidence pack'], ['close', 'Period close'],
  ] },
  { label: 'Report', pages: [['filings', 'Filings']] },
  { label: 'Settings', pages: [
    ['setup', 'Setup checklist'], ['organisation', 'Organisation'], ['periods', 'Reporting periods'], ['people', 'People & roles'],
  ] },
] as const;

export const dashboardPages = [
  ['overview', 'Overview'],
] as const;

export type DashboardPage = typeof dashboardPages[number][0];
export type Page = DashboardPage | typeof sections[number]['pages'][number][0] | 'notifications';

export function pageFromLocation(): Page {
  const id = window.location.hash.slice(1).split('?')[0];
  if (id === 'notifications') return 'notifications';
  const dashboard = dashboardPages.find(([page]) => page === id);
  if (dashboard) return dashboard[0];
  for (const section of sections) {
    for (const [page] of section.pages) {
      if (page === id) return page;
    }
  }
  return 'overview';
}
