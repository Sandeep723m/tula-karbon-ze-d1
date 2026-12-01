export const sections = [
  { label: 'Map', pages: [
    ['sites', 'Sites & facilities'], ['sources', 'Emission sources'], ['documents', 'Bills & documents'],
  ] },
  { label: 'Measure', pages: [
    ['add-record', 'Add a record'], ['records', 'Activity records'], ['quality', 'Data quality'],
    ['reconciliation', 'Reconciliation'], ['calculations', 'Calculations'], ['factors', 'Factors & fuel data'],
  ] },
  { label: 'Mitigate', pages: [['trends', 'Trends & pathway']] },
  { label: 'Maintain', pages: [
    ['review', 'Review queue'], ['queries', 'Verifier queries'], ['evidence', 'Evidence pack'], ['close', 'Period close'],
  ] },
  { label: 'Report', pages: [['filings', 'Filings']] },
  { label: 'Settings', pages: [
    ['organisation', 'Organisation'], ['periods', 'Reporting periods'], ['people', 'People & roles'],
  ] },
] as const;

export const dashboardPages = [
  ['overview', 'Tula Intelligence'],
  ['home-2', 'Home-2'],
  ['home-3', 'Home-3'],
] as const;

export type DashboardPage = typeof dashboardPages[number][0];
export type Page = DashboardPage | typeof sections[number]['pages'][number][0];

export function pageFromLocation(): Page {
  const id = window.location.hash.slice(1).split('?')[0];
  const dashboard = dashboardPages.find(([page]) => page === id);
  if (dashboard) return dashboard[0];
  for (const section of sections) {
    for (const [page] of section.pages) {
      if (page === id) return page;
    }
  }
  return 'overview';
}
