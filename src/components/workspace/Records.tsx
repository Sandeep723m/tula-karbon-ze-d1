import { useRef, useState } from 'react';
import { standardLedgerSites, type DemoRecord } from '../../data/demoLedger';
import { ActionLink, Button, InputField, SelectField, Status } from './Controls';

const recordColumns = ['Facility', 'Emission source', 'Period', 'Quantity', 'tCO₂e', 'Carbon origin', 'Evidence tier', 'Status'];

export function ActivityRecords() {
  return <section className="workspace-section">
    <div className="records-heading">
      <h2>Record count unavailable</h2>
      <ActionLink variant="primary" href="#add-record">Add a record</ActionLink>
    </div>
    <div className="table-scroll" role="region" aria-label="Activity records" tabIndex={0}>
      <table>
        <caption className="visually-hidden">Activity records and calculated emissions</caption>
        <thead><tr>{recordColumns.map(column => <th key={column} scope="col" className={['Quantity', 'tCO₂e'].includes(column) ? 'numeric' : undefined}>{column}</th>)}</tr></thead>
        <tbody><tr><td colSpan={recordColumns.length}><Status tone="info">Activity inventory unavailable</Status></td></tr></tbody>
        <tfoot><tr><th scope="row" colSpan={4}>Approved total</th><td className="numeric">Unavailable</td><td colSpan={3} /></tr></tfoot>
      </table>
    </div>
  </section>;
}

const sampleQuantity = '1000';
const sampleCalorificValue = '0.0280';
const recordTonnes = new Intl.NumberFormat('en', { minimumFractionDigits: 3, maximumFractionDigits: 3 }).format;
const sampleGas = [
  { label: 'Fossil CO₂', amount: .207, key: 'fossil' },
  { label: 'CH₄, as CO₂e', amount: .001, key: 'methane' },
  { label: 'N₂O, as CO₂e', amount: .001, key: 'nitrous' },
] as const;

type RecordSource = { id: string; siteId: string; name: string; scope: 'scope1' | 'scope2' | 'scope3'; category: string; activity: string; fuel: string; unit: string; status: string; demo?: boolean };
type RecordPeriod = { id: string; name: string; start: string; end: string; status: string };
const activityCategories = [
  { id: 'stationary', name: 'Stationary combustion', scope: 'scope1', aliases: ['fuel combustion', 'boiler', 'furnace', 'generator', 'stationary'] },
  { id: 'mobile', name: 'Mobile combustion', scope: 'scope1', aliases: ['mobile', 'fleet', 'vehicle', 'off-road'] },
  { id: 'fugitive', name: 'Fugitive gas (refrigerants)', scope: 'scope1', aliases: ['fugitive', 'refrigerant', 'sf6', 'fire suppression'] },
  { id: 'electricity', name: 'Purchased electricity', scope: 'scope2', aliases: ['electricity', 'grid', 'renewable'] },
  { id: 'heat', name: 'Purchased heat and steam', scope: 'scope2', aliases: ['heat', 'steam'] },
  { id: 'cat1', name: 'Category 1 · Purchased goods and services', scope: 'scope3', aliases: ['category 1', 'materials', 'purchased goods'] },
  { id: 'cat4', name: 'Category 4 · Upstream transport', scope: 'scope3', aliases: ['category 4', 'freight', 'transport'] },
  { id: 'cat5', name: 'Category 5 · Waste', scope: 'scope3', aliases: ['category 5', 'waste'] },
  { id: 'cat6', name: 'Category 6 · Business travel', scope: 'scope3', aliases: ['category 6', 'travel', 'hotel', 'rail'] },
] as const;

const demoSourcesByCategory: Record<string, { name: string; activity: string; fuel: string; unit: string }[]> = {
  stationary: [
    { name: 'Boiler 2 — diesel', activity: 'Boiler fuel', fuel: 'Diesel', unit: 'L' },
    { name: 'Process furnace — natural gas', activity: 'Furnace fuel', fuel: 'Natural gas', unit: 'm³' },
  ],
  mobile: [
    { name: 'Company fleet — diesel', activity: 'Owned fleet', fuel: 'Diesel', unit: 'L' },
    { name: 'Forklift fleet — LPG', activity: 'Off-road equipment', fuel: 'LPG', unit: 'kg' },
  ],
  fugitive: [
    { name: 'Chiller — R-410A top-up', activity: 'Refrigerant leakage', fuel: 'R-410A', unit: 'kg' },
    { name: 'Switchgear — SF₆ leakage', activity: 'SF₆ leakage', fuel: 'SF₆', unit: 'kg' },
  ],
  electricity: [
    { name: 'Main meter — grid electricity', activity: 'Grid electricity', fuel: 'Purchased electricity', unit: 'kWh' },
    { name: 'Rooftop solar — renewable electricity', activity: 'Renewable electricity', fuel: 'Renewable electricity', unit: 'kWh' },
  ],
  heat: [
    { name: 'Purchased steam', activity: 'Steam', fuel: 'Purchased steam', unit: 'GJ' },
    { name: 'District heating', activity: 'District heating', fuel: 'Purchased heat', unit: 'GJ' },
  ],
  cat1: [
    { name: 'Purchased steel', activity: 'Purchased materials', fuel: 'Steel', unit: 't' },
    { name: 'Packaging materials', activity: 'Purchased materials', fuel: 'Packaging', unit: 'kg' },
  ],
  cat4: [
    { name: 'Inbound road freight', activity: 'Inbound freight', fuel: 'Road freight', unit: 'tonne-km' },
    { name: 'Third-party logistics', activity: 'Third-party logistics', fuel: 'Freight service', unit: 'tonne-km' },
  ],
  cat5: [
    { name: 'Waste to landfill', activity: 'Waste to landfill', fuel: 'Mixed waste', unit: 't' },
    { name: 'Wastewater treatment', activity: 'Wastewater', fuel: 'Wastewater', unit: 'm³' },
  ],
  cat6: [
    { name: 'Business air travel', activity: 'Air travel', fuel: 'Air travel', unit: 'passenger-km' },
    { name: 'Business rail travel', activity: 'Rail travel', fuel: 'Rail travel', unit: 'passenger-km' },
  ],
};

const customCatalogKey = (categoryId: string) => `tula-record-catalog-${categoryId}`;
function readCustomCatalog(categoryId: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(customCatalogKey(categoryId)) ?? '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch { return []; }
}
function persistCustomCatalog(categoryId: string, activity: string, fuel: string) {
  for (const [key, value] of [[categoryId, activity], [`${categoryId}-fuel`, fuel]] as const) {
    const clean = value.trim();
    if (!clean) continue;
    const catalog = readCustomCatalog(key);
    if (catalog.some(item => item.toLocaleLowerCase() === clean.toLocaleLowerCase())) continue;
    try { localStorage.setItem(customCatalogKey(key), JSON.stringify([...catalog, clean])); } catch { /* Entry still submits if browser storage is unavailable. */ }
  }
}

const sourcesForCategory = (sources: RecordSource[], siteId: string, categoryId: string, hasSetupSite: boolean) => {
  const category = activityCategories.find(item => item.id === categoryId);
  if (!category) return [];
  const configured = sources.filter(source => source.siteId === siteId && source.scope === category.scope && source.status === 'Active' &&
    category.aliases.some(alias => `${source.category} ${source.activity} ${source.name} ${source.fuel}`.toLowerCase().includes(alias)));
  const demo = (demoSourcesByCategory[categoryId] ?? []).map((source, index): RecordSource => ({
    ...source, id: `demo-${siteId}-${categoryId}-${index + 1}`, siteId, scope: category.scope,
    category: category.name, status: 'Active', demo: true,
  }));
  return hasSetupSite ? configured : [...configured, ...demo];
};

type RecordSetupSite = { id: string; name: string; code?: string; location?: string; scopes: { scope: 'scope1' | 'scope2' | 'scope3'; categories: string[] }[] };
const categoryMatchesSetup = (category: typeof activityCategories[number], configured: string) =>
  category.id === configured.toLowerCase() || category.name.toLowerCase() === configured.toLowerCase() ||
  category.aliases.some(alias => configured.toLowerCase().includes(alias));

export function AddRecord({ year, factorAvailable, onSubmit, sourceEnabled = true, draftOwner = 'Workspace', facilities = standardLedgerSites.map(site => site.id), sources = [], periods = [], correction, setupSites = [], initialSite, initialActivity, initialScope, initialCategory }: {
  year: number; factorAvailable: boolean;
  sourceEnabled?: boolean;
  draftOwner?: string;
  facilities?: string[];
  sources?: RecordSource[]; periods?: RecordPeriod[]; correction?: DemoRecord; setupSites?: RecordSetupSite[];
  initialSite?: string; initialActivity?: string; initialScope?: string; initialCategory?: string;
  onSubmit: (entry: { date: string; from: string; to: string; reportingYear: number; site: string; source: DemoRecord['source']; sourceName: string; category: string; quantity: number; unit: string; tonnes: number; confirmation?: NonNullable<DemoRecord['confirmation']>; evidence: true; evidenceName: string }) => boolean }) {
  const [signed, setSigned] = useState(false);
  const blocked = !factorAvailable || !sourceEnabled;
  const draftKey = `tula-approval-draft-${encodeURIComponent(draftOwner)}-${year}`;
  const correctionCategory = correction ? activityCategories.find(category => category.scope === (correction.source === 'grid' || correction.source === 'heat' ? 'scope2' : ['freight', 'materials', 'travel', 'waste'].includes(correction.source) ? 'scope3' : 'scope1') && category.aliases.some(alias => `${correction.category ?? ''} ${correction.sourceLabel ?? ''}`.toLowerCase().includes(alias)))?.id ?? '' : '';
  const requestedSite = initialSite && facilities.includes(initialSite) ? initialSite : undefined;
  const [facility, setFacility] = useState<string>(correction?.site ?? requestedSite ?? (facilities.includes('south') ? 'south' : facilities[0] ?? 'south'));
  const setupForFacility = setupSites.find(site => site.id === facility);
  const allowedCategories = activityCategories.filter(category => {
    if (!setupForFacility) return true;
    return setupForFacility.scopes.some(scope => scope.scope === category.scope && scope.categories.some(name => categoryMatchesSetup(category, name)));
  });
  const requestedCategory = initialCategory ? allowedCategories.find(category => categoryMatchesSetup(category, initialCategory))?.id : initialScope ? allowedCategories.find(category => category.scope === initialScope)?.id : undefined;
  const [categoryId, setCategoryId] = useState(correctionCategory || requestedCategory || allowedCategories[0]?.id || '');
  const [sourceId, setSourceId] = useState('');
  const [periodId, setPeriodId] = useState(() => periods.find(period => period.status === 'Open' && correction && period.start <= (correction.periodStart ?? correction.date) && period.end >= (correction.periodEnd ?? correction.date))?.id ?? periods.find(period => period.end.slice(0, 4) === String(year) && period.status === 'Open')?.id ?? periods.find(period => period.status === 'Open')?.id ?? '');
  const selectedPeriod = periods.find(period => period.id === periodId);
  const [from, setFrom] = useState(correction?.periodStart ?? correction?.date ?? '');
  const [to, setTo] = useState(correction?.periodEnd ?? correction?.date ?? '');
  const [quantity, setQuantity] = useState(correction?.quantity === undefined ? '' : String(correction.quantity));
  const [calorific, setCalorific] = useState('');
  const [notice, setNotice] = useState('');
  const [valueSource, setValueSource] = useState('');
  const [evidenceName, setEvidenceName] = useState(correction?.evidenceName ?? '');
  const [draft, setDraft] = useState<{ from: string; to: string; periodId: string; facility: DemoRecord['site']; categoryId: string; sourceId: string; quantity: string; calorific: string; valueSource: string } | null>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
      if (!saved || typeof saved !== 'object' || typeof saved.quantity !== 'string') return null;
      return { from: typeof saved.from === 'string' ? saved.from : '', to: typeof saved.to === 'string' ? saved.to : '',
        periodId: typeof saved.periodId === 'string' ? saved.periodId : '',
        facility: facilities.includes(saved.facility) ? saved.facility : facilities[0] ?? 'south', quantity: saved.quantity,
        categoryId: typeof saved.categoryId === 'string' ? saved.categoryId : '', sourceId: typeof saved.sourceId === 'string' ? saved.sourceId : '',
        calorific: typeof saved.calorific === 'string' ? saved.calorific : sampleCalorificValue,
        valueSource: typeof saved.valueSource === 'string' ? saved.valueSource : '' };
    }
    catch { return null; }
  });
  const quantityInput = useRef<HTMLInputElement>(null);
  const evidenceInput = useRef<HTMLInputElement>(null);
  const sourceOptions = sourcesForCategory(sources, facility, categoryId, !!setupForFacility);
  const [activityName, setActivityName] = useState(initialActivity ?? '');
  const [fuelName, setFuelName] = useState('');
  const [unitName, setUnitName] = useState('');
  const selectedCategory = activityCategories.find(category => category.id === categoryId);
  const selectedSource = sourceOptions.find(source => source.id === sourceId) ??
    sourceOptions.find(source => source.activity.toLocaleLowerCase() === activityName.toLocaleLowerCase()) ??
    (correction ? sourceOptions.find(source => source.name === correction.sourceLabel || source.activity === correction.sourceLabel) : undefined);
  const activeActivity = activityName || selectedSource?.activity || '';
  const effectiveSource: RecordSource | undefined = selectedSource ? { ...selectedSource, activity: activeActivity, name: activeActivity, fuel: fuelName || selectedSource.fuel, unit: unitName || selectedSource.unit } : (activeActivity && selectedCategory ? {
    id: `custom-${facility}-${categoryId}`, siteId: facility, name: activeActivity, activity: activeActivity,
    scope: selectedCategory.scope, category: selectedCategory.name, fuel: fuelName, unit: unitName, status: 'Active',
  } : undefined);
  const activityCatalog = [...new Set([...sourceOptions.map(source => source.activity), ...(demoSourcesByCategory[categoryId] ?? []).map(source => source.activity), ...readCustomCatalog(categoryId)])];
  const rangeValid = !!selectedPeriod && !!from && !!to && from <= to && from >= selectedPeriod.start && to <= selectedPeriod.end;
  const quantityValid = Number.isFinite(Number(quantity)) && Number(quantity) > 0;
  const effectiveCalorific = calorific === '' ? sampleCalorificValue : calorific;
  const calorificValid = Number.isFinite(Number(effectiveCalorific)) && Number(effectiveCalorific) > 0;
  const scale = Number(quantity) / Number(sampleQuantity) * (Number(effectiveCalorific) / Number(sampleCalorificValue));
  const valid = !blocked && !!facility && !!selectedCategory && !!effectiveSource && !!activeActivity.trim() && !!effectiveSource.unit.trim() && rangeValid && quantityValid && calorificValid && Number.isFinite(scale);
  const total = sampleGas.reduce((sum, gas) => sum + gas.amount, 0) * scale;
  const calorificChanged = calorificValid && calorific !== '' && Number(calorific) !== Number(sampleCalorificValue);

  const sourceRequired = calorificChanged && (!valueSource.trim() || !signed);

  return <section className="workspace-section record-entry" aria-label="Activity record entry">
      <form className="record-form record-layout" onSubmit={event => {
        event.preventDefault();
        if (!valid || sourceRequired || (!evidenceName && !correction?.evidence) || !effectiveSource || !selectedCategory) return;
        persistCustomCatalog(categoryId, activeActivity, fuelName);
        const confirmation = calorificChanged ? { calorific: Number(effectiveCalorific), source: valueSource.trim(), confirmedBy: 'Record submitter', confirmedAt: new Date().toISOString() } : undefined;
        const sourceKey: DemoRecord['source'] = effectiveSource.scope === 'scope1' ? (categoryId === 'mobile' ? 'fleet' : 'fuel') : effectiveSource.scope === 'scope2' ? (categoryId === 'heat' ? 'heat' : 'grid') : categoryId === 'cat4' ? 'freight' : categoryId === 'cat5' ? 'waste' : categoryId === 'cat6' ? 'travel' : 'materials';
        if (!onSubmit({ date: from, from, to, reportingYear: year, site: facility, source: sourceKey, sourceName: effectiveSource.activity, category: selectedCategory.name, quantity: Number(quantity), unit: effectiveSource.unit, tonnes: total, confirmation, evidence: true, evidenceName: evidenceName || correction?.evidenceName || '' })) { setNotice('This quantity could not be added.'); return; }
        setFrom(''); setTo(''); setCategoryId(''); setSourceId('');
        setDraft(null);
        try { localStorage.removeItem(draftKey); } catch { /* The record is already submitted. */ }
        setQuantity('');
        setCalorific('');
        setValueSource('');
        setEvidenceName('');
        if (evidenceInput.current) evidenceInput.current.value = '';
        setNotice(correction ? `${correction.id} corrected and resubmitted for verification.` : 'Record submitted for review.');
        quantityInput.current?.focus();
      }}>
        <header className="record-form-heading"><div><h2>{correction ? `Correct returned record · ${correction.id}` : 'Activity details'}</h2></div>{!blocked && <Status tone={valid && (evidenceName || correction?.evidence) && !sourceRequired ? 'success' : sourceRequired ? 'warning' : 'info'}>{valid && (evidenceName || correction?.evidence) && !sourceRequired ? correction ? 'Ready to resubmit' : 'Ready to submit' : sourceRequired ? 'Confirm changed value' : 'In progress'}</Status>}</header>
        <div className="record-fields">
        <fieldset>
          <legend>Where and when</legend>
          <div className="record-field-grid record-location-fields">
            <SelectField label="Site / facility *" required value={facility} onChange={event => { setFacility(event.target.value as DemoRecord['site']); setCategoryId(''); setSourceId(''); setActivityName(''); setFuelName(''); setUnitName(''); }}>
              {facilities.map(id => { const site = setupSites.find(item => item.id === id) ?? standardLedgerSites.find(item => item.id === id); return <option key={id} value={id}>{site ? `${site.name}${site.code ? ` · ${site.code}` : ''}${site.location ? ` · ${site.location}` : ''}` : id}</option>; })}
            </SelectField>
            <SelectField label="Category *" required value={categoryId} onChange={event => { setCategoryId(event.target.value); setSourceId(''); setActivityName(''); setFuelName(''); setUnitName(''); }}>
              <option value="">Select category</option>
              {allowedCategories.map(category => <option key={category.id} value={category.id}>{category.name} · {category.scope.replace('scope', 'Scope ')}</option>)}
            </SelectField>
            <label className="control">Activity *<input required list="record-activity-catalog" value={activityName || selectedSource?.activity || ''} disabled={!categoryId} onChange={event => { const value = event.target.value; setActivityName(value); const match = sourceOptions.find(source => source.activity.toLocaleLowerCase() === value.toLocaleLowerCase()); setSourceId(match?.id ?? ''); if (match) { setFuelName(match.fuel); setUnitName(match.unit); } }} /><datalist id="record-activity-catalog">{activityCatalog.map((activity, index) => <option key={`${activity}-${index}`} value={activity} />)}</datalist></label>
            <label className="control">Fuel / type<input list="record-fuel-catalog" value={fuelName || selectedSource?.fuel || ''} onChange={event => setFuelName(event.target.value)} /><datalist id="record-fuel-catalog">{['Diesel', 'Petrol', 'Natural gas', 'LPG', 'Biomass', 'Purchased electricity', 'Steam', 'Road freight', 'Steel', 'Mixed waste', 'Air travel', ...readCustomCatalog(`${categoryId}-fuel`)].map((fuel, index) => <option key={`${fuel}-${index}`} value={fuel} />)}</datalist></label>
            <InputField label="Unit *" required value={unitName || selectedSource?.unit || ''} onChange={event => setUnitName(event.target.value)} />
            <div className="record-period-control"><SelectField label="Reporting period *" required value={periodId} onChange={event => { setPeriodId(event.target.value); setFrom(''); setTo(''); }}>
              <option value="">Select a reporting period</option>
              {periods.filter(period => period.status === 'Open').map(period => <option key={period.id} value={period.id}>{period.name}</option>)}
            </SelectField>{selectedPeriod && <div className="record-period-range" aria-live="polite">{selectedPeriod.start} to {selectedPeriod.end}</div>}</div>
            <InputField label="From *" type="date" required min={selectedPeriod?.start} max={selectedPeriod?.end} value={from}
              state={from && selectedPeriod && (from < selectedPeriod.start || from > selectedPeriod.end) ? 'invalid' : undefined}
              message={from && selectedPeriod && (from < selectedPeriod.start || from > selectedPeriod.end) ? 'Choose a date within the reporting period.' : undefined}
              onChange={event => { setFrom(event.target.value); setNotice(''); }} />
            <InputField label="To (inclusive) *" type="date" required min={from || selectedPeriod?.start} max={selectedPeriod?.end} value={to}
              state={to && (to < from || (!!selectedPeriod && to > selectedPeriod.end)) ? 'invalid' : undefined}
              message={to && to < from ? 'The end date must be on or after the start date.' : to && selectedPeriod && to > selectedPeriod.end ? 'Choose a date within the reporting period.' : undefined}
              onChange={event => { setTo(event.target.value); setNotice(''); }} />
            {categoryId && sourceOptions.length === 0 && <p className="record-source-context record-source-empty">Add an activity and fuel/type for this category. New entries are available in this browser for later records.</p>}
          </div>
        </fieldset>
        <fieldset>
          <legend>How much</legend>
          <div className="record-field-grid record-quantity-fields">
            <InputField ref={quantityInput} label="Quantity *" type="number" inputMode="decimal" min="0.000001" required step="any" value={quantity}
              state={quantity !== '' && !quantityValid ? 'invalid' : undefined}
              message={quantity !== '' && !quantityValid ? 'Enter a quantity greater than zero.' : undefined}
              onChange={event => { setQuantity(event.target.value); setNotice(''); }} />
            <InputField label="Net calorific value · optional" type="number" inputMode="decimal" step="any" value={calorific} placeholder="0.0280"
              state={!calorificValid ? 'invalid' : undefined}
              message={!calorificValid ? 'Enter a value greater than zero.' : undefined}
              onChange={event => { setCalorific(event.target.value); setSigned(false); setNotice(''); }} />
          </div>
        </fieldset>
        {calorificChanged && <InputField label="Source of entered calorific value" value={valueSource} required maxLength={160}
          onChange={event => { setValueSource(event.target.value); setSigned(false); }} />}
        {calorificChanged && <label className="record-confirmation">
          <input type="checkbox" checked={signed} onChange={event => setSigned(event.target.checked)} />
          I confirm the entered value and its source.
        </label>}
        {calorificChanged && <p className="record-calorific-note">Changed value: provide its source and confirm before submitting.</p>}
        <label className="control">Supporting evidence {correction?.evidence ? '(replace if needed)' : '*'} <input ref={evidenceInput} type="file" required={!correction?.evidence} accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx"
          onChange={event => { const file = event.currentTarget.files?.[0]; setEvidenceName(file?.name ?? ''); }} /></label>
        </div>
      {!blocked && <div className="record-estimate-inline" aria-live="polite"><div><span>Estimated emissions</span><strong>{valid ? recordTonnes(total) : '—'}</strong><small>tCO₂e · {selectedCategory ? selectedCategory.scope.replace('scope', 'Scope ') : 'Scope —'}</small></div>{valid && <p>Submitted records go to review.</p>}</div>}
        <div className="record-actions">
          <div className="record-action-buttons">
            <Button type="submit" disabled={!valid || sourceRequired || (!evidenceName && !correction?.evidence)}>
              {correction ? 'Save correction & resubmit' : calorificChanged ? 'Confirm and submit record' : 'Submit for review'}
            </Button>
            <Button variant="secondary" onClick={() => {
              const snapshot = { from, to, periodId, facility, categoryId, sourceId, quantity, calorific, valueSource };
              setDraft(snapshot);
              try {
                localStorage.setItem(draftKey, JSON.stringify(snapshot));
                setNotice('Draft saved in this browser. Reattach evidence before submitting after a refresh.');
              } catch {
                setNotice('Draft is available on this page only because browser storage is unavailable.');
              }
            }}>Save as draft</Button>
            {draft && <Button variant="tertiary" onClick={() => {
              setQuantity(draft.quantity);
              setFrom(draft.from); setTo(draft.to); setPeriodId(draft.periodId);
              setFacility(draft.facility);
              setCategoryId(draft.categoryId); setSourceId(draft.sourceId);
              setCalorific(draft.calorific);
              setValueSource(draft.valueSource);
              setSigned(false);
              setNotice('Draft restored.');
            }}>Restore draft</Button>}
          </div>
          <span className="metadata record-action-status" role="status">{notice}</span>
        </div>
      </form>
  </section>;
}
