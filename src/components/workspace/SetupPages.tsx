import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus, Trash2 } from 'lucide-react';
import { ledgerNumber, ledgerScopes, ledgerSources, standardLedgerSites, type DemoRecord, type LedgerFilters, type LedgerScope } from '../../data/demoLedger';
import { REPORTING_YEARS } from '../../data/emissionsData';
import { ActionLink, Button, InputField, SelectField, Status } from './Controls';
import { ledgerLink } from '../../data/demoLedger';

export type SetupScope = { scope: LedgerScope; categories: string[]; activities: string[] };
export type SetupSite = { id: string; name: string; code: string; country: string; city: string; address: string; scopes: SetupScope[] };
export type SetupPeriod = { id: string; name: string; start: string; end: string; status: 'Open' | 'Closed' };
export type SetupPerson = { id: string; name: string; email: string; role: 'Tenant Admin' | 'Data Entry' | 'Reviewer' | 'Verifier'; assignments: string[]; periods: string[]; status: 'Invited' | 'Active' };
export type SetupSource = { id: string; siteId: string; name: string; scope: LedgerScope; category: string; activity: string; fuel: string; unit: string; status: 'Active' | 'Needs review' };
export type BoundaryFacility = { siteId: string; operationalControl: boolean; financialControl: boolean; scope1: boolean; scope2: boolean; gridLocation: string; ownershipShare: number };
export type BoundaryVersion = { id: string; version: number; method: OrganisationSetupState['boundaryMethod']; boundary: OrganisationSetupState['boundary']; siteIds: string[]; baseYear: number; effectiveFrom: string; status: 'Draft' | 'Waiting for approval' | 'Approved'; approvedAt?: string; approvedBy?: string };

export type OrganisationSetupState = {
  name: string; boundary: 'Whole organisation' | 'Selected facilities'; enabledSourceIds: string[];
  legalName: string; country: string; industry: string; address: string; boundaryMethod: 'Equity share' | 'Operational control' | 'Financial control';
  sites: SetupSite[]; periods: SetupPeriod[]; people: SetupPerson[]; sources: SetupSource[]; boundarySiteIds: string[];
  boundaryBaseYear: number; boundaryEffectiveFrom: string; boundaryFacilities: BoundaryFacility[]; boundaryVersions: BoundaryVersion[];
};

const categories: Record<LedgerScope, string[]> = {
  scope1: ['Stationary combustion', 'Mobile combustion', 'Fugitive emissions'],
  scope2: ['Purchased electricity', 'Purchased heat'],
  scope3: ['Category 1 · Purchased goods and services', 'Category 4 · Upstream transport', 'Category 5 · Waste', 'Category 6 · Business travel'],
};
const activities: Record<string, string[]> = {
  'Stationary combustion': ['Boiler fuel', 'Furnace fuel', 'Generator fuel', 'Other stationary fuel'],
  'Mobile combustion': ['Company vehicles', 'Off-road equipment', 'Owned fleet'],
  'Fugitive emissions': ['Refrigerant leakage', 'Fire suppression'],
  'Purchased electricity': ['Grid electricity', 'Renewable electricity'],
  'Purchased heat': ['Steam', 'District heating'],
  'Category 1 · Purchased goods and services': ['Purchased materials', 'Capital goods'],
  'Category 4 · Upstream transport': ['Inbound freight', 'Third-party logistics'],
  'Category 5 · Waste': ['Waste to landfill', 'Wastewater'],
  'Category 6 · Business travel': ['Air travel', 'Hotel stays', 'Rail travel'],
};
const scopesForSite = (siteId: string): SetupScope[] => {
  const sourceIds = siteId === 'south' ? ['fuel', 'grid', 'freight'] : siteId === 'west' ? ['fuel', 'fleet', 'grid'] : ['fuel', 'grid'];
  const grouped = new Map<LedgerScope, Set<string>>();
  sourceIds.forEach(id => {
    const source = ledgerSources.find(item => item.id === id)!;
    const category = source.scope === 'scope1' ? (source.id === 'fleet' ? 'Mobile combustion' : 'Stationary combustion') :
      source.scope === 'scope2' ? source.name === 'Purchased electricity' ? 'Purchased electricity' : 'Purchased heat' :
        categories[source.scope].find(name => name.startsWith(source.category)) ?? categories[source.scope][0];
    if (!grouped.has(source.scope)) grouped.set(source.scope, new Set());
    grouped.get(source.scope)!.add(category);
  });
  return [...grouped].map(([scope, selected]) => ({ scope, categories: [...selected], activities: sourceIds.map(id => ledgerSources.find(source => source.id === id)!).filter(source => source.scope === scope).map(source => source.name) }));
};

export const defaultOrganisationSetup: OrganisationSetupState = {
  name: 'Zenith Testing', legalName: 'Zenith Testing', country: 'India', industry: 'Chemical manufacturing', address: 'Hyderabad, India',
  boundary: 'Selected facilities', boundaryMethod: 'Operational control', enabledSourceIds: ['fuel', 'grid'], boundarySiteIds: ['south', 'west'],
  boundaryBaseYear: 2024, boundaryEffectiveFrom: '2024-04-01',
  boundaryFacilities: standardLedgerSites.map(site => ({ siteId: site.id, operationalControl: site.id !== 'test-bw', financialControl: site.id !== 'test-bw', scope1: true, scope2: true, gridLocation: 'India · National average', ownershipShare: site.id === 'south' ? 80 : site.id === 'west' ? 50 : 0 })),
  boundaryVersions: [{ id: 'boundary-v1', version: 1, method: 'Operational control', boundary: 'Selected facilities', siteIds: ['south', 'west'], baseYear: 2024, effectiveFrom: '2024-04-01', status: 'Approved', approvedAt: '2026-11-10T11:53:50+05:30', approvedBy: 'Zenith Super Admin' }],
  sites: standardLedgerSites.map(site => ({ id: site.id, name: site.name, code: site.code, country: 'India', city: site.location,
    address: `${site.location}, India`, scopes: scopesForSite(site.id) })),
  periods: [{ id: 'fy-2025-26', name: 'FY 2025-26', start: '2025-04-01', end: '2026-03-31', status: 'Open' },
    { id: 'fy-2024-25', name: 'FY 2024-25', start: '2024-04-01', end: '2025-03-31', status: 'Open' }],
  sources: [
    { id: 'src-boiler-biomass', siteId: 'south', name: 'Boiler 2 — biomass', scope: 'scope1', category: 'Fuel combustion', activity: 'Boiler fuel', fuel: 'Biomass — briquette / husk', unit: 't', status: 'Active' },
    { id: 'src-grid', siteId: 'west', name: 'Purchased electricity grid', scope: 'scope2', category: 'Purchased electricity', activity: 'Grid electricity', fuel: 'Purchased grid electricity', unit: 'kWh', status: 'Active' },
    { id: 'src-dg', siteId: 'west', name: 'DG Set', scope: 'scope1', category: 'Fuel combustion', activity: 'Off-road equipment', fuel: 'Diesel', unit: 'L', status: 'Needs review' },
  ],
  people: [
    { id: 'person-admin', name: 'Zenith Tenant Admin', email: 'tenant@zenithtesting.in', role: 'Tenant Admin', assignments: [], periods: [], status: 'Active' },
    { id: 'person-data', name: 'Zenith Data Entry', email: 'dataentry@zenithtesting.in', role: 'Data Entry', assignments: [], periods: [], status: 'Invited' },
    { id: 'person-reviewer', name: 'Zenith Reviewer', email: 'reviewer@zenithtesting.in', role: 'Reviewer', assignments: [], periods: [], status: 'Invited' },
    { id: 'person-verifier', name: 'Zenith Verifier', email: 'verifier@zenithtesting.in', role: 'Verifier', assignments: [], periods: [], status: 'Invited' },
  ],
};

export function restoreOrganisationSetup(value: unknown): OrganisationSetupState {
  if (!value || typeof value !== 'object') return defaultOrganisationSetup;
  const saved = value as Partial<OrganisationSetupState>;
  return {
    ...defaultOrganisationSetup, ...saved,
    name: typeof saved.name === 'string' ? saved.name : defaultOrganisationSetup.name,
    boundary: saved.boundary === 'Selected facilities' ? 'Selected facilities' : 'Whole organisation',
    enabledSourceIds: Array.isArray(saved.enabledSourceIds) ? saved.enabledSourceIds.filter((id): id is string => typeof id === 'string') : defaultOrganisationSetup.enabledSourceIds,
    sites: Array.isArray(saved.sites) ? saved.sites : defaultOrganisationSetup.sites,
    periods: Array.isArray(saved.periods) ? saved.periods : defaultOrganisationSetup.periods,
    people: Array.isArray(saved.people) ? saved.people : defaultOrganisationSetup.people,
    sources: Array.isArray(saved.sources) ? saved.sources : defaultOrganisationSetup.sources,
    boundarySiteIds: Array.isArray(saved.boundarySiteIds) ? saved.boundarySiteIds.filter((id): id is string => typeof id === 'string') : defaultOrganisationSetup.boundarySiteIds,
    boundaryFacilities: Array.isArray(saved.boundaryFacilities) ? saved.boundaryFacilities : defaultOrganisationSetup.boundaryFacilities,
    boundaryVersions: Array.isArray(saved.boundaryVersions) ? saved.boundaryVersions : defaultOrganisationSetup.boundaryVersions,
    boundaryBaseYear: typeof saved.boundaryBaseYear === 'number' ? saved.boundaryBaseYear : defaultOrganisationSetup.boundaryBaseYear,
    boundaryEffectiveFrom: typeof saved.boundaryEffectiveFrom === 'string' ? saved.boundaryEffectiveFrom : defaultOrganisationSetup.boundaryEffectiveFrom,
  };
}

const setupSteps = [
  ['organisation', 'Organisation details'], ['sites', 'Sites / Facilities'], ['boundary', 'Reporting boundary'],
  ['periods', 'Reporting periods'], ['sources', 'Emission sources'], ['people', 'People & roles'],
  ['responsibilities', 'Data Entry responsibilities'], ['review', 'Review & start'],
] as const;
type SetupStep = typeof setupSteps[number][0];
const stepIndex = (step: SetupStep) => setupSteps.findIndex(([id]) => id === step);

function setupReadiness(setup: OrganisationSetupState) {
  const sitesReady = setup.sites.length > 0 && setup.sites.every(site => site.scopes.length > 0 && site.scopes.every(item => item.categories.length && item.activities.length));
  const sourcesReady = setup.enabledSourceIds.some(id => !id.startsWith('site:')) && setup.sources.length > 0 && setup.sources.some(source => source.status === 'Active');
  const peopleReady = setup.people.some(person => person.role === 'Data Entry');
  const responsibilitiesReady = setup.people.filter(person => person.role === 'Data Entry').every(person => person.assignments.length > 0);
  const boundaryReady = !!setup.boundaryMethod && (setup.boundary === 'Whole organisation' || setup.boundarySiteIds.length > 0);
  return [!!setup.name && !!setup.legalName && !!setup.country, sitesReady, boundaryReady, setup.periods.length > 0, sourcesReady, peopleReady, responsibilitiesReady, false];
}

export function SetupChecklist({ setup }: { setup: OrganisationSetupState }) {
  const ready = setupReadiness(setup);
  const complete = ready.slice(0, 7).filter(Boolean).length;
  return <section className="reporting-card setup-checklist">
    <div className="section-card-heading"><div><h2>Organisation setup</h2><p>Complete the required steps before data entry begins.</p></div>
      <Status tone={complete >= 6 ? 'success' : 'warning'}>{complete} of 7 ready</Status></div>
    <ol className="setup-step-list">{setupSteps.map(([id, title], index) => <li key={id} data-complete={ready[index]}>
      <span className="setup-step-number" aria-hidden="true">{ready[index] ? <Check size={16} /> : index + 1}</span>
      <div className="setup-step-copy"><strong>{title}</strong><span>{stepDescription(id, setup)}</span></div>
      <Status tone={ready[index] ? 'success' : id === 'responsibilities' ? 'info' : 'warning'}>{ready[index] ? 'Complete' : id === 'responsibilities' ? 'Optional' : 'To do'}</Status>
      <ActionLink variant={ready[index] ? 'secondary' : 'primary'} href={`#organisation?step=${id}`}>{ready[index] ? 'Review' : 'Continue'}</ActionLink>
    </li>)}</ol>
    <div className="setup-next-step"><strong>Next</strong><span>{ready.slice(0, 5).every(Boolean) ? 'Core setup is ready. Review the roles and start the workspace.' : 'Finish the required organisation, facility, boundary, period, and source details.'}</span>
      <ActionLink href="#organisation?step=review">Open setup</ActionLink></div>
  </section>;
}

function stepDescription(id: string, setup: OrganisationSetupState) {
  if (id === 'organisation') return `${setup.name || 'Organisation name not set'} · ${setup.country || 'Country not set'}`;
  if (id === 'sites') return `${setup.sites.length} sites · scopes, categories, and activities`;
  if (id === 'boundary') return setup.boundaryMethod;
  if (id === 'periods') return `${setup.periods.length} reporting periods`;
  if (id === 'sources') return `${setup.sources.length} sources · ${setup.sources.filter(source => source.status === 'Needs review').length} to review`;
  if (id === 'people') return `${setup.people.length} people · ${setup.people.filter(person => person.status === 'Active').length} active`;
  if (id === 'responsibilities') return 'Assign data entry by site, scope, and category';
  return 'Check all setup details before starting';
}

export function OrganisationSetup({ setup, onSave, canEdit }: { setup: OrganisationSetupState; onSave: (setup: OrganisationSetupState) => void; canEdit: boolean }) {
  const [draft, setDraft] = useState(setup);
  const [step, setStep] = useState<SetupStep>(() => {
    const requested = new URLSearchParams(window.location.hash.split('?')[1]).get('step');
    return setupSteps.some(([id]) => id === requested) ? requested as SetupStep : 'organisation';
  });
  const [notice, setNotice] = useState('');
  const [siteDraft, setSiteDraft] = useState({ name: '', code: '', country: 'India', city: '', address: '', scopes: ['scope1'] as LedgerScope[], categories: ['Stationary combustion'] as string[], activities: ['Boiler fuel'] as string[] });
  const [periodDraft, setPeriodDraft] = useState({ name: `FY ${REPORTING_YEARS.at(-1)}`, start: `${REPORTING_YEARS.at(-1)}-04-01`, end: `${REPORTING_YEARS.at(-1)! + 1}-03-31` });
  const [personDraft, setPersonDraft] = useState<{ name: string; email: string; role: SetupPerson['role'] }>({ name: '', email: '', role: 'Data Entry' });
  const [sourceDraft, setSourceDraft] = useState({ siteId: setup.sites[0]?.id ?? '', name: '', scope: 'scope1' as LedgerScope, category: 'Fuel combustion', activity: 'Boiler fuel', fuel: '', unit: 'kg' });
  const [selectedPerson, setSelectedPerson] = useState(setup.people.find(person => person.role === 'Data Entry')?.id ?? '');
  const [selectedSite, setSelectedSite] = useState(setup.sites[0]?.id ?? '');
  const [selectedScope, setSelectedScope] = useState<LedgerScope>('scope1');
  const [boundaryPhase, setBoundaryPhase] = useState<'approach' | 'facilities' | 'review'>('approach');
  const [showBoundaryHistory, setShowBoundaryHistory] = useState(false);
  const ready = setupReadiness(draft);
  const currentIndex = stepIndex(step);
  const enabledSource = (id: string) => draft.enabledSourceIds.includes(id);
  function persist(nextStep?: SetupStep) {
    onSave(draft);
    setNotice('Setup saved in this browser.');
    if (nextStep) { setStep(nextStep); window.history.replaceState(null, '', `#organisation?step=${nextStep}`); document.getElementById('organisation-setup-title')?.focus(); }
  }
  function go(delta: number) {
    const next = setupSteps[Math.min(setupSteps.length - 1, Math.max(0, currentIndex + delta))][0];
    persist(next);
  }
  function addSite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.sites.some(site => site.code.toLowerCase() === siteDraft.code.trim().toLowerCase())) { setNotice('Each site code must be unique in the organisation.'); return; }
    const id = `site-${Date.now()}`;
    const scopes = siteDraft.scopes.map(scope => {
      const scopedCategories = siteDraft.categories.filter(category => categories[scope].includes(category));
      return { scope, categories: scopedCategories, activities: siteDraft.activities.filter(activity => scopedCategories.some(category => activities[category]?.includes(activity))) };
    });
    setDraft(current => ({ ...current, sites: [...current.sites, { ...siteDraft, id, scopes }] }));
    setSelectedSite(id);
    setSiteDraft({ name: '', code: '', country: 'India', city: '', address: '', scopes: ['scope1'], categories: ['Stationary combustion'], activities: ['Boiler fuel'] });
    setNotice('Facility added to the setup draft. Save this step to keep it.');
  }
  function addPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDraft(current => ({ ...current, periods: [...current.periods, { ...periodDraft, id: `period-${Date.now()}`, status: 'Open' }] }));
    setNotice('Reporting period added to the setup draft.');
  }
  function addPerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = personDraft.email.trim().toLowerCase();
    if (draft.people.some(person => person.email.toLowerCase() === email)) { setNotice('A person with this email is already in the organisation.'); return; }
    const person: SetupPerson = { ...personDraft, id: `person-${Date.now()}`, assignments: [], periods: [], status: 'Invited' };
    setDraft(current => ({ ...current, people: [...current.people, person] }));
    if (person.role === 'Data Entry') setSelectedPerson(person.id);
    setPersonDraft({ name: '', email: '', role: 'Data Entry' });
    setNotice('Invitation draft added. This demo does not send email; sign-in is completed by the invited person.');
  }
  function addSource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sourceDraft.siteId || !sourceDraft.name.trim()) return;
    setDraft(current => ({ ...current, sources: [...current.sources, { ...sourceDraft, id: `source-${Date.now()}`, name: sourceDraft.name.trim(), status: 'Active' }] }));
    setSourceDraft(current => ({ ...current, name: '', fuel: '' }));
    setNotice('Emission source added to the setup draft.');
  }
  function toggleScope(scope: LedgerScope) {
    setSiteDraft(current => {
      const scopes = current.scopes.includes(scope) ? current.scopes.filter(item => item !== scope) : [...current.scopes, scope];
      const allowedCategories = scopes.flatMap(item => categories[item]);
      const selectedCategories = current.categories.filter(category => allowedCategories.includes(category));
      const selectedActivities = current.activities.filter(activity => selectedCategories.some(category => activities[category]?.includes(activity)));
      return { ...current, scopes, categories: selectedCategories, activities: selectedActivities };
    });
  }
  function toggleCategory(category: string) {
    setSiteDraft(current => {
      const selected = current.categories.includes(category) ? current.categories.filter(item => item !== category) : [...current.categories, category];
      return { ...current, categories: selected, activities: current.activities.filter(activity => selected.some(item => activities[item]?.includes(activity))) };
    });
  }
  function removePerson(id: string) {
    setDraft(current => ({ ...current, people: current.people.filter(person => person.id !== id) }));
    if (selectedPerson === id) setSelectedPerson('');
  }
  function toggleAssignment(personId: string, assignmentId: string) {
    setDraft(current => ({ ...current, people: current.people.map(person => person.id !== personId ? person : {
      ...person, assignments: person.assignments.includes(assignmentId) ? person.assignments.filter(item => item !== assignmentId) : [...person.assignments, assignmentId],
    }) }));
  }
  const selectedDataEntry = draft.people.find(person => person.id === selectedPerson && person.role === 'Data Entry');
  const selectedFacility = draft.sites.find(site => site.id === selectedSite);
  const availableCategories = categories[selectedScope];
  const scopeCategories = selectedFacility?.scopes.find(item => item.scope === selectedScope)?.categories ?? [];
  const assignmentOptions = draft.sites.flatMap(site => site.scopes.flatMap(item => item.categories.map(category => ({ id: `${site.id}:${item.scope}:${category}`, label: `${site.name} · ${item.scope.toUpperCase()} · ${category}` }))));
  const approvedBoundary = [...draft.boundaryVersions].filter(version => version.status === 'Approved').sort((a, b) => b.version - a.version)[0];
  const selectedBoundarySites = draft.sites.filter(site => draft.boundary === 'Whole organisation' || draft.boundarySiteIds.includes(site.id));
  const uncoveredSites = approvedBoundary ? draft.sites.filter(site => !approvedBoundary.siteIds.includes(site.id)) : [];
  const getBoundaryFacility = (siteId: string): BoundaryFacility => draft.boundaryFacilities.find(item => item.siteId === siteId) ?? ({ siteId, operationalControl: false, financialControl: false, scope1: false, scope2: false, gridLocation: '', ownershipShare: 0 });
  const validBoundaryDates = draft.periods.filter(period => period.status === 'Open' && !draft.people.some(person => person.role === 'Verifier' && person.periods.includes(period.id))).map(period => period.start);
  const boundaryDateValid = validBoundaryDates.includes(draft.boundaryEffectiveFrom);
  const shareCounted = (facility: BoundaryFacility) => draft.boundaryMethod === 'Equity share' ? facility.ownershipShare : draft.boundaryMethod === 'Operational control' ? (facility.operationalControl ? 100 : 0) : (facility.financialControl ? 100 : 0);
  function updateBoundaryFacility(siteId: string, patch: Partial<BoundaryFacility>) {
    setDraft(current => {
      const existing = current.boundaryFacilities.find(item => item.siteId === siteId);
      const initial: BoundaryFacility = existing ?? { siteId, operationalControl: false, financialControl: false, scope1: false, scope2: false, gridLocation: '', ownershipShare: 0 };
      return { ...current, boundaryFacilities: existing
        ? current.boundaryFacilities.map(item => item.siteId === siteId ? { ...item, ...patch } : item)
        : [...current.boundaryFacilities, { ...initial, ...patch }] };
    });
  }
  function createBoundaryVersion() {
    if (!canEdit || !boundaryDateValid) return;
    const version = Math.max(0, ...draft.boundaryVersions.map(item => item.version)) + 1;
    const next: BoundaryVersion = { id: `boundary-v${version}`, version, method: draft.boundaryMethod, boundary: draft.boundary, siteIds: selectedBoundarySites.map(site => site.id), baseYear: draft.boundaryBaseYear, effectiveFrom: draft.boundaryEffectiveFrom, status: 'Draft' };
    setDraft(current => ({ ...current, boundaryVersions: [...current.boundaryVersions, next] }));
    setBoundaryPhase('review');
    setNotice(`Version ${version} created as a draft. Review it before submitting for approval.`);
  }

  return <div className="reporting-card organisation-setup setup-experience">
    <header className="setup-experience-header"><div><p className="eyebrow">TENANT ADMIN · ORGANISATION</p><h2 id="organisation-setup-title" tabIndex={-1}>Organisation setup</h2><p>Set the reporting structure once. Data, reviews, and reports will follow this setup.</p><p className="setup-demo-note">Demo setup is saved in this browser. It does not provision a live organisation or send invitations.</p></div>
      <Status tone={ready.slice(0, 5).every(Boolean) ? 'success' : 'warning'}>{ready.slice(0, 5).filter(Boolean).length} of 5 required steps ready</Status></header>
    {!canEdit && <Status tone="info">Read only · Tenant Admin manages organisation setup.</Status>}
    <div className="setup-experience-grid">
      <nav className="setup-step-rail" aria-label="Organisation setup steps"><p className="setup-rail-progress">SETUP PROGRESS · {ready.slice(0, 7).filter(Boolean).length} OF 7</p><div className="setup-progress-track"><span style={{ width: `${ready.slice(0, 7).filter(Boolean).length / 7 * 100}%` }} /></div>
        {setupSteps.map(([id, title], index) => <button key={id} type="button" className="setup-rail-step" data-current={step === id} data-complete={ready[index]} onClick={() => { onSave(draft); setStep(id); window.history.replaceState(null, '', `#organisation?step=${id}`); }} aria-current={step === id ? 'step' : undefined}>
          <span className="setup-rail-icon">{ready[index] ? <Check size={17} aria-hidden="true" /> : index + 1}</span><span><strong>{title}</strong><small>{ready[index] ? 'Complete' : id === 'responsibilities' ? 'Optional' : 'To do'}</small></span>
        </button>)}
        <p className="setup-rail-footnote">Required: organisation, facilities, boundary, periods, and sources. Responsibilities can be completed later.</p>
      </nav>
      <div className="setup-step-content">
        <section className="setup-step-intro"><Status tone={ready[currentIndex] ? 'success' : step === 'responsibilities' ? 'info' : 'warning'}>{ready[currentIndex] ? 'Done' : step === 'responsibilities' ? 'Optional' : 'To do'}</Status>
          <p><strong>Step {currentIndex + 1}: {setupSteps[currentIndex][1]}.</strong> {stepHelp(step)}</p></section>
        {step === 'organisation' && <section className="setup-panel"><h3>Organisation details</h3><p className="setup-section-note">Legal and contact details for the organisation that owns this inventory.</p><div className="setup-field-grid setup-field-grid--three">
          <InputField label="Display name *" required value={draft.name} maxLength={100} readOnly={!canEdit} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} />
          <InputField label="Legal name *" required value={draft.legalName} maxLength={160} readOnly={!canEdit} onChange={event => setDraft(current => ({ ...current, legalName: event.target.value }))} />
          <InputField label="Country *" required value={draft.country} maxLength={80} readOnly={!canEdit} onChange={event => setDraft(current => ({ ...current, country: event.target.value }))} />
          <InputField label="Industry" value={draft.industry} maxLength={100} readOnly={!canEdit} onChange={event => setDraft(current => ({ ...current, industry: event.target.value }))} />
          <InputField label="Registered address" value={draft.address} maxLength={240} readOnly={!canEdit} onChange={event => setDraft(current => ({ ...current, address: event.target.value }))} />
        </div></section>}
        {step === 'sites' && <><section className="setup-panel"><div className="section-card-heading"><div><h3>Sites / Facilities</h3><p>{draft.sites.length} facilities · activity is entered against a facility.</p></div><Status tone="info">Choose scope, categories, and activities</Status></div>
          <div className="setup-facility-list">{draft.sites.map(site => <article key={site.id} className="setup-facility-card"><div><strong>{site.name}</strong><span>{site.code} · {site.city}, {site.country}</span></div><div className="setup-facility-tags">{site.scopes.flatMap(item => item.categories.map(category => <span key={`${site.id}-${item.scope}-${category}`}>{item.scope.toUpperCase()} · {category}</span>))}<span>Activities · {site.scopes.flatMap(item => item.activities).join(', ')}</span></div><Button variant="tertiary" disabled={!canEdit} aria-label={`Remove ${site.name}`} onClick={() => setDraft(current => ({ ...current, sites: current.sites.filter(item => item.id !== site.id) }))}><Trash2 size={16} aria-hidden="true" /> Remove</Button></article>)}</div>
        </section><form className="setup-panel" onSubmit={addSite}><h3>Add a site / facility</h3><div className="setup-field-grid setup-field-grid--two">
          <InputField label="Site / facility name *" required value={siteDraft.name} onChange={event => setSiteDraft(current => ({ ...current, name: event.target.value }))} />
          <InputField label="Short code *" required maxLength={12} value={siteDraft.code} onChange={event => setSiteDraft(current => ({ ...current, code: event.target.value.toUpperCase() }))} />
          <InputField label="Country" required value={siteDraft.country} onChange={event => setSiteDraft(current => ({ ...current, country: event.target.value }))} />
          <InputField label="City" required value={siteDraft.city} onChange={event => setSiteDraft(current => ({ ...current, city: event.target.value }))} />
          <InputField label="Address" value={siteDraft.address} onChange={event => setSiteDraft(current => ({ ...current, address: event.target.value }))} />
        </div><fieldset className="setup-choice-group"><legend>Scopes used at this facility</legend><div className="setup-check-grid">{ledgerScopes.map(scope => <label key={scope}><input type="checkbox" checked={siteDraft.scopes.includes(scope)} onChange={() => toggleScope(scope)} /> {scope.toUpperCase()}</label>)}</div></fieldset>
          <fieldset className="setup-choice-group"><legend>Categories and activities</legend>{siteDraft.scopes.map(scope => <div className="setup-scope-pick" key={scope}><strong>{scope.toUpperCase()}</strong><div className="setup-check-grid">{categories[scope].map(category => <label key={category}><input type="checkbox" checked={siteDraft.categories.includes(category)} onChange={() => toggleCategory(category)} /> {category}</label>)}</div></div>)}
            <div className="setup-scope-pick"><strong>Activities for selected categories</strong><div className="setup-check-grid">{[...new Set(siteDraft.categories.flatMap(category => activities[category] ?? []))].map(activity => <label key={activity}><input type="checkbox" checked={siteDraft.activities.includes(activity)} onChange={() => setSiteDraft(current => ({ ...current, activities: current.activities.includes(activity) ? current.activities.filter(item => item !== activity) : [...current.activities, activity] }))} /> {activity}</label>)}</div></div></fieldset>
          <Button type="submit" disabled={!canEdit || !siteDraft.name.trim() || !siteDraft.code.trim() || !siteDraft.city.trim() || !siteDraft.scopes.length || !siteDraft.categories.length || !siteDraft.activities.length}><Plus size={16} /> Add facility to review</Button></form>
        <section className="setup-panel"><h3>Review facilities</h3><p className="setup-section-note">Facilities are created in the setup draft and become available when you save and start.</p><div className="table-scroll" role="region" aria-label="Facilities selected for setup" tabIndex={0}><table><thead><tr><th>Facility</th><th>Code</th><th>Location</th><th>Scopes, categories, and activities</th></tr></thead><tbody>{draft.sites.map(site => <tr key={site.id}><th>{site.name}</th><td>{site.code}</td><td>{site.city}, {site.country}</td><td>{site.scopes.map(item => `${item.scope.toUpperCase()}: ${item.categories.join(', ')} · Activities: ${item.activities.join(', ')}`).join(' · ')}</td></tr>)}</tbody></table></div></section></>}
        {step === 'boundary' && <>
          {approvedBoundary && <section className="setup-boundary-version"><div><strong>Version {approvedBoundary.version}</strong> <Status tone="success">Approved · locked</Status><p>Approved {approvedBoundary.approvedAt ? new Date(approvedBoundary.approvedAt).toLocaleString() : ''}{approvedBoundary.approvedBy ? ` by ${approvedBoundary.approvedBy}` : ''}. Effective from {approvedBoundary.effectiveFrom}. Create a new version to change the approved boundary.</p></div><Button variant="secondary" onClick={() => setShowBoundaryHistory(value => !value)}>Version history ({draft.boundaryVersions.length})</Button><div className="setup-boundary-new-version"><InputField label="New version effective from" type="date" value={draft.boundaryEffectiveFrom} disabled={!canEdit} onChange={event => setDraft(current => ({ ...current, boundaryEffectiveFrom: event.target.value }))} /><small>Choose the first day of an open reporting period with no verifier access.</small><Button disabled={!canEdit || !boundaryDateValid || draft.boundaryVersions.some(item => item.status === 'Draft' || item.status === 'Waiting for approval')} onClick={createBoundaryVersion}>Create new version</Button></div>{showBoundaryHistory && <ol className="setup-boundary-history">{[...draft.boundaryVersions].sort((a,b) => b.version-a.version).map(version => <li key={version.id}><strong>Version {version.version}</strong><Status tone={version.status === 'Approved' ? 'success' : 'warning'}>{version.status}</Status><span>{version.method} · effective {version.effectiveFrom} · {version.siteIds.length} facilities</span></li>)}</ol>}</section>}
          {uncoveredSites.length > 0 && <div className="setup-boundary-alert" role="status">{uncoveredSites.length} active {uncoveredSites.length === 1 ? 'facility was' : 'facilities were'} added after Version {approvedBoundary?.version ?? 0} and {uncoveredSites.length === 1 ? 'is' : 'are'} not included: {uncoveredSites.map(site => site.name).join(', ')}. Create and approve a new version to include {uncoveredSites.length === 1 ? 'it' : 'them'}.</div>}
          <section className="setup-panel"><div className="section-card-heading"><div><h3>Organisational boundary</h3><p>Choose how facilities and scopes are consolidated. Approved versions are kept as a record.</p></div><Status tone={approvedBoundary ? 'success' : 'warning'}>{approvedBoundary ? `Version ${approvedBoundary.version} approved` : 'Not approved'}</Status></div>
            <div className="setup-boundary-meta"><InputField label="Base year" type="number" min="1900" max="2100" value={draft.boundaryBaseYear} disabled={!canEdit} onChange={event => setDraft(current => ({ ...current, boundaryBaseYear: Number(event.target.value) }))} /><InputField label="Boundary effective from" type="date" value={approvedBoundary?.effectiveFrom ?? draft.boundaryEffectiveFrom} readOnly /></div>
            <div className="setup-boundary-phases" role="tablist" aria-label="Boundary setup"><button type="button" role="tab" aria-selected={boundaryPhase === 'approach'} onClick={() => setBoundaryPhase('approach')}><b>1</b><span><strong>Boundary approach</strong><small>How emissions are consolidated</small></span></button><button type="button" role="tab" aria-selected={boundaryPhase === 'facilities'} onClick={() => setBoundaryPhase('facilities')}><b>2</b><span><strong>Sites / facilities & scopes</strong><small>Set coverage for each facility</small></span></button><button type="button" role="tab" aria-selected={boundaryPhase === 'review'} onClick={() => setBoundaryPhase('review')}><b>3</b><span><strong>Review & approve</strong><small>Check, submit, and lock</small></span></button></div>
            {boundaryPhase === 'approach' && <><h4>Choose the boundary approach</h4><p className="setup-section-note">Pick one. It determines how much of each facility’s emissions count for Scope 1 and Scope 2.</p><div className="setup-boundary-approaches">{(['Equity share', 'Operational control', 'Financial control'] as const).map(method => <label key={method} className="setup-boundary-approach" data-selected={draft.boundaryMethod === method}><input type="radio" name="boundary-method" checked={draft.boundaryMethod === method} disabled={!canEdit} onChange={() => setDraft(current => ({ ...current, boundaryMethod: method }))} /><strong>{method}</strong><span>{method === 'Equity share' ? 'Count emissions in proportion to ownership.' : method === 'Operational control' ? 'Count 100% where the organisation sets operating policies, 0% otherwise.' : 'Count 100% where the organisation directs financial and operating policies, 0% otherwise.'}</span><div className="setup-boundary-example">{(method === 'Equity share' ? [['80%', 'Subsidiary · 80% owned'], ['50%', 'Joint venture · 50% stake'], ['25%', 'Minority stake · 25% owned']] : method === 'Operational control' ? [['100%', 'Subsidiary · operated'], ['100%', 'Joint venture · operated'], ['0%', 'Minority stake · not operated']] : [['100%', 'Subsidiary · controlled'], ['0%', 'Joint venture · partner runs it'], ['0%', 'Minority stake · not controlled']]).map(([share, caption]) => <span key={caption}><i>{share}</i><small>{caption}</small></span>)}</div><small>{method === 'Equity share' ? 'Often used for investor and financial reporting.' : method === 'Operational control' ? 'Often used for reduction planning and operational reporting.' : 'Follows financial consolidation policies.'}</small></label>)}</div>
              <fieldset className="setup-choice-group"><legend>Facilities included in this boundary version</legend><SelectField label="Boundary coverage" value={draft.boundary} disabled={!canEdit} onChange={event => setDraft(current => ({ ...current, boundary: event.target.value as OrganisationSetupState['boundary'] }))}><option>Whole organisation</option><option>Selected facilities</option></SelectField><div className="setup-check-grid">{draft.sites.map(site => <label key={site.id}><input type="checkbox" checked={draft.boundary === 'Whole organisation' || draft.boundarySiteIds.includes(site.id)} disabled={!canEdit || draft.boundary === 'Whole organisation'} onChange={() => setDraft(current => ({ ...current, boundarySiteIds: toggleSetupItem(current.boundarySiteIds, site.id) }))} /> {site.name}</label>)}</div></fieldset><Button onClick={() => setBoundaryPhase('facilities')}>Next, add facilities <ArrowRight size={16} /></Button></>}
            {boundaryPhase === 'facilities' && <><div className="section-card-heading"><div><h4>Sites / facilities & scopes</h4><p>Choose the controls and emissions scopes that apply at each included facility.</p></div><Status tone="info">{selectedBoundarySites.length} facilities selected</Status></div><div className="table-scroll setup-boundary-table" role="region" aria-label="Boundary coverage by facility" tabIndex={0}><table><thead><tr><th>Site / facility</th><th>Country</th><th>Operational control</th><th>Financial control</th><th>Scope 1</th><th>Scope 2</th>{draft.boundaryMethod === 'Equity share' && <th>Ownership %</th>}<th>Grid location</th><th>Share counted</th><th>Status</th></tr></thead><tbody>{draft.sites.map(site => { const facility = getBoundaryFacility(site.id); const included = draft.boundary === 'Whole organisation' || draft.boundarySiteIds.includes(site.id); const incomplete = (draft.boundaryMethod === 'Operational control' && !draft.boundaryFacilities.some(item => item.siteId === site.id)) || (facility.scope2 && !facility.gridLocation); return <tr key={site.id} data-excluded={!included}><th>{site.name}<small>{site.code}</small></th><td>{site.country}</td><td><select aria-label={`Operational control at ${site.name}`} value={facility.operationalControl ? 'yes' : 'no'} disabled={!canEdit} onChange={event => updateBoundaryFacility(site.id, { operationalControl: event.target.value === 'yes' })}><option value="yes">Yes</option><option value="no">No</option></select></td><td><select aria-label={`Financial control at ${site.name}`} value={facility.financialControl ? 'yes' : 'no'} disabled={!canEdit} onChange={event => updateBoundaryFacility(site.id, { financialControl: event.target.value === 'yes' })}><option value="yes">Yes</option><option value="no">No</option></select></td><td><input aria-label={`Scope 1 applies at ${site.name}`} type="checkbox" checked={facility.scope1} disabled={!canEdit} onChange={event => updateBoundaryFacility(site.id, { scope1: event.target.checked })} /></td><td><input aria-label={`Scope 2 applies at ${site.name}`} type="checkbox" checked={facility.scope2} disabled={!canEdit} onChange={event => updateBoundaryFacility(site.id, { scope2: event.target.checked })} /></td>{draft.boundaryMethod === 'Equity share' && <td><input className="setup-percent-input" aria-label={`Ownership share at ${site.name}`} type="number" min="0" max="100" value={facility.ownershipShare} disabled={!canEdit} onChange={event => updateBoundaryFacility(site.id, { ownershipShare: Math.min(100, Math.max(0, Number(event.target.value))) })} /></td>}<td>{facility.scope2 ? <select aria-label={`Grid location for ${site.name}`} value={facility.gridLocation} disabled={!canEdit} onChange={event => updateBoundaryFacility(site.id, { gridLocation: event.target.value })}><option value="">Choose grid</option><option>India · National average</option><option>India · Southern region</option><option>India · Western region</option></select> : <span className="setup-section-note">Not needed</span>}</td><td><strong>{included ? `${shareCounted(facility)}%` : '0%'}{!included && <small> excluded</small>}</strong></td><td><Status tone={incomplete ? 'warning' : 'success'}>{incomplete ? 'Needs detail' : included ? 'OK' : 'Excluded'}</Status></td></tr>})}</tbody></table></div><p className="setup-section-note">Scope 1 covers direct emissions such as fuel and fleet. Scope 2 covers purchased electricity, heat, and steam and requires a grid location. Excluded facilities remain listed with 0% counted.</p>{draft.boundaryMethod === 'Operational control' && <div className="setup-boundary-callout">With Operational Control, confirm operational control for every facility before submitting this version.</div>}<div className="setup-boundary-actions"><Button variant="secondary" onClick={() => setBoundaryPhase('approach')}><ArrowLeft size={16} /> Back</Button><Button onClick={() => setBoundaryPhase('review')}>Next, review <ArrowRight size={16} /></Button></div></>}
            {boundaryPhase === 'review' && <><h4>Review boundary version</h4><p className="setup-section-note">Check the approach, effective date, coverage, and calculated shares before sending this version for approval.</p><ul className="setup-boundary-review"><li><strong>Approach</strong><span>{draft.boundaryMethod}</span></li><li><strong>Base year</strong><span>{draft.boundaryBaseYear}</span></li><li><strong>Effective from</strong><span>{draft.boundaryEffectiveFrom}</span></li><li><strong>Facilities</strong><span>{selectedBoundarySites.map(site => site.name).join(', ') || 'None selected'}</span></li></ul><div className="table-scroll" role="region" aria-label="Calculated boundary shares" tabIndex={0}><table><thead><tr><th>Facility</th><th>Scope 1</th><th>Scope 2</th><th>Share counted</th><th>Grid</th></tr></thead><tbody>{draft.sites.map(site => { const facility = getBoundaryFacility(site.id); const included = draft.boundary === 'Whole organisation' || draft.boundarySiteIds.includes(site.id); return <tr key={site.id}><th>{site.name}</th><td>{facility.scope1 ? 'Yes' : 'No'}</td><td>{facility.scope2 ? 'Yes' : 'No'}</td><td>{included ? `${shareCounted(facility)}%` : '0%'}</td><td>{facility.scope2 ? facility.gridLocation || 'Missing' : '—'}</td></tr>})}</tbody></table></div>{draft.boundaryVersions.some(item => item.status === 'Draft') && <Button disabled={!canEdit || !boundaryDateValid} onClick={() => setDraft(current => ({ ...current, boundaryVersions: current.boundaryVersions.map(item => item.status === 'Draft' ? { ...item, status: 'Waiting for approval' } : item) }))}>Submit for Super Admin approval</Button>}{draft.boundaryVersions.some(item => item.status === 'Waiting for approval') && <Status tone="info">Waiting for Super Admin approval. The approved version remains locked until approval.</Status>}<div className="setup-boundary-actions"><Button variant="secondary" onClick={() => setBoundaryPhase('facilities')}><ArrowLeft size={16} /> Back</Button></div></>}
          </section>
        </>}
        {step === 'periods' && <><section className="setup-panel"><h3>Reporting periods</h3><p className="setup-section-note">Data entry, calculations, and reports are tracked and locked per reporting period.</p><div className="table-scroll" role="region" aria-label="Configured reporting periods" tabIndex={0}><table><thead><tr><th>Period</th><th>From</th><th>To</th><th>Status</th><th /></tr></thead><tbody>{draft.periods.map(period => <tr key={period.id}><th>{period.name}</th><td>{period.start}</td><td>{period.end}</td><td><Status tone={period.status === 'Open' ? 'success' : 'inactive'}>{period.status}</Status></td><td><Button variant="tertiary" disabled={!canEdit} aria-label={`Remove ${period.name}`} onClick={() => setDraft(current => ({ ...current, periods: current.periods.filter(item => item.id !== period.id) }))}><Trash2 size={15} /></Button></td></tr>)}</tbody></table></div></section>
          <form className="setup-panel" onSubmit={addPeriod}><h3>Create a reporting period</h3><div className="setup-field-grid setup-field-grid--three"><InputField label="Period name" required value={periodDraft.name} onChange={event => setPeriodDraft(current => ({ ...current, name: event.target.value }))} /><InputField label="From" type="date" required value={periodDraft.start} onChange={event => setPeriodDraft(current => ({ ...current, start: event.target.value }))} /><InputField label="To" type="date" required value={periodDraft.end} onChange={event => setPeriodDraft(current => ({ ...current, end: event.target.value }))} /></div><Button type="submit" disabled={!canEdit || periodDraft.start >= periodDraft.end}><Plus size={16} /> Add reporting period</Button></form></>}
        {step === 'sources' && <><section className="setup-panel"><div className="section-card-heading"><div><h3>Emission sources</h3><p>Enable the data types used by your facilities.</p></div><Status tone={draft.sources.some(source => source.status === 'Needs review') ? 'warning' : 'success'}>{draft.sources.filter(source => source.status === 'Needs review').length} need a category decision</Status></div>
          <div className="setup-source-grid">{ledgerSources.map(source => <label key={source.id} className="setup-source-option"><input type="checkbox" checked={enabledSource(source.id)} disabled={!canEdit} onChange={() => setDraft(current => ({ ...current, enabledSourceIds: toggleSetupItem(current.enabledSourceIds, source.id) }))} /><span><strong>{source.name}</strong><small>{source.scope.toUpperCase()} · {source.category || source.origin}</small></span></label>)}</div>
          {draft.sources.map(source => <div className="setup-source-review" key={source.id}><div><strong>{source.name}</strong><span>{draft.sites.find(site => site.id === source.siteId)?.name} · {source.scope.toUpperCase()} · {source.activity}</span></div><Status tone={source.status === 'Active' ? 'success' : 'warning'}>{source.status}</Status>{source.status === 'Needs review' && <SelectField label={`Category decision for ${source.name}`} value={source.category} onChange={event => setDraft(current => ({ ...current, sources: current.sources.map(item => item.id === source.id ? { ...item, category: event.target.value, status: 'Active' } : item) }))}><option>Fuel combustion</option><option>Purchased electricity</option><option>Fugitive emissions</option><option>Other activity</option></SelectField>}</div>)}
        </section><form className="setup-panel" onSubmit={addSource}><h3>Add an emission source</h3><p className="setup-section-note">Choose the facility, scope, category, and activity that data entry will use.</p><div className="setup-field-grid setup-field-grid--two">
          <SelectField label="Site / facility" value={sourceDraft.siteId} onChange={event => setSourceDraft(current => ({ ...current, siteId: event.target.value }))}>{draft.sites.map(site => <option key={site.id} value={site.id}>{site.name}</option>)}</SelectField>
          <SelectField label="Scope" value={sourceDraft.scope} onChange={event => { const scope = event.target.value as LedgerScope; setSourceDraft(current => ({ ...current, scope, category: categories[scope][0], activity: activities[categories[scope][0]][0] })); }}>{ledgerScopes.map(scope => <option key={scope} value={scope}>{scope.toUpperCase()}</option>)}</SelectField>
          <SelectField label="Category" value={sourceDraft.category} onChange={event => setSourceDraft(current => ({ ...current, category: event.target.value, activity: activities[event.target.value][0] }))}>{categories[sourceDraft.scope].map(category => <option key={category}>{category}</option>)}</SelectField>
          <SelectField label="Activity" value={sourceDraft.activity} onChange={event => setSourceDraft(current => ({ ...current, activity: event.target.value }))}>{(activities[sourceDraft.category] ?? []).map(activity => <option key={activity}>{activity}</option>)}</SelectField>
          <InputField label="Source name" required value={sourceDraft.name} onChange={event => setSourceDraft(current => ({ ...current, name: event.target.value }))} /><InputField label="Fuel / type" value={sourceDraft.fuel} onChange={event => setSourceDraft(current => ({ ...current, fuel: event.target.value }))} />
          <InputField label="Unit" value={sourceDraft.unit} onChange={event => setSourceDraft(current => ({ ...current, unit: event.target.value }))} />
        </div><Button type="submit" disabled={!canEdit || !draft.sites.length || !sourceDraft.name.trim()}><Plus size={16} /> Add source</Button></form></>}
        {step === 'people' && <><section className="setup-panel"><div className="section-card-heading"><div><h3>People & roles</h3><p>Invite people by email and give each person the role they need.</p></div><Status tone="info">Sign-in is completed by the invited person</Status></div>
          <div className="table-scroll" role="region" aria-label="People and roles" tabIndex={0}><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th /></tr></thead><tbody>{draft.people.map(person => <tr key={person.id}><th>{person.name}</th><td>{person.email}</td><td><SelectField label={`Role for ${person.name}`} value={person.role} disabled={!canEdit || person.id === 'person-admin'} onChange={event => setDraft(current => ({ ...current, people: current.people.map(item => item.id === person.id ? { ...item, role: event.target.value as SetupPerson['role'] } : item) }))}><option>Tenant Admin</option><option>Data Entry</option><option>Reviewer</option><option>Verifier</option></SelectField></td><td><Status tone={person.status === 'Active' ? 'success' : 'info'}>{person.status}</Status></td><td><Button variant="tertiary" disabled={!canEdit || person.id === 'person-admin'} aria-label={`Remove ${person.name}`} onClick={() => removePerson(person.id)}><Trash2 size={15} /> Remove</Button></td></tr>)}</tbody></table></div>
        </section><form className="setup-panel" onSubmit={addPerson}><h3>Add a person</h3><div className="setup-field-grid setup-field-grid--three"><InputField label="Full name *" required value={personDraft.name} onChange={event => setPersonDraft(current => ({ ...current, name: event.target.value }))} /><InputField label="Work email *" type="email" required value={personDraft.email} onChange={event => setPersonDraft(current => ({ ...current, email: event.target.value }))} /><SelectField label="Role" value={personDraft.role} onChange={event => setPersonDraft(current => ({ ...current, role: event.target.value as SetupPerson['role'] }))}><option>Data Entry</option><option>Reviewer</option><option>Verifier</option><option>Tenant Admin</option></SelectField></div><p className="setup-section-note">We send an invitation. Never set or share another person’s password here.</p><Button type="submit" disabled={!canEdit || !personDraft.name.trim() || !personDraft.email.trim()}><Plus size={16} /> Add person</Button></form></>}
        {step === 'responsibilities' && <><section className="setup-panel"><h3>Data Entry responsibilities</h3><p className="setup-section-note">Assign each Data Entry person the sites, scopes, and categories they are responsible for.</p>
          {!draft.people.some(person => person.role === 'Data Entry') ? <Status tone="info">Add a Data Entry person first.</Status> : <><SelectField label="Data Entry person" value={selectedPerson} onChange={event => setSelectedPerson(event.target.value)}>{draft.people.filter(person => person.role === 'Data Entry').map(person => <option key={person.id} value={person.id}>{person.name} · {person.email}</option>)}</SelectField>
            {selectedDataEntry && <><div className="setup-assignment-list">{assignmentOptions.map(option => <label key={option.id}><input type="checkbox" checked={selectedDataEntry.assignments.includes(option.id)} disabled={!canEdit} onChange={() => toggleAssignment(selectedDataEntry.id, option.id)} /> {option.label}</label>)}</div><fieldset className="setup-choice-group"><legend>Reporting periods this person can enter</legend><div className="setup-check-grid">{draft.periods.map(period => <label key={period.id}><input type="checkbox" checked={selectedDataEntry.periods.includes(period.id)} disabled={!canEdit} onChange={() => setDraft(current => ({ ...current, people: current.people.map(person => person.id === selectedDataEntry.id ? { ...person, periods: toggleSetupItem(person.periods, period.id) } : person) }))} /> {period.name}</label>)}</div></fieldset></>}
            <p className="setup-section-note">Responsibilities describe data-entry ownership. Access enforcement is controlled separately.</p></>}
        </section><section className="setup-panel"><h3>Verifier period access</h3><p className="setup-section-note">Select the periods each Verifier may review. They can see approved records and reports for shared periods.</p>{draft.people.filter(person => person.role === 'Verifier').map(person => <div className="setup-verifier-row" key={person.id}><strong>{person.name}</strong>{draft.periods.map(period => <label key={period.id}><input type="checkbox" checked={person.periods.includes(period.id)} disabled={!canEdit} onChange={() => setDraft(current => ({ ...current, people: current.people.map(item => item.id === person.id ? { ...item, periods: item.periods.includes(period.id) ? item.periods.filter(id => id !== period.id) : [...item.periods, period.id] } : item) }))} /> {period.name}</label>)}</div>)}</section></>}
        {step === 'review' && <><section className="setup-panel"><h3>Review setup before starting</h3><p className="setup-section-note">Check the reporting structure, source decisions, people, and assignments.</p><ul className="setup-review-list">{setupSteps.slice(0, 7).map(([id, title], index) => <li key={id}><Status tone={ready[index] ? 'success' : index === 6 ? 'info' : 'warning'}>{ready[index] ? 'Ready' : index === 6 ? 'Optional' : 'Needs attention'}</Status><div><strong>{title}</strong><span>{stepDescription(id, draft)}</span></div><Button variant="tertiary" onClick={() => setStep(id)}>Edit</Button></li>)}</ul></section>
          <section className="setup-panel"><h3>Workspace summary</h3><div className="setup-summary-grid"><div><strong>{draft.sites.length}</strong><span>Sites / Facilities</span></div><div><strong>{draft.sources.length}</strong><span>Emission sources</span></div><div><strong>{draft.people.length}</strong><span>People</span></div><div><strong>{draft.periods.length}</strong><span>Reporting periods</span></div></div><p><strong>Boundary:</strong> {draft.boundaryMethod} · {draft.boundary}</p>
            <Button disabled={!canEdit || !ready.slice(0, 6).every(Boolean)} onClick={() => { onSave(draft); setNotice('Organisation setup saved. The workspace is ready to start.'); }}>Save and start data entry</Button>
          </section></>}
        <div className="setup-step-footer"><Button variant="secondary" disabled={currentIndex === 0} onClick={() => go(-1)}><ArrowLeft size={16} /> Back</Button><span role="status" aria-live="polite">{notice}</span><Button variant="secondary" disabled={!canEdit} onClick={() => persist()}>Save progress</Button><Button disabled={currentIndex === setupSteps.length - 1} onClick={() => go(1)}>Next: {setupSteps[Math.min(currentIndex + 1, setupSteps.length - 1)][1]} <ArrowRight size={16} /></Button></div>
      </div>
    </div>
  </div>;
}

function stepHelp(step: SetupStep) {
  const help: Record<SetupStep, string> = {
    organisation: 'Who the organisation is. Sites, people, data, and reports belong to it.',
    sites: 'Add facilities, then select the scopes, categories, and activities that apply at each one.',
    boundary: 'Choose equity share, operational control, or financial control and include the sites to report.',
    periods: 'Create the financial years that Data Entry users will work in.',
    sources: 'Select existing sources or add a source with its scope, category, activity, fuel, and unit.',
    people: 'Invite people and assign Tenant Admin, Data Entry, Reviewer, or Verifier roles.',
    responsibilities: 'Assign Data Entry ownership by site, scope, and category. Share reporting periods with Verifiers.',
    review: 'Confirm the setup before opening the workspace for data entry.',
  };
  return help[step];
}

function toggleSetupItem(ids: string[], id: string) { return ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]; }

export function ReportingPeriods({ filters, allRows, closed, showChecklist, setup, onSave }: { filters: LedgerFilters; allRows: DemoRecord[]; closed: number[]; showChecklist: boolean; setup: OrganisationSetupState; onSave: (setup: OrganisationSetupState) => void }) {
  const [draft, setDraft] = useState({ name: '', start: `${REPORTING_YEARS.at(-1)}-04-01`, end: `${REPORTING_YEARS.at(-1)! + 1}-03-31` });
  const [notice, setNotice] = useState('');
  function addPeriod(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft.name.trim() || draft.start >= draft.end || setup.periods.some(period => period.name.toLowerCase() === draft.name.trim().toLowerCase())) return;
    onSave({ ...setup, periods: [...setup.periods, { ...draft, name: draft.name.trim(), id: `period-${Date.now()}`, status: 'Open' }] });
    setDraft(current => ({ ...current, name: '' }));
    setNotice('Reporting period added.');
  }
  return <section className="reporting-card reporting-periods"><div className="section-card-heading"><div><h2>Reporting periods</h2><p>Select a year to view its inventory and workflow status.</p></div>
    {showChecklist && <ActionLink variant="secondary" href={ledgerLink('setup', filters)}>Setup checklist</ActionLink>}</div>
    <div className="table-scroll" role="region" aria-label="Reporting periods" tabIndex={0}><table><thead><tr><th scope="col">Period</th><th scope="col">From</th><th scope="col">To</th><th scope="col" className="numeric">Records</th><th scope="col" className="numeric">Approved</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead><tbody>{setup.periods.map(period => {
      const periodRows = allRows.filter(row => row.date >= period.start && row.date <= period.end); const approved = periodRows.filter(row => row.status === 'Approved').length;
      const year = Number(period.start.slice(0, 4)); const isActive = filters.year === year; const isClosed = closed.includes(year) || period.status === 'Closed';
      return <tr key={period.id} aria-current={isActive ? 'true' : undefined}><th scope="row">{period.name}{isActive && <span className="period-current">Current</span>}</th><td>{period.start}</td><td>{period.end}</td><td className="numeric">{ledgerNumber(periodRows.length)}</td><td className="numeric">{ledgerNumber(approved)}</td><td><Status tone={isClosed ? 'success' : 'info'}>{isClosed ? 'Closed' : 'Open'}</Status></td><td><ActionLink variant={isActive ? 'tertiary' : 'secondary'} href={ledgerLink('overview', { ...filters, year, from: period.start, to: period.end })}>{isActive ? 'View current' : 'Open period'}</ActionLink></td></tr>;
    })}</tbody></table></div>
    {showChecklist && <form className="setup-panel" onSubmit={addPeriod}><h3>Create a reporting period</h3><div className="setup-field-grid setup-field-grid--three"><InputField label="Period name" required value={draft.name} onChange={event => setDraft(current => ({ ...current, name: event.target.value }))} /><InputField label="From" type="date" required value={draft.start} onChange={event => setDraft(current => ({ ...current, start: event.target.value }))} /><InputField label="To" type="date" required value={draft.end} onChange={event => setDraft(current => ({ ...current, end: event.target.value }))} /></div><Button type="submit" disabled={draft.start >= draft.end}><Plus size={16} /> Add reporting period</Button><span role="status">{notice}</span></form>}
    <div className="period-note"><strong>Period close</strong><span>Periods close after records are approved, evidence is attached, verifier queries are resolved, and calculations are current.</span><ActionLink href={ledgerLink('close', filters)}>Review close requirements</ActionLink></div>
    <p className="factor-footnote">Dates and records reflect the local demo ledger. Closing a period is available from Period close after its checks pass.</p>
  </section>;
}
