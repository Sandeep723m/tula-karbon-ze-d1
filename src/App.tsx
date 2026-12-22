import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Bell, Building2, CalendarDays, Check, ChevronDown, ChevronRight, ClipboardList, FileCheck2, Gauge, Leaf, ListFilter, LogOut, Menu, Moon, Search, ShieldCheck, Sun, Upload, Users, Workflow, X } from 'lucide-react';
import logo from './assets/Untitled Design (2).png';
import darkLogo from './assets/Tula Carbon Logo with White Wordmark.png';
import { aggregateLedger, demoDataEntrySiteIds, filterLedger, filtersFromParams, ledgerSites, ledgerSources, reportingYearForRecord, siteFor, sumTonnes, type DemoRecord, type LedgerStatus } from './data/demoLedger';
import { missingFactorExample, type ApprovalScenario } from './data/approvalScenarios';
import { REPORTING_YEARS } from './data/emissionsData';
import { Button } from './components/workspace/Controls';
import { Overview, Trends } from './components/workspace/Inventory';
import { countReportingFilters, hasReportingFilters, ReportingFilters } from './components/workspace/ReportingFilters';
import { WorkflowPages, type DemoAudit, type DemoQuery } from './components/workspace/WorkflowPages';
import { reportingRows } from './components/workspace/ReportingState';
import { CapsuleChat } from './components/workspace/CapsuleChat';
import { type Page, pageFromLocation, sections } from './components/workspace/navigation';
import { demoAuditEvent, loadDemoBackend, saveDemoBackend, type DemoCalculationRun, type DemoFilingSubmission, type DemoQaCheck } from './data/demoBackend';
import { demoProfiles, pagesForProfile, type DemoRole } from './components/workspace/profiles';
import { CommandPalette } from './components/workspace/CommandPalette';
import { createOrganisationSetupDraft, defaultOrganisationSetup, restoreOrganisationSetup, type OrganisationSetupState } from './components/workspace/SetupPages';
import { reviewerVerifierFixture, type ReviewerVerifierScenario } from './data/reviewerVerifierScenarios';
import { ReviewerHome as ExternalVerifierHome } from './components/workspace/ReviewerWorkspace';
import { VerifierHome as InternalReviewerHome } from './components/workspace/VerifierWorkspace';
import { DataEntryHome } from './components/workspace/DataEntryWorkspace';
import { NotificationsPage, unreadNotificationCount } from './components/workspace/Notifications';

const pagesForNavigationRole = (role: DemoRole) => {
  const pages = new Set(pagesForProfile(role));
  if (role === 'Tenant Admin' || role.startsWith('Data Entry')) pages.delete('trends');
  return pages;
};

export default function App() {
  const [dark, setDark] = useState(() => {
    try { return localStorage.getItem('tula-color-mode') === 'dark'; }
    catch { return false; }
  });
  const [headerScrolled, setHeaderScrolled] = useState(() => window.scrollY > 10);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [page, setPage] = useState<Page>(pageFromLocation);
  const [filters, setFilters] = useState(() => filtersFromParams(new URLSearchParams(window.location.hash.split('?')[1])));
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [backend] = useState(loadDemoBackend);
  const liveBackend = useRef(backend);
  const [ledger, setLedger] = useState(backend.ledger);
  const [workflowScenario, setWorkflowScenario] = useState<ReviewerVerifierScenario>('live');
  const workflowScenarioYear = useRef(filters.year);
  const scenario: ApprovalScenario = 'standard';
  const [revisions, setRevisions] = useState<Record<number, number>>(backend.revisions);
  const [calculationRuns, setCalculationRuns] = useState<DemoCalculationRun[]>(backend.calculationRuns);
  const [factorRequested, setFactorRequested] = useState(backend.factorRequested);
  const [factorRequestOpen, setFactorRequestOpen] = useState(false);
  const factorRequestDialog = useRef<HTMLDialogElement>(null);
  const [factorAvailable, setFactorAvailable] = useState(backend.factorAvailable);
  const [confirmedWarnings, setConfirmedWarnings] = useState<string[]>([]);
  const [role, setRole] = useState<DemoRole>('Tenant Admin');
  const [notificationsUnread, setNotificationsUnread] = useState(() => unreadNotificationCount('Tenant Admin'));
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [signedOut, setSignedOut] = useState(() => {
    try { return sessionStorage.getItem('tula-demo-signed-out') === 'true'; }
    catch { return false; }
  });
  const [closed, setClosed] = useState<number[]>(backend.closed);
  const [audit, setAudit] = useState<DemoAudit[]>(backend.audit);
  const [filings, setFilings] = useState<DemoFilingSubmission[]>(backend.filings);
  const [qaChecks, setQaChecks] = useState<DemoQaCheck[]>(backend.qaChecks);
  const [queries, setQueries] = useState<DemoQuery[]>(backend.queries);
  const [organisationSetup, setOrganisationSetup] = useState<OrganisationSetupState>(() => {
    try {
      return restoreOrganisationSetup(JSON.parse(sessionStorage.getItem('tula-demo-organisation-setup') ?? 'null'));
    } catch { return defaultOrganisationSetup; }
  });
  const [newOrganisationSetup, setNewOrganisationSetup] = useState<OrganisationSetupState>(() => {
    try {
      const saved = sessionStorage.getItem('tula-demo-new-organisation-setup');
      return saved ? restoreOrganisationSetup(JSON.parse(saved)) : createOrganisationSetupDraft();
    } catch { return createOrganisationSetupDraft(); }
  });
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState('');
  const sequence = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const main = useRef<HTMLElement>(null);
  const profileMenu = useRef<HTMLDivElement>(null);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const profileMenuItems = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const refresh = (event?: Event) => {
      const updatedRole = (event as CustomEvent<{ role?: DemoRole }> | undefined)?.detail?.role;
      if (!updatedRole || updatedRole === role) setNotificationsUnread(unreadNotificationCount(role));
    };
    refresh();
    window.addEventListener('tula-notifications-updated', refresh);
    window.addEventListener('tula-reporting-package-updated', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('tula-notifications-updated', refresh);
      window.removeEventListener('tula-reporting-package-updated', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [role]);
  const section = role.startsWith('Data Entry') && page === 'documents'
    ? sections.find(group => group.label === 'Measure')
    : sections.find(group => group.pages.some(([id]) => id === page));
  const isDashboard = page === 'overview';
  const dashboardTitle = role === 'Reviewer' ? 'Internal review' : role === 'Verifier' ? 'External verification' : 'Emissions overview';
  const roleLabel = (profile: DemoRole) => profile === 'Reviewer' ? 'Reviewer · Internal' : profile === 'Verifier' ? 'Verifier · External' : profile;
  const title = page === 'overview' ? dashboardTitle : page === 'notifications' ? 'Notifications' : role.startsWith('Data Entry') && page === 'documents' ? 'Bulk uploads' : role === 'Reviewer' && page === 'review' ? 'Review queue' : role === 'Verifier' && page === 'review' ? 'Verification engagement' : role === 'Verifier' && page === 'evidence' ? 'Evidence & calculations' : role === 'Verifier' && page === 'queries' ? 'Verification findings' : role === 'Verifier' && page === 'filings' ? 'Verification report' : page === 'queries' && role === 'Reviewer' ? 'Review feedback' :
    section?.pages.find(([id]) => id === page)?.[1] ?? 'Overview';
  const periodStart = `${filters.year}-04-01`;
  const periodEnd = `${filters.year + 1}-03-31`;
  const closedView = closed.includes(filters.year) &&
    (!filters.from || filters.from >= periodStart && filters.from <= periodEnd) &&
    (!filters.to || filters.to >= periodStart && filters.to <= periodEnd);
  const visibleLedger = useMemo(() => role.startsWith('Data Entry') ?
    ledger.filter(row => demoDataEntrySiteIds.includes(row.site as typeof demoDataEntrySiteIds[number])) : ledger, [ledger, role]);
  const rows = useMemo(() => filterLedger(visibleLedger, filters), [visibleLedger, filters]);
  const data = useMemo(() => aggregateLedger(reportingRows(rows, filters.basis), filters), [rows, filters]);
  const latestCalculation = calculationRuns.filter(run => run.year === filters.year).at(-1);
  const currentRevision = revisions[filters.year] ?? 0;
  const stale = !!latestCalculation && latestCalculation.revision !== currentRevision;
  const activeFilterCount = countReportingFilters(filters, role, page);
  const showReportingFilters = hasReportingFilters(role, page) && page !== 'records';
  const accessiblePages = pagesForNavigationRole(role);
  const isDateInSetupPeriod = (date: string, year: number) => organisationSetup.periods.some(period =>
    period.start <= date && period.end >= date && Number(period.start.slice(0, 4)) === year);
  const hiddenTenantNavPages = role === 'Tenant Admin'
    ? new Set<Page>(['sites', 'sources', 'quality', 'reconciliation', 'evidence'])
    : new Set<Page>();
  const visibleSections = sections.map(group => {
    const pages = group.pages.filter(([id]) => accessiblePages.has(id) && !hiddenTenantNavPages.has(id))
      .map(([id, label]) => [id, role === 'Reviewer' && id === 'review' ? 'Review queue' : role === 'Reviewer' && id === 'filings' ? 'Period reports' : role === 'Verifier' && id === 'review' ? 'Verification engagement' : role === 'Verifier' && id === 'records' ? 'Submitted records' : role === 'Verifier' && id === 'evidence' ? 'Evidence & calculations' : role === 'Verifier' && id === 'queries' ? 'Verification findings' : role === 'Verifier' && id === 'filings' ? 'Verification PDF' : label] as const);
    if (role.startsWith('Data Entry') && group.label === 'Measure' && accessiblePages.has('documents')) {
      pages.push(['documents', 'Bulk uploads']);
      const measureOrder: Page[] = ['add-record', 'documents', 'records'];
      pages.sort((a, b) => {
        const aIndex = measureOrder.indexOf(a[0]);
        const bIndex = measureOrder.indexOf(b[0]);
        return (aIndex < 0 ? measureOrder.length : aIndex) - (bIndex < 0 ? measureOrder.length : bIndex);
      });
    }
    return { ...group, pages };
  }).filter(group => group.pages.length > 0);
  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault(); setPaletteOpen(value => !value);
      }
    }
    window.addEventListener('keydown', shortcuts);
    return () => window.removeEventListener('keydown', shortcuts);
  }, []);
  useEffect(() => {
    if (!profileMenuOpen) return;
    const frame = requestAnimationFrame(() => profileMenuItems.current?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
    function dismissOutside(event: PointerEvent) {
      if (!profileMenu.current?.contains(event.target as Node)) setProfileMenuOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', dismissOutside);
    };
  }, [profileMenuOpen]);
  useEffect(() => {
    const dialog = factorRequestDialog.current;
    if (!dialog) return;
    if (factorRequestOpen && !dialog.open) dialog.showModal();
    if (!factorRequestOpen && dialog.open) dialog.close();
  }, [factorRequestOpen]);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function applyReviewerVerifierScenario(next: ReviewerVerifierScenario) {
    if (next === 'live') {
      workflowScenarioYear.current = filters.year;
      const saved = liveBackend.current;
      setLedger(saved.ledger); setRevisions(saved.revisions); setClosed(saved.closed); setAudit(saved.audit);
      setCalculationRuns(saved.calculationRuns); setFilings(saved.filings); setQueries(saved.queries);
      setFactorAvailable(saved.factorAvailable); setFactorRequested(saved.factorRequested); setQaChecks(saved.qaChecks);
      setConfirmedWarnings([]); setWorkflowScenario('live'); setToast('Live workspace data restored.');
      return;
    }
    const year = filters.year;
    workflowScenarioYear.current = year;
    const fixture = reviewerVerifierFixture(next, year);
    const otherYearRows = ledger.filter(row => !row.date.startsWith(String(year)));
    const otherYearQueries = queries.filter(query => {
      const record = ledger.find(row => row.id === query.record);
      return record && !record.date.startsWith(String(year));
    });
    setLedger([...otherYearRows, ...fixture.rows]);
    setQueries([...otherYearQueries, ...fixture.queries]);
    setClosed(current => [...current.filter(item => item !== year), ...fixture.closed]);
    setRevisions(current => ({ ...current, [year]: fixture.revision }));
    setCalculationRuns(current => [...current.filter(run => run.year !== year), ...fixture.runs]);
    setAudit(current => current.filter(event => event.year !== year));
    setFilings(current => current.filter(filing => filing.year !== year));
    setConfirmedWarnings([]);
    setWorkflowScenario(next);
    setToast(`Workflow updated for FY ${year}.`);
  }

  function changeRole(next: DemoRole) {
    const roleUsesReviewScenarios = next === 'Reviewer' || next === 'Verifier';
    const currentRoleUsesReviewScenarios = role === 'Reviewer' || role === 'Verifier';
    if (roleUsesReviewScenarios && !currentRoleUsesReviewScenarios && workflowScenario === 'live') applyReviewerVerifierScenario('mixed');
    setRole(next);
    setProfileMenuOpen(false);
    setMobileMenuOpen(false);
    requestAnimationFrame(() => profileTrigger.current?.focus());
    if (!pagesForNavigationRole(next).has(page)) {
      setPage('overview');
      window.location.hash = '#overview';
    }
  }

  function signOut() {
    try { sessionStorage.setItem('tula-demo-signed-out', 'true'); }
    catch { /* The signed-out state still applies for this page view. */ }
    setSignedOut(true);
  }

  function returnToWorkspace() {
    try { sessionStorage.removeItem('tula-demo-signed-out'); }
    catch { /* The page remains available if browser storage is disabled. */ }
    setSignedOut(false);
  }

  function saveOrganisationSetup(next: OrganisationSetupState) {
    setOrganisationSetup(next);
    try { sessionStorage.setItem('tula-demo-organisation-setup', JSON.stringify(next)); }
    catch { /* Settings remain active for this page when browser storage is unavailable. */ }
  }

  function saveNewOrganisationSetup(next: OrganisationSetupState) {
    setNewOrganisationSetup(next);
    try { sessionStorage.setItem('tula-demo-new-organisation-setup', JSON.stringify(next)); }
    catch { /* The draft remains available for this page view when storage is unavailable. */ }
  }

  function startNewOrganisationSetup(next: OrganisationSetupState) {
    try {
      const archiveKey = 'tula-demo-organisation-archive-v1';
      const previous = JSON.parse(sessionStorage.getItem(archiveKey) ?? '[]');
      const archive = Array.isArray(previous) ? previous : [];
      sessionStorage.setItem(archiveKey, JSON.stringify([...archive, { archivedAt: new Date().toISOString(), setup: organisationSetup }].slice(-10)));
      sessionStorage.removeItem('tula-demo-new-organisation-setup');
    } catch { /* Keep the active workspace transition available for this session. */ }
    saveOrganisationSetup(next);
    setNewOrganisationSetup(createOrganisationSetupDraft());
    setToast('New organisation created and set as the active workspace.');
    window.location.hash = '#overview';
  }

  function handleProfileMenuKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault();
      setProfileMenuOpen(false);
      requestAnimationFrame(() => profileTrigger.current?.focus());
      return;
    }
    if (event.key === 'Tab') { setProfileMenuOpen(false); return; }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    const items = [...(profileMenuItems.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"], [role="menuitem"]') ?? [])];
    if (!items.length) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? items.length - 1 :
      (current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  }

  function append(batch: Omit<DemoRecord, 'id' | 'run'>[]) {
    if (!(role === 'Tenant Admin' || role.startsWith('Data Entry')) || !batch.length || batch.some(row =>
      closed.includes(row.reportingYear ?? reportingYearForRecord(row)) || !Number.isSafeInteger(Math.round(row.location * 1000)) || row.location <= 0 ||
      !ledgerSites.some(site => site.id === row.site) || !ledgerSources.some(source => source.id === row.source) ||
      !isDateInSetupPeriod(row.periodStart ?? row.date, row.reportingYear ?? reportingYearForRecord(row)) ||
      row.periodEnd != null && (!isDateInSetupPeriod(row.periodEnd, row.reportingYear ?? reportingYearForRecord(row)) || row.periodEnd < (row.periodStart ?? row.date)) ||
      role.startsWith('Data Entry') && !demoDataEntrySiteIds.includes(row.site as typeof demoDataEntrySiteIds[number]))) return false;
    const added = batch.map(row => {
      const number = ++sequence.current;
      return { ...row, id: `ACT-${number}`, run: `CALC-${number}` };
    });
    setLedger(current => [...current, ...added]);
    setRevisions(current => added.reduce((next, row) => {
      const year = row.reportingYear ?? reportingYearForRecord(row);
      next[year] = (next[year] ?? 0) + 1;
      return next;
    }, { ...current }));
    setAudit(current => [...current, ...added.map((row, index) => demoAuditEvent(row.id, row.confirmation ? `${row.status} · Calorific value confirmed` : row.status, reportingYearForRecord(row), index))]);
    setToast(`${added.length} record${added.length === 1 ? '' : 's'} added.`);
    return true;
  }

  function updateRecord(id: string, update: (row: DemoRecord) => DemoRecord, action: string) {
    const row = ledger.find(item => item.id === id);
    const year = row ? reportingYearForRecord(row) : 0;
    if ((role !== 'Tenant Admin' && role !== 'Reviewer') || !row || closed.includes(year)) return;
    const updated = update(row);
    if (updated === row) return;
    setLedger(current => current.map(item => item.id === id ? updated : item));
    setRevisions(current => ({ ...current, [year]: (current[year] ?? 0) + 1 }));
    setAudit(current => [...current, demoAuditEvent(id, action, year, sequence.current++)]);
    setToast(`${action} · ${id}`);
  }

  function changeStatus(id: string, status: LedgerStatus, feedback?: string) {
    const row = ledger.find(item => item.id === id);
    if (!row) return;
    const canSubmit = ['Draft', 'Estimated', 'Returned'].includes(row.status) && status === 'Awaiting review' && row.evidence;
    const canReview = row.status === 'Awaiting review' && (status === 'Returned' || status === 'Approved' && row.evidence);
    const dataEntrySubmit = role.startsWith('Data Entry') && demoDataEntrySiteIds.includes(row.site as typeof demoDataEntrySiteIds[number]) && canSubmit;
    if (dataEntrySubmit) {
      const year = reportingYearForRecord(row);
      if (closed.includes(year)) return;
      setLedger(current => current.map(item => item.id === id ? { ...item, status } : item));
      setRevisions(current => ({ ...current, [year]: (current[year] ?? 0) + 1 }));
      setAudit(current => [...current, demoAuditEvent(id, status, year, sequence.current++)]);
      setToast(`Record submitted for review · ${id}`);
      return;
    }
    if ((role !== 'Tenant Admin' && role !== 'Reviewer' && !dataEntrySubmit) || !(canSubmit || canReview) || role === 'Reviewer' && !canReview) return;
    updateRecord(id, () => ({ ...row, status, ...(status === 'Returned' ? { reviewFeedback: feedback?.trim() } : {}) }), status);
  }

  function reviseReturnedRecord(id: string, entry: { date: string; from: string; to: string; reportingYear: number; site: DemoRecord['site']; source: DemoRecord['source']; sourceName: string; category: string; quantity: number; unit: string; tonnes: number; confirmation?: NonNullable<DemoRecord['confirmation']>; evidence: true; evidenceName: string }) {
    const row = ledger.find(item => item.id === id);
    const year = row ? reportingYearForRecord(row) : 0;
    const revisedEmissions = Math.round(entry.tonnes * 1000) / 1000;
    if (!role.startsWith('Data Entry') || !row || row.status !== 'Returned' || closed.includes(year) ||
      !demoDataEntrySiteIds.includes(entry.site as typeof demoDataEntrySiteIds[number]) || !entry.evidenceName || !Number.isFinite(entry.quantity) || entry.quantity <= 0 || revisedEmissions <= 0 ||
      !entry.from || !entry.to || entry.from > entry.to || !isDateInSetupPeriod(entry.from, entry.reportingYear) || !isDateInSetupPeriod(entry.to, entry.reportingYear) ||
      !ledgerSources.some(source => source.id === entry.source)) return false;
    const updated = { ...row, date: entry.from, periodStart: entry.from, periodEnd: entry.to, reportingYear: entry.reportingYear, site: entry.site,
      source: entry.source, sourceLabel: entry.sourceName, category: entry.category, quantity: entry.quantity, unit: entry.unit,
      location: revisedEmissions, status: 'Awaiting review' as const, evidence: true, evidenceName: entry.evidenceName,
      reviewFeedback: undefined, enteredBy: role, enteredAt: new Date().toISOString(), revision: (row.revision ?? 1) + 1,
      confirmation: entry.confirmation, method: 'Activity-based' as const };
    setLedger(current => current.map(item => item.id === id ? updated : item));
    setRevisions(current => ({ ...current, [year]: (current[year] ?? 0) + 1 }));
    setAudit(current => [...current, demoAuditEvent(id, `Revision ${updated.revision} corrected and resubmitted`, year, sequence.current++)]);
    setToast(`Record ${id} corrected and resubmitted for verification.`);
    return true;
  }

  function attachEvidence(id: string, fileName: string) {
    const row = ledger.find(item => item.id === id);
    if (!row || !fileName || row.evidence || row.status === 'Approved') return;
    const canAttach = role === 'Tenant Admin' || role.startsWith('Data Entry') && demoDataEntrySiteIds.includes(row.site as typeof demoDataEntrySiteIds[number]);
    const year = reportingYearForRecord(row);
    if (!canAttach || closed.includes(year)) return;
    const action = `Evidence linked · ${fileName}`;
    setLedger(current => current.map(item => item.id === id ? { ...item, evidence: true, evidenceName: fileName } : item));
    setRevisions(current => ({ ...current, [year]: (current[year] ?? 0) + 1 }));
    setAudit(current => [...current, demoAuditEvent(id, action, year, sequence.current++)]);
    setToast(`Evidence reference added to ${id}. The file itself was not uploaded.`);
  }

  function closePeriod(year: number) {
    const periodRows = ledger.filter(row => reportingYearForRecord(row) === year);
    const calculation = calculationRuns.filter(run => run.year === year).at(-1);
    const calculationFresh = !!calculation && calculation.revision === (revisions[year] ?? 0);
    if (role !== 'Tenant Admin' || closed.includes(year) || !periodRows.length ||
      !calculationFresh || periodRows.some(row => row.status !== 'Approved' || !row.evidence)) return;
    setClosed(current => [...current, year]);
    setAudit(current => [...current, demoAuditEvent(`FY ${year}`, 'Closed', year, sequence.current++)]);
    setToast(`FY ${year} closed.`);
  }

  function reopenPeriod(year: number) {
    if (role !== 'Tenant Admin') return;
    setClosed(current => current.filter(item => item !== year));
    setAudit(current => [...current, demoAuditEvent(`FY ${year}`, 'Reopened', year, sequence.current++)]);
    setToast(`FY ${year} reopened. You can now edit its records.`);
  }

  function addQuery(id: string, question: string) {
    const row = rows.find(record => record.id === id);
    if (role !== 'Verifier' || !row || closed.includes(reportingYearForRecord(row))) return;
    const year = reportingYearForRecord(row);
    setQueries(current => [...current, { id: (current.at(-1)?.id ?? 0) + 1, record: id, question }]);
    setAudit(current => [...current, demoAuditEvent(id, 'Verifier query raised', year, sequence.current++)]);
    setToast(`Query raised for ${id}.`);
  }

  function answerQuery(id: number, response: string) {
    if (role !== 'Tenant Admin' && role !== 'Reviewer') return;
    const target = queries.find(query => query.id === id);
    const row = ledger.find(record => record.id === target?.record);
    if (!target || !row || target.response || closed.includes(reportingYearForRecord(row))) return;
    setQueries(current => current.map(query => query.id === id ? { ...query, response } : query));
    setAudit(current => [...current, demoAuditEvent(row.id, 'Verifier query answered', reportingYearForRecord(row), sequence.current++)]);
    setToast(`Query answered for ${row.id}.`);
  }

  useEffect(() => {
    function navigate() {
      const requestedPage = pageFromLocation();
      const nextPage = accessiblePages.has(requestedPage) ? requestedPage : 'overview';
      setPage(nextPage);
      if (nextPage !== requestedPage) window.location.hash = '#overview';
      const query = window.location.hash.split('?')[1];
      const params = new URLSearchParams(query ?? '');
      const focus = params.get('focus');
      if (query !== undefined) setFilters(filtersFromParams(params));
      window.requestAnimationFrame(() => {
        heading.current?.focus({ preventScroll: true });
        const target = focus && document.getElementById(focus);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo(0, 0);
      });
    }
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, [role]);

  useEffect(() => {
    document.documentElement.dataset.colorMode = dark ? 'dark' : 'light';
    try { localStorage.setItem('tula-color-mode', dark ? 'dark' : 'light'); }
    catch { /* The theme still applies when browser storage is unavailable. */ }
  }, [dark]);

  useEffect(() => {
    const updateHeader = () => setHeaderScrolled(window.scrollY > 10);
    window.addEventListener('scroll', updateHeader, { passive: true });
    updateHeader();
    return () => window.removeEventListener('scroll', updateHeader);
  }, []);

  useEffect(() => {
    if (workflowScenario !== 'live' && workflowScenarioYear.current !== filters.year) {
      applyReviewerVerifierScenario(workflowScenario);
    }
  }, [filters.year, workflowScenario]);

  useEffect(() => {
    if (workflowScenario !== 'live') return;
    const current = { ledger, revisions, closed, audit, calculationRuns, factorAvailable, factorRequested, filings, qaChecks, queries };
    liveBackend.current = current;
    saveDemoBackend(current);
  }, [ledger, revisions, closed, audit, calculationRuns, factorAvailable, factorRequested, filings, qaChecks, queries, workflowScenario]);

  useEffect(() => {
    document.title = signedOut ? 'Signed out · Tula Carbon' : `${title} · Tula Carbon`;
  }, [title, signedOut]);

  if (signedOut) return <main className="signed-out-screen">
    <section className="signed-out-card" aria-labelledby="signed-out-title">
      <img src={logo} alt="Tula Carbon" />
      <h1 id="signed-out-title">Session paused</h1>
      <p>Return to the workspace to continue.</p>
      <Button onClick={returnToWorkspace}>Return to workspace</Button>
    </section>
  </main>;

  return <>
    <a className="skip-link" href="#main" onClick={event => {
      event.preventDefault();
      main.current?.focus();
    }}>Skip to content</a>
    <header className="workspace-header" data-scrolled={headerScrolled ? 'true' : undefined} data-mobile-open={mobileMenuOpen ? 'true' : undefined}>
      <div className="workspace-width header-inner">
        <a className="brand" href="#overview" aria-label="Tula Carbon home">
          <img src={dark ? darkLogo : logo} alt="" />
        </a>
        <button type="button" className="mobile-menu-toggle" aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={mobileMenuOpen} aria-controls="mobile-navigation-panel" onClick={() => setMobileMenuOpen(open => !open)}>
          {mobileMenuOpen ? <X size={21} aria-hidden="true" /> : <Menu size={21} aria-hidden="true" />}
        </button>
        <nav className="icon-nav" aria-label="Workspace navigation">
          <a className="icon-nav-item" href="#overview" aria-label={role === 'Reviewer' ? 'Review home' : role === 'Verifier' ? 'Verification home' : 'Overview'} title={role === 'Reviewer' ? 'Review home' : role === 'Verifier' ? 'Verification home' : 'Overview'} aria-current={page === 'overview' ? 'page' : undefined}><Gauge size={19}/></a>
          {visibleSections.map(group => {
            const Icon = group.label === 'Map' ? Building2 : group.label === 'Measure' ? Upload : group.label === 'Mitigate' ? Workflow : group.label === 'Maintain' ? ShieldCheck : group.label === 'Report' ? FileCheck2 : group.label === 'Settings' ? Users : ClipboardList;
            return <a key={group.label} className="icon-nav-item" href={`#${group.pages[0][0]}`} aria-label={group.label} title={group.label} aria-current={section?.label === group.label ? 'page' : undefined}><Icon size={19}/></a>;
          })}
        </nav>
        <div className="header-actions">
          <div className="profile-menu" ref={profileMenu}>
            <button ref={profileTrigger} type="button" className="action action--secondary profile-menu-trigger" aria-haspopup="menu"
              aria-expanded={profileMenuOpen} aria-controls="profile-role-menu" onClick={() => setProfileMenuOpen(open => !open)}>
              <span className="profile-menu-avatar" aria-hidden="true">{role.split(/\s|\(/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase()}</span>
              <span className="profile-menu-current">{roleLabel(role)}</span><ChevronDown size={17} aria-hidden="true" />
            </button>
            {profileMenuOpen && <div id="profile-role-menu" ref={profileMenuItems} className="profile-role-menu" role="menu"
              aria-label="Profile and role actions" onKeyDown={handleProfileMenuKeyDown}>
              <div className="profile-role-menu-heading">Switch role</div>
              {demoProfiles.map(profile => <button key={profile} type="button" role="menuitemradio" aria-checked={role === profile}
                className="profile-role-option" onClick={() => changeRole(profile)}>
                <span>{roleLabel(profile)}</span>{role === profile && <Check size={17} aria-hidden="true" />}
              </button>)}
              <div className="profile-role-menu-divider" role="separator" />
              <button type="button" role="menuitem" className="profile-role-option profile-signout"
                onClick={() => { setProfileMenuOpen(false); signOut(); }}>
                <LogOut size={17} aria-hidden="true" /><span>Sign out</span>
              </button>
            </div>}
          </div>
          <Button variant="secondary" className="palette-trigger" onClick={() => setPaletteOpen(true)} aria-label="Search workspace" aria-keyshortcuts="Control+K Meta+K"><Search size={18} aria-hidden="true" /></Button>
          <a className="header-notifications" href="#notifications" aria-label={`Notifications, ${notificationsUnread} unread`} aria-current={page === 'notifications' ? 'page' : undefined}>
            <Bell size={20} aria-hidden="true" />{notificationsUnread > 0 && <span className="header-notification-count">{notificationsUnread}</span>}
          </a>
          <Button variant="secondary" className="theme-toggle" aria-label="Dark mode" aria-pressed={dark}
            onClick={() => setDark(value => !value)}>
            {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </Button>
        </div>
      </div>
      {mobileMenuOpen && <div id="mobile-navigation-panel" className="mobile-menu-panel" onKeyDown={event => {
        if (event.key === 'Escape') { setMobileMenuOpen(false); document.querySelector<HTMLButtonElement>('.mobile-menu-toggle')?.focus(); }
      }}>
        <div className="mobile-menu-intro"><span>Workspace menu</span><strong>{organisationSetup.name}</strong></div>
        <nav className="mobile-menu-routes" aria-label="All workspace pages">
          <a className="mobile-menu-route" href="#overview" aria-current={page === 'overview' ? 'page' : undefined} onClick={() => setMobileMenuOpen(false)}><Gauge size={17} aria-hidden="true" /><span>{role === 'Reviewer' ? 'Review home' : role === 'Verifier' ? 'Verification home' : 'Overview'}</span></a>
          {visibleSections.map(group => <section className="mobile-menu-group" key={group.label} aria-label={group.label}>
            <h2>{group.label}</h2>
            {group.pages.map(([id, label]) => {
              const Icon = id === 'sites' || id === 'organisation' ? Building2 : id === 'sources' || id === 'factors' ? Leaf : id === 'documents' || id === 'records' ? ClipboardList : id === 'quality' || id === 'reconciliation' ? Activity : id === 'calculations' || id === 'add-record' ? Upload : id === 'trends' ? Workflow : id === 'review' || id === 'queries' || id === 'evidence' ? ShieldCheck : id === 'filings' || id === 'close' ? FileCheck2 : id === 'periods' ? CalendarDays : Users;
              return <a className="mobile-menu-route" key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined} onClick={() => setMobileMenuOpen(false)}><Icon size={17} aria-hidden="true"/><span>{label}</span></a>;
            })}
          </section>)}
          <a className="mobile-menu-route" href="#notifications" aria-current={page === 'notifications' ? 'page' : undefined} onClick={() => setMobileMenuOpen(false)}><Bell size={17} aria-hidden="true"/><span>Notifications</span>{notificationsUnread > 0 && <b>{notificationsUnread}</b>}</a>
        </nav>
        <div className="mobile-menu-tools">
          <h2>Account &amp; tools</h2>
          <label className="mobile-menu-role"><span>Workspace role</span><select value={role} onChange={event => changeRole(event.target.value as DemoRole)}>{demoProfiles.map(profile => <option key={profile} value={profile}>{roleLabel(profile)}</option>)}</select></label>
          <Button variant="secondary" onClick={() => { setMobileMenuOpen(false); setPaletteOpen(true); }}><Search size={17} aria-hidden="true"/>Search</Button>
          <Button variant="secondary" aria-pressed={dark} onClick={() => setDark(value => !value)}>{dark ? <Sun size={17} aria-hidden="true"/> : <Moon size={17} aria-hidden="true"/>}{dark ? 'Light appearance' : 'Dark appearance'}</Button>
          <Button variant="secondary" className="mobile-menu-signout" onClick={() => { setMobileMenuOpen(false); signOut(); }}><LogOut size={17} aria-hidden="true"/>Sign out</Button>
        </div>
      </div>}
      {section && <nav className="context-tabs" aria-label={`${section.label} navigation`} key={section.label}>
        {visibleSections.find(group => group.label === section.label)?.pages.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={page === id ? 'page' : undefined}>{label}</a>)}
      </nav>}
    </header>

    <div className="workspace-layout">
    <main id="main" ref={main} tabIndex={-1} className="workspace-width workspace-main" data-page={page}
      data-dashboard={isDashboard ? '' : undefined} data-role={role}>
      {!isDashboard && page !== 'documents' && page !== 'notifications' && page !== 'records' && <nav className="content-breadcrumbs" aria-label="Breadcrumb">
        <a href="#overview">{role === 'Reviewer' ? 'Review' : role === 'Verifier' ? 'Verification' : 'Workspace'}</a>
        {section && <><ChevronRight size={14} aria-hidden="true"/><span>{section.label}</span></>}
      </nav>}
      {page === 'records' && <h1 className="visually-hidden" tabIndex={-1} ref={heading}>{title}</h1>}
      {page !== 'documents' && page !== 'notifications' && page !== 'records' && <div className={`page-heading${isDashboard ? ' page-heading--dashboard' : ' page-heading--with-filter'}`}>
        <h1 className={isDashboard ? 'visually-hidden' : undefined} tabIndex={-1} ref={heading}>{title}</h1>
        {!isDashboard && <div className="page-heading-actions">
          {page === 'add-record' && (role === 'Tenant Admin' || role.startsWith('Data Entry')) && <label className="control page-year-select"><span className="visually-hidden">Reporting year</span><select aria-label="Reporting year" value={filters.year}
            onChange={event => setFilters(current => ({ ...current, year: Number(event.target.value), from: '', to: '' }))}>
            {[...REPORTING_YEARS].reverse().map(year => <option key={year} value={year}>FY {year}</option>)}
          </select></label>}
          <div className="page-heading-tools">
            {role === 'Reviewer' && page === 'review' ? <div id="review-queue-filter-slot" /> : showReportingFilters && <Button variant="secondary" className="page-filter-toggle" aria-expanded={filtersExpanded}
              aria-controls="page-reporting-filters" onClick={() => setFiltersExpanded(open => !open)}>
              <ListFilter size={18} aria-hidden="true" /> Filters{activeFilterCount > 0 && <span className="page-filter-count">{activeFilterCount}</span>}
            </Button>}
            {page === 'add-record' && (role === 'Tenant Admin' || role.startsWith('Data Entry')) && !factorAvailable && <Button variant="secondary" className="request-factor-header" disabled={factorRequested}
              onClick={() => setFactorRequestOpen(true)}>{factorRequested ? 'Factor requested' : 'Request a factor'}</Button>}
          </div>
        </div>}
      </div>}
      {!isDashboard && showReportingFilters && page !== 'records' && !(role === 'Reviewer' && page === 'review') && <div id="page-reporting-filters" className="page-reporting-filters" hidden={!filtersExpanded}>
        <ReportingFilters filters={filters} onChange={setFilters} page={page} role={role} onApplied={() => setFiltersExpanded(false)} />
      </div>}
      {page === 'notifications' ? <NotificationsPage role={role} /> : isDashboard && (role === 'Reviewer' || role === 'Verifier' || role.startsWith('Data Entry')) ? <div className="page-content dashboard-content role-home-content">
        {role === 'Reviewer' ? <InternalReviewerHome rows={rows} filters={filters} /> : role === 'Verifier' ? <ExternalVerifierHome rows={rows} filters={filters} organisation={organisationSetup.name} /> : role.startsWith('Data Entry') ? <DataEntryHome rows={rows} filters={filters} /> : <>
          <header className="role-home-heading"><div><h2>Verification</h2><p>Shared records · FY {filters.year}</p></div></header>
          <div className="role-home-grid role-home-grid--verifier">
            <a className="reporting-card role-home-action" href="#records"><span className="role-home-count">{rows.length}</span><strong>Submitted records</strong><span>Inspect submitted activity, evidence references and calculations.</span><b>Open records <span aria-hidden="true">→</span></b></a>
            <a className="reporting-card role-home-action" href="#queries"><span className="role-home-count">{queries.filter(query => rows.some(row => row.id === query.record) && !query.response).length}</span><strong>Open findings</strong><span>Track structured findings and organisation responses.</span><b>Open findings <span aria-hidden="true">→</span></b></a>
          </div>
        </>}
      </div> : isDashboard ? <div className="page-content dashboard-content"><Overview page={page} data={data} closed={closedView} stale={stale} scenario={scenario} role={role} rows={rows} allRows={visibleLedger} filters={filters} onFilterChange={setFilters} /></div> :
        page === 'trends' ? <div className="page-content"><Trends scenario={scenario} data={data} closed={closedView} stale={stale} rows={rows} allRows={visibleLedger} filters={filters} /></div> :
        <div className={`page-content${page === 'documents' ? ' page-content--documents' : ''}`}><WorkflowPages key={`${page}-${scenario}`} scenario={scenario} stale={stale} previousCalculation={latestCalculation?.result}
          calculationRun={latestCalculation} runExists={!!latestCalculation}
          factorRequested={factorRequested} factorAvailable={factorAvailable} requestFactor={() => setFactorRequested(true)}
          restoreFactor={() => setFactorAvailable(true)} confirmedWarnings={confirmedWarnings}
          confirmWarnings={setConfirmedWarnings} runCalculation={() => {
            const periodRows = ledger.filter(row => reportingYearForRecord(row) === filters.year);
            if (role !== 'Tenant Admin' || closed.includes(filters.year) || !periodRows.length ||
              periodRows.some(row => row.status !== 'Approved' || !row.evidence)) return;
            const reportable = reportingRows(periodRows, filters.basis);
            const run: DemoCalculationRun = {
              id: `CALC-${filters.year}-${Date.now()}`, year: filters.year, revision: currentRevision,
              createdAt: new Date().toISOString(), createdBy: 'Sandeep · Reviewer', recordCount: reportable.length,
              result: sumTonnes(reportable, filters.basis), factorLibrary: 'Tula factor library',
              factorVersion: factorAvailable ? 'v2 · verified' : 'v1 · pinned', gwpSet: 'AR6 GWP100',
            };
            setCalculationRuns(current => [...current, run]);
            setAudit(current => [...current, demoAuditEvent(run.id, 'Calculation run completed', filters.year, sequence.current++)]);
            setToast('Calculation run saved.');
          }} page={page} rows={rows} allRows={visibleLedger} filters={filters} onFilterChange={setFilters} role={role} setRole={changeRole} append={append}
          changeStatus={changeStatus} reviseReturnedRecord={reviseReturnedRecord} evidence={attachEvidence}
          closed={closed} closePeriod={closePeriod} reopenPeriod={reopenPeriod} audit={audit} queries={queries} addQuery={addQuery} answerQuery={answerQuery}
          filings={filings} submitFiling={() => {
            if (role !== 'Tenant Admin' || !latestCalculation || stale || !closed.includes(filters.year)) return;
            setFilings(current => [...current, {
              id: `SUB-${filters.year}-${Date.now()}`, year: filters.year, createdAt: new Date().toISOString(), state: 'Submitted',
              inventoryTotal: latestCalculation.result, runId: latestCalculation.id,
            }]);
            setAudit(current => [...current, demoAuditEvent(`FY ${filters.year}`, 'Filing submitted', filters.year, sequence.current++)]);
            setToast('Filing receipt saved.');
          }} qaChecks={qaChecks} toggleQaCheck={id => setQaChecks(current => current.map(check => check.id === id ? { ...check, completed: !check.completed } : check))}
          organisationSetup={organisationSetup} saveOrganisationSetup={saveOrganisationSetup}
          newOrganisationSetup={newOrganisationSetup} saveNewOrganisationSetup={saveNewOrganisationSetup} startNewOrganisationSetup={startNewOrganisationSetup} /></div>}
    </main>
    </div>
    {role !== 'Reviewer' && role !== 'Verifier' && <CapsuleChat data={data} page={page} filters={filters} rows={rows} allRows={visibleLedger} />}
    <dialog ref={factorRequestDialog} className="workspace-dialog factor-request-dialog" aria-labelledby="factor-request-title" onClose={() => setFactorRequestOpen(false)} onClick={event => { if (event.target === event.currentTarget) setFactorRequestOpen(false); }}>
      <header className="factor-request-heading"><div><span className="eyebrow">Emission factor</span><h2 id="factor-request-title">{factorRequested ? 'Request saved' : 'Request a factor'}</h2></div><button type="button" className="factor-request-close" aria-label="Close request dialog" onClick={() => setFactorRequestOpen(false)}>×</button></header>
      {factorRequested ? <div className="factor-request-success" role="status"><span className="factor-request-check" aria-hidden="true">✓</span><div><strong>Request recorded</strong><p>A factor has not been added or verified yet.</p></div></div> : <>
        <p className="factor-request-summary">Review the missing factor details before recording a request.</p>
        <dl className="factor-request-details"><div><dt>Source</dt><dd>{missingFactorExample.source} · Stationary fuel</dd></div><div><dt>Factor library</dt><dd>{missingFactorExample.library}, pinned {missingFactorExample.pinned}</dd></div><div><dt>Reporting year</dt><dd>FY {filters.year}</dd></div><div><dt>Period without a factor</dt><dd>{missingFactorExample.period}</dd></div></dl>
        <p className="factor-request-notice">Recording this request does not contact a factor provider or change calculation results.</p>
        <form className="factor-request-actions" onSubmit={event => { event.preventDefault(); setFactorRequested(true); }}><Button type="submit">Record request</Button><Button variant="secondary" onClick={() => setFactorRequestOpen(false)}>Cancel</Button></form>
      </>}
      {factorRequested && <div className="factor-request-actions"><Button onClick={() => setFactorRequestOpen(false)}>Done</Button></div>}
    </dialog>
    <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} pages={accessiblePages} onNavigate={next => { window.location.hash = `#${next}`; }} />
    {toast && <div className="toast-banner" role="status">{toast}</div>}
  </>;
}
