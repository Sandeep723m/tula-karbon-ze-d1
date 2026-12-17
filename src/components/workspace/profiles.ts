import type { Page } from './navigation';

export const demoProfiles = [
  'Tenant Admin',
  'Data Entry Admin (Hyderabad)',
  'Verifier',
  'Reviewer',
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
  'Data Entry Admin (Hyderabad)': {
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
    summary: 'Inspect activity records shared for verification. Raise a ticket with feedback when a record needs clarification, then track the review team’s response.',
    next: available('records', 'Review shared activity records', 'Check submitted records and their evidence before sending feedback.'),
    sections: {
      Map: unavailable(sectionPages.Map, 'Map access is not needed', 'Use shared activity records and verification tickets for this role.'),
      Measure: available(sectionPages.Measure, 'Inspect shared activity records', 'Review the submitted values and evidence without changing records.'),
      Mitigate: unavailable(sectionPages.Mitigate, 'Analytics access is not needed', 'Use shared activity records and verification tickets for this role.'),
      Maintain: available('queries', 'Raise or track tickets', 'Send feedback against a record and follow the review team’s response.'),
      Report: unavailable(sectionPages.Report, 'Report access is not needed', 'Use shared activity records and verification tickets for this role.'),
    },
  },

};

export const workflowSections = ['Map', 'Measure', 'Mitigate', 'Maintain', 'Report'] as const;

const pagesByProfile: Record<DemoRole, Page[]> = {
  'Tenant Admin': ['overview', 'setup', 'sites', 'sources', 'documents', 'add-record', 'records', 'quality', 'reconciliation', 'calculations', 'factors', 'trends', 'review', 'queries', 'evidence', 'close', 'filings', 'organisation', 'periods', 'people'],
  'Data Entry Admin (Hyderabad)': ['overview', 'add-record', 'records', 'calculations', 'factors', 'trends', 'documents'],
  Reviewer: ['overview', 'records', 'review', 'evidence', 'queries', 'filings'],
  Verifier: ['overview', 'review', 'records', 'queries'],
};

export function pagesForProfile(role: DemoRole) {
  return new Set<Page>(pagesByProfile[role]);
}

export function profileSectionForPage(page: Page): typeof workflowSections[number] | null {
  if (page === 'documents') return 'Measure';
  if (['sites', 'sources', 'documents', 'quality', 'reconciliation'].includes(page)) return 'Map';
  if (['add-record', 'records', 'calculations', 'factors'].includes(page)) return 'Measure';
  if (page === 'trends') return 'Mitigate';
  if (['review', 'queries', 'evidence', 'close'].includes(page)) return 'Maintain';
  if (page === 'filings') return 'Report';
  return null;
}
