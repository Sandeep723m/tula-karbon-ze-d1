import type { Page } from './navigation';

export const demoProfiles = [
  'Tenant Admin',
  'Data Entry Admin (Hyderabad)',
  'Reviewer',
  'Verifier',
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
    summary: 'Record activity for the assigned Hyderabad facility, track returned items, and review site trends.',
    next: available('add-record', 'Add a record', 'Enter activity details and submit the record for review.'),
    sections: {
      Map: unavailable(sectionPages.Map, 'Facility setup is managed by Tenant Admin', 'Use the facility assigned to your profile.'),
      Measure: available('add-record', 'Add a record', 'Enter activity details and submit the record for review.'),
      Mitigate: available(sectionPages.Mitigate, 'View site trends', 'Review emissions trends for the assigned facility.'),
      Maintain: unavailable(sectionPages.Maintain, 'Track review status', 'Review and approval are handled by the Reviewer.'),
      Report: unavailable(sectionPages.Report, 'Reporting is restricted', 'The Reviewer prepares the approved period report.'),
    },
  },
  Reviewer: {
    summary: 'Internal organisation reviewer: check submitted activity records and return corrections. The external verifier issues the signed verification PDF.',
    next: available(sectionPages.Maintain, 'Open the review queue', 'Start with submitted records waiting for internal review.'),
    sections: {
      Map: unavailable(sectionPages.Map, 'Map access is restricted', 'Reviewer access is focused on submitted records and reporting.'),
      Measure: available(sectionPages.Measure, 'Review activity records', 'Check submitted entries and their supporting evidence.'),
      Mitigate: unavailable(sectionPages.Mitigate, 'Analytics access is restricted', 'Reviewer access is focused on submitted records and reporting.'),
      Maintain: available(sectionPages.Maintain, 'Review pending records', 'Approve complete records or return them with feedback for Data Entry.'),
      Report: unavailable(sectionPages.Report, 'Verification report is issued externally', 'The authorised third-party Verifier provides the signed verification PDF.'),
    },
  },
  Verifier: {
    summary: 'Government-authorised third-party verifier: assess the submitted inventory, send findings, and provide a signed verification PDF.',
    next: available('review', 'Open assigned verification', 'Review the submitted package, resolve findings, and provide the signed PDF report.'),
    sections: {
      Map: unavailable(sectionPages.Map, 'Map access is restricted', 'Use the assigned submission package and its included facilities.'),
      Measure: available('records', 'Inspect submitted records', 'Review values, evidence and calculation details without editing source records.'),
      Mitigate: unavailable(sectionPages.Mitigate, 'Analytics access is restricted', 'Use the assigned submission package for verification.'),
      Maintain: available('queries', 'Send verification findings', 'Request clarification or corrections and track the organisation response.'),
      Report: available('filings', 'Provide verification PDF', 'Upload the authorised, signed PDF for the submitted reporting package.'),
    },
  },

};

export const workflowSections = ['Map', 'Measure', 'Mitigate', 'Maintain', 'Report'] as const;

const pagesByProfile: Record<DemoRole, Page[]> = {
  'Tenant Admin': ['overview', 'setup', 'sites', 'sources', 'documents', 'add-record', 'records', 'quality', 'reconciliation', 'calculations', 'factors', 'trends', 'review', 'queries', 'evidence', 'close', 'filings', 'organisation', 'periods', 'people', 'notifications'],
  'Data Entry Admin (Hyderabad)': ['overview', 'add-record', 'records', 'trends', 'documents', 'notifications'],
  Reviewer: ['overview', 'review', 'notifications'],
  Verifier: ['overview', 'review', 'records', 'evidence', 'queries', 'filings', 'notifications'],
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
