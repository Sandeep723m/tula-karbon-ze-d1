import { useRef, useState } from 'react';
import { standardLedgerSites, type DemoRecord } from '../../data/demoLedger';
import { missingFactorExample } from '../../data/approvalScenarios';
import { ActionLink, Button, InputField, SelectField, Status } from './Controls';

const recordColumns = ['Facility', 'Emission source', 'Period', 'Quantity', 'tCO₂e', 'Carbon origin', 'Evidence tier', 'Status'];

export function ActivityRecords() {
  return <section className="workspace-section">
    <div className="records-heading">
      <h2>Record count unavailable</h2>
      <ActionLink variant="primary" href="#add-record">Add a record</ActionLink>
    </div>
    <p>Connect the activity inventory to see records, review statuses and approved tonnes.</p>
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

export function AddRecord({ year, onYearChange, factorAvailable, factorRequested, requestFactor, onSubmit, sourceEnabled = true, facilities = standardLedgerSites.map(site => site.id) }: {
  year: number; onYearChange: (year: number) => void; factorAvailable: boolean; factorRequested: boolean; requestFactor: () => void;
  sourceEnabled?: boolean;
  facilities?: DemoRecord['site'][];
  onSubmit: (entry: { date: string; site: DemoRecord['site']; tonnes: number; confirmation?: NonNullable<DemoRecord['confirmation']>; evidence: true; evidenceName: string }) => boolean }) {
  const [signed, setSigned] = useState(false);
  const blocked = !factorAvailable || !sourceEnabled;
  const draftKey = `tula-approval-draft-${year}`;
  const [date, setDate] = useState(`${year}-01-08`);
  const [facility, setFacility] = useState<DemoRecord['site']>(facilities.includes('south') ? 'south' : facilities[0] ?? 'south');
  const [quantity, setQuantity] = useState('');
  const [calorific, setCalorific] = useState('');
  const [notice, setNotice] = useState('');
  const [valueSource, setValueSource] = useState('');
  const [evidenceName, setEvidenceName] = useState('');
  const [draft, setDraft] = useState<{ date: string; facility: DemoRecord['site']; quantity: string; calorific: string; valueSource: string } | null>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(draftKey) ?? 'null');
      if (!saved || typeof saved !== 'object' || typeof saved.quantity !== 'string') return null;
      return { date: typeof saved.date === 'string' ? saved.date : `${year}-01-08`,
        facility: standardLedgerSites.some(site => site.id === saved.facility) ? saved.facility : 'south', quantity: saved.quantity,
        calorific: typeof saved.calorific === 'string' ? saved.calorific : sampleCalorificValue,
        valueSource: typeof saved.valueSource === 'string' ? saved.valueSource : '' };
    }
    catch { return null; }
  });
  const quantityInput = useRef<HTMLInputElement>(null);
  const evidenceInput = useRef<HTMLInputElement>(null);
  const quantityValid = Number.isFinite(Number(quantity)) && Number(quantity) > 0;
  const effectiveCalorific = calorific === '' ? sampleCalorificValue : calorific;
  const calorificValid = Number.isFinite(Number(effectiveCalorific)) && Number(effectiveCalorific) > 0;
  const scale = Number(quantity) / Number(sampleQuantity) * (Number(effectiveCalorific) / Number(sampleCalorificValue));
  const valid = !blocked && date.startsWith(`${year}-`) && quantityValid && calorificValid && Number.isFinite(scale);
  const total = sampleGas.reduce((sum, gas) => sum + gas.amount, 0) * scale;
  const calorificChanged = calorificValid && calorific !== '' && Number(calorific) !== Number(sampleCalorificValue);

  const change = Number(effectiveCalorific) / Number(sampleCalorificValue) - 1;
  const impact = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 }).format(Math.abs(change));
  const defaultTotal = sampleGas.reduce((sum, gas) => sum + gas.amount, 0) * Number(quantity) / Number(sampleQuantity);
  const displayedImpact = defaultTotal > 0 && Number(defaultTotal.toFixed(3)) > 0 ?
    Math.abs(Number(total.toFixed(3)) / Number(defaultTotal.toFixed(3)) - 1) : Math.abs(change);
  const resultImpact = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 }).format(displayedImpact);
  const sourceRequired = calorificChanged && (!valueSource.trim() || !signed);

  return <section className="workspace-section record-entry" aria-label="Activity record entry">
    <header className="record-intro">
      <p className="record-context">FY {year}</p>
      <SelectField label="Reporting year" value={year} onChange={event => onYearChange(Number(event.target.value))}>
        {[2023, 2024, 2025, 2026].map(option => <option key={option} value={option}>FY {option}</option>)}
      </SelectField>
    </header>
      <form className="record-form record-layout" onSubmit={event => {
        event.preventDefault();
        if (!valid || sourceRequired || !evidenceName) return;
        const confirmation = calorificChanged ? { calorific: Number(effectiveCalorific), source: valueSource.trim(), confirmedBy: 'Demo reviewer', confirmedAt: new Date().toISOString() } : undefined;
        if (!onSubmit({ date, site: facility, tonnes: total, confirmation, evidence: true, evidenceName })) { setNotice('This quantity could not be added to the demo ledger.'); return; }
        setQuantity('');
        setCalorific('');
        setValueSource('');
        setEvidenceName('');
        if (evidenceInput.current) evidenceInput.current.value = '';
        setNotice('Demo record submitted for review.');
        quantityInput.current?.focus();
      }}>
        <div className="record-fields">
        <h2 className="record-section-heading">Activity details</h2>
        <fieldset>
          <legend>Where and when</legend>
          <div className="record-field-grid record-location-fields">
            <SelectField label="Facility" value={facility} onChange={event => setFacility(event.target.value as DemoRecord['site'])}>
              {[...standardLedgerSites].filter(site => facilities.includes(site.id)).sort((a, b) => a.name.localeCompare(b.name)).map(site => <option key={site.id} value={site.id}>{site.name} · {site.code} · {site.location}</option>)}
            </SelectField>
            <InputField label="Activity date" type="date" required min={`${year}-01-01`} max={`${year}-12-31`} value={date}
              state={!date || !date.startsWith(`${year}-`) ? 'invalid' : undefined}
              message={!date || !date.startsWith(`${year}-`) ? `Choose a date in FY ${year}.` : undefined}
              onChange={event => setDate(event.target.value)} />
            <p className="record-source-context"><strong>Emission source</strong><span>Stationary fuel · Boiler 2, coal fired</span></p>
          </div>
        </fieldset>
        <fieldset>
          <legend>How much</legend>
          <div className="record-field-grid record-quantity-fields">
            <InputField ref={quantityInput} label="Quantity" type="number" inputMode="decimal" step="any" value={quantity}
              state={quantity !== '' && !quantityValid ? 'invalid' : undefined}
              message={quantity !== '' && !quantityValid ? 'Enter a quantity greater than zero.' : undefined}
              onChange={event => { setQuantity(event.target.value); setNotice(''); }} />
            <label className="control">Unit<select aria-label="Activity quantity unit"><option>kg</option></select>
            </label>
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
          I confirm the entered value and its source as the demo reviewer.
        </label>}
        <label className="control">Supporting evidence <input ref={evidenceInput} type="file" accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx"
          onChange={event => { const file = event.currentTarget.files?.[0]; setEvidenceName(file?.name ?? ''); }} /></label>
        <p className="metadata">The demo records the selected filename and evidence status; it does not store or upload the file.</p>
        </div>

      <aside className="record-preview">
        <section className="result-panel" aria-labelledby="record-result-title">
          <h2 id="record-result-title">Estimated emissions</h2>
          <p className={`record-result-value${valid ? '' : ' record-result-pending'}`} aria-live="polite">
            {valid ? recordTonnes(total) : blocked ? 'Waiting for setup' : 'Enter quantity to estimate'}
          </p>
          {valid && <p className="metadata">tCO₂e · Scope 1</p>}
          {valid && <dl className="record-gas-list">{sampleGas.map(gas => <div key={gas.key}>
            <dt><span className="record-gas-dot" data-gas={gas.key} aria-hidden="true" />{gas.label}</dt>
            <dd>{valid ? recordTonnes(gas.amount * scale) : '—'}</dd>
          </div>)}</dl>}
          {valid && <Status tone="info">Illustrative demo estimate</Status>}
          <details className="record-provenance">
            <summary>Calculation provenance</summary>
            <dl>{['Applied factor and version', 'Verified calorific value', 'Resolved carbon origin', 'GWP set'].map(label =>
              <div key={label}><dt>{label}</dt><dd>Unavailable</dd></div>
            )}</dl>
          </details>
        </section>
        {blocked ? <div className="record-check" data-tone="error">
          {!sourceEnabled ? <><Status tone="error">Blocked · Source not enabled</Status><p>Ask a Tenant Admin to enable stationary fuel in Organisation setup before submitting this record.</p></> : <>
            <Status tone="error">Blocked · Missing emission factor</Status>
            <p>{missingFactorExample.source} has no sample factor for {missingFactorExample.period}. The library was pinned
              to {missingFactorExample.library} on {missingFactorExample.pinned}. {missingFactorExample.reason}</p>
            <Button variant="secondary" disabled={factorRequested} onClick={requestFactor}>
              {factorRequested ? 'Sample factor requested' : 'Request a factor'}
            </Button>
            {factorRequested && <ActionLink href="#factors">View factor request</ActionLink>}
          </>}
        </div> : <div className="record-check" data-tone={valid ? calorificChanged ? 'warning' : 'success' : 'error'}>
          <Status tone={valid ? calorificChanged ? 'warning' : 'success' : 'error'}>{valid ? calorificChanged ? 'Needs confirming' : 'Ready for review' : 'Check inputs'}</Status>
          {!valid && <p>Enter a positive quantity and calorific value, or leave calorific value blank for the sample default.</p>}
        </div>}
        {calorificChanged && <div className="record-check" data-tone="warning">
          <Status tone="warning">Calorific value changed</Status>
          <p>The entered value {effectiveCalorific} differs from the demo default of {sampleCalorificValue} by {impact}.
            {valid && <> The displayed result {change > 0 ? 'increases' : 'decreases'} by {resultImpact}.</>}
            {' '}Enter the value source and confirm before submitting.</p>
        </div>}
      </aside>
        <div className="record-actions">
          <div className="record-action-buttons">
            <Button type="submit" disabled={!valid || sourceRequired || !evidenceName}>
              {calorificChanged ? 'Confirm and submit record' : 'Submit for review'}
            </Button>
            <Button variant="secondary" onClick={() => {
              const snapshot = { date, facility, quantity, calorific, valueSource };
              setDraft(snapshot);
              try {
                sessionStorage.setItem(draftKey, JSON.stringify(snapshot));
                setNotice('Sample draft saved for this browser session.');
              } catch {
                setNotice('Draft saved on this page. Browser storage is unavailable.');
              }
            }}>Save as draft</Button>
            {draft && <Button variant="tertiary" onClick={() => {
              setQuantity(draft.quantity);
              setDate(draft.date);
              setFacility(draft.facility);
              setCalorific(draft.calorific);
              setValueSource(draft.valueSource);
              setSigned(false);
              setNotice('Draft restored.');
            }}>Restore draft</Button>}
          </div>
          <ActionLink href="#records">View activity records</ActionLink>
          <span className="metadata record-action-status" role="status">{notice}</span>
        </div>
      </form>
  </section>;
}
