import type { Page } from './navigation';

export const demoProfiles = [
  'Tenant Admin',
  'Data Entry (Hyderabad)',
  'Reviewer',
  'Verifier',
  'Super Admin',
] as const;

export type DemoRole = typeof demoProfiles[number];

type Section = 'Map' | 'Measure' | 'Mitigate' | 'Maintain' | 'Report';
type SectionGuide = { page: Page; title: string; detail: string; available: boolean };

const sectionPages: Record<Section, Page> = {
  Map: 'sites', Measure: 'records', Mitigate: 'trends', Maintain: 'review', Report: 'filings',
};

const unavailable = (page: Page, title: string, detail: string): SectionGuide => ({ page, title, detail, available: false });
const available = (page: Page, title: string, detail: string): SectionGuide => ({ page, title, detail, available: true });

export const profileGuidance: Record<DemoRole, {
  summary: string;
  next: SectionGuide;
  sections: Record<Section, SectionGuide>;
}> = {
  'Tenant Admin': {
    summary: 'The audit showed setup 5 of 6 complete, with emission sources still outstanding. Finish Map setup before collecting activity.',
    next: available('setup', 'Continue workspace setup', 'Complete the remaining emission source setup.'),
    sections: {
      Map: available('setup', 'Finish organisation setup', 'Complete the remaining emission source setup.'),
      Measure: available('add-record', 'Collect activity data', 'The audit snapshot had no activity records and no calculated emissions. Add complete records before calculating.'),
      Mitigate: available(sectionPages.Mitigate, 'Explore the pathway', 'Compare emissions and reduction assumptions.'),
      Maintain: available(sectionPages.Maintain, 'Resolve and close', 'Review records, answer queries and close a ready period.'),
      Report: available(sectionPages.Report, 'Prepare the report', 'Export only after approvals and calculations are complete.'),
    },
  },
  'Data Entry (Hyderabad)': {
    summary: 'Enter activity records for the Hyderabad workspace and submit them for review.',
    next: available('add-record', 'Add a record', 'Enter activity details and submit the record for review.'),
    sections: {
      Map: available(sectionPages.Map, 'Check assigned facilities', 'Review facility coverage for the workspace.'),
      Measure: available('add-record', 'Add a record', 'Enter activity details and submit the record for review.'),
      Mitigate: unavailable(sectionPages.Mitigate, 'View reduction trends', 'This profile focuses on data collection.'),
      Maintain: unavailable(sectionPages.Maintain, 'Track review status', 'Review and approval are handled by the Reviewer.'),
      Report: unavailable(sectionPages.Report, 'Reporting is restricted', 'The Reviewer prepares the approved period report.'),
    },
  },
  Reviewer: {
    summary: 'Review submitted activity records, approve complete entries, or send correction feedback to Data Entry. Tenant Admins can review the same queue.',
    next: available(sectionPages.Maintain, 'Open the review queue', 'Start with submitted records waiting for approval.'),
    sections: {
      Map: unavailable(sectionPages.Map, 'Map access is restricted', 'Reviewer access is limited to activity records and the review queue.'),
      Measure: available(sectionPages.Measure, 'Review activity records', 'Check submitted entries and their supporting evidence.'),
      Mitigate: unavailable(sectionPages.Mitigate, 'Analytics access is restricted', 'Reviewer access is limited to activity records and the review queue.'),
      Maintain: available(sectionPages.Maintain, 'Review pending records', 'Approve complete records or return them with feedback for Data Entry.'),
      Report: available(sectionPages.Report, 'Export the year report', 'Export a PDF for the selected reporting year, organisation, and facility after period close.'),
    },
  },
  Verifier: {
    summary: 'The audit found no reporting period shared with the Verifier. Ask the Tenant Admin to grant period access before reviewing or querying records.',
    next: available('queries', 'Review verifier queries', 'Select a shared record or period before raising a question. If no period is listed, ask the Tenant Admin to share it.'),
    sections: {
      Map: available(sectionPages.Map, 'Review the boundary', 'Check which facilities and sources are in scope.'),
      Measure: available(sectionPages.Measure, 'Inspect shared records', 'No reporting period was shared in the audit, so there were no records available to verify.'),
      Mitigate: available(sectionPages.Mitigate, 'Compare the pathway', 'Review trends without changing the inventory.'),
      Maintain: available('queries', 'Raise or track a query', 'Choose a shared period and record. Ask the Tenant Admin for period access if none is listed.'),
      Report: available(sectionPages.Report, 'Review report evidence', 'Report access depends on a period being shared with this Verifier profile.'),
    },
  },
  'Super Admin': {
    summary: 'The audit dashboard said 2 of 4 readiness checks needed action, but showed six checklist items with four marked as needing action. The platform console is not part of this tenant demo.',
    next: unavailable('overview', 'Tenant workspace unavailable', 'This demo does not include the platform administration console.'),
    sections: {
      Map: unavailable(sectionPages.Map, 'Tenant map unavailable', 'Switch to a tenant profile to view this workspace.'),
      Measure: unavailable(sectionPages.Measure, 'Tenant data unavailable', 'Switch to a tenant profile to view this workspace.'),
      Mitigate: unavailable(sectionPages.Mitigate, 'Tenant analytics unavailable', 'Switch to a tenant profile to view this workspace.'),
      Maintain: unavailable(sectionPages.Maintain, 'Tenant workflow unavailable', 'Switch to a tenant profile to view this workspace.'),
      Report: unavailable(sectionPages.Report, 'Tenant reports unavailable', 'Switch to a tenant profile to view this workspace.'),
    },
  },
};

export const workflowSections = ['Map', 'Measure', 'Mitigate', 'Maintain', 'Report'] as const;

const pagesByProfile: Record<DemoRole, Page[]> = {
  'Tenant Admin': ['overview', 'setup', 'sites', 'sources', 'documents', 'add-record', 'records', 'quality', 'reconciliation', 'calculations', 'factors', 'trends', 'review', 'queries', 'evidence', 'close', 'filings', 'organisation', 'periods', 'people'],
  'Data Entry (Hyderabad)': ['overview', 'add-record', 'records', 'calculations', 'factors', 'trends'],
  Reviewer: ['overview', 'records', 'review', 'filings'],
  Verifier: ['overview', 'sites', 'sources', 'documents', 'records', 'quality', 'factors', 'trends', 'queries', 'evidence', 'filings'],
  'Super Admin': ['overview'],
};

export function pagesForProfile(role: DemoRole) {
  return new Set<Page>(pagesByProfile[role]);
}

export function profileSectionForPage(page: Page): typeof workflowSections[number] | null {
  if (['sites', 'sources', 'documents', 'quality', 'reconciliation'].includes(page)) return 'Map';
  if (['add-record', 'records', 'calculations', 'factors'].includes(page)) return 'Measure';
  if (page === 'trends') return 'Mitigate';
  if (['review', 'queries', 'evidence', 'close'].includes(page)) return 'Maintain';
  if (page === 'filings') return 'Report';
  return null;
}
