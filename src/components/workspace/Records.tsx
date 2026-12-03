import { useRef, useState } from 'react';
import type { DemoRecord } from '../../data/demoLedger';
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

export function AddRecord({ year, factorAvailable, factorRequested, requestFactor, onSubmit }: {
  year: number; factorAvailable: boolean; factorRequested: boolean; requestFactor: () => void; onSubmit: (tonnes: number, confirmation?: NonNullable<DemoRecord['confirmation']>) => boolean }) {
  const [example, setExample] = useState('valid');
  const [signed, setSigned] = useState(false);
  const blocked = example === 'missing-factor' && !factorAvailable;
  const draftKey = `tula-approval-draft-${year}`;
  const [quantity, setQuantity] = useState(sampleQuantity);
  const [calorific, setCalorific] = useState(sampleCalorificValue);
  const [notice, setNotice] = useState('');
  const [valueSource, setValueSource] = useState('');
  const [draft, setDraft] = useState<{ quantity: string; calorific: string; valueSource: string; example: string } | null>(() => {
    try { return JSON.parse(sessionStorage.getItem(draftKey) ?? 'null'); }
    catch { return null; }
  });
  const quantityInput = useRef<HTMLInputElement>(null);
  const quantityValid = Number.isFinite(Number(quantity)) && Number(quantity) > 0;
  const effectiveCalorific = calorific === '' ? sampleCalorificValue : calorific;
  const calorificValid = Number.isFinite(Number(effectiveCalorific)) && Number(effectiveCalorific) > 0;
  const scale = Number(quantity) / Number(sampleQuantity) * (Number(effectiveCalorific) / Number(sampleCalorificValue));
  const valid = !blocked && quantityValid && calorificValid && Number.isFinite(scale);
  const total = sampleGas.reduce((sum, gas) => sum + gas.amount, 0) * scale;
  const calorificChanged = calorificValid && calorific !== '' && Number(calorific) !== Number(sampleCalorificValue);

  const change = Number(effectiveCalorific) / Number(sampleCalorificValue) - 1;
  const impact = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 }).format(Math.abs(change));
  const defaultTotal = sampleGas.reduce((sum, gas) => sum + gas.amount, 0) * Number(quantity) / Number(sampleQuantity);
  const displayedImpact = defaultTotal > 0 && Number(defaultTotal.toFixed(3)) > 0 ?
    Math.abs(Number(total.toFixed(3)) / Number(defaultTotal.toFixed(3)) - 1) : Math.abs(change);
  const resultImpact = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 1 }).format(displayedImpact);
  const sourceRequired = calorificChanged && (!valueSource.trim() || !signed);

  return <section className="workspace-section record-entry" aria-label="Activity record preview">
    <div className="record-intro">
      <p>Tuticorin Plant 1 · {example === 'missing-factor' ? 'September 2024 fixture' : `January ${year}`}</p>
      <SelectField label="Sample result state" value={example} onChange={event => {
        const next = event.target.value;
        setExample(next);
        setCalorific(next === 'confirm' ? '0.0299' : sampleCalorificValue);
        setValueSource('');
        setSigned(false);
        setNotice('');
      }}>
        <option value="valid">Valid calculation</option>
        <option value="confirm">Needs confirmation</option>
        <option value="missing-factor">Missing factor</option>
      </SelectField>
      <span className="metadata">Demo record preview. Changes update the result as you type.</span>
    </div>
      <form className="record-form record-layout" onSubmit={event => {
        event.preventDefault();
        if (!valid || sourceRequired) return;
        const confirmation = calorificChanged ? { calorific: Number(effectiveCalorific), source: valueSource.trim(), confirmedBy: 'Demo reviewer', confirmedAt: new Date().toISOString() } : undefined;
        if (!onSubmit(total, confirmation)) { setNotice('This quantity could not be added to the demo ledger.'); return; }
        setQuantity('');
        setCalorific('');
        setValueSource('');
        setNotice('Demo record submitted for review.');
        quantityInput.current?.focus();
      }}>
        <div className="record-fields">
        <fieldset>
          <legend>What and where</legend>
          <div className="record-field-grid record-location-fields">
            <SelectField label="Facility"><option>Tuticorin Plant 1</option></SelectField>
            <SelectField label="Emission source"><option>Boiler 2 — coal fired</option></SelectField>
          </div>
        </fieldset>
        <fieldset>
          <legend>How much</legend>
          <div className="record-field-grid record-quantity-fields">
            <InputField ref={quantityInput} label="Quantity" type="number" inputMode="decimal" step="any" value={quantity}
              state={quantity !== '' && !quantityValid ? 'invalid' : undefined}
              message={quantity !== '' && !quantityValid ? 'Enter a quantity greater than zero.' : undefined}
              onChange={event => { setQuantity(event.target.value); setNotice(''); }} />
            <label className="control">Unit<select aria-describedby="sample-unit"><option>kg</option></select>
              <span className="control-message" id="sample-unit">Mass unit for this coal example.</span>
            </label>
            <InputField label="Net calorific value" type="number" inputMode="decimal" step="any" value={calorific}
              state={!calorificValid ? 'invalid' : undefined}
              message={calorificValid ? 'Leave blank to use the sample default, 0.0280.' : 'Enter a value greater than zero.'}
              onChange={event => { setCalorific(event.target.value); setSigned(false); setNotice(''); }} />
          </div>
        </fieldset>
        {calorificChanged && <InputField label="Source of entered calorific value" value={valueSource} required maxLength={160}
          onChange={event => { setValueSource(event.target.value); setSigned(false); }} />}
        {calorificChanged && <label className="record-confirmation">
          <input type="checkbox" checked={signed} onChange={event => setSigned(event.target.checked)} />
          I confirm the entered value and its source as the demo reviewer.
        </label>}
        </div>

      <aside className="record-preview">
        <section className="result-panel" aria-labelledby="record-result-title">
          <h2 id="record-result-title">Sample record will produce</h2>
          <p className="record-result-value" aria-live="polite">{valid ? recordTonnes(total) : 'No figure yet'}</p>
          {valid && <p className="metadata">tCO₂e · Scope 1</p>}
          {valid && <dl className="record-gas-list">{sampleGas.map(gas => <div key={gas.key}>
            <dt><span className="record-gas-dot" data-gas={gas.key} aria-hidden="true" />{gas.label}</dt>
            <dd>{valid ? recordTonnes(gas.amount * scale) : '—'}</dd>
          </div>)}</dl>}
          <p className="metadata">Illustrative scaling from the supplied example. A verified result requires the calculation service.</p>
          <details className="record-provenance">
            <summary>Calculation provenance</summary>
            <dl>{['Applied factor and version', 'Verified calorific value', 'Resolved carbon origin', 'GWP set'].map(label =>
              <div key={label}><dt>{label}</dt><dd>Unavailable</dd></div>
            )}</dl>
          </details>
        </section>
        {blocked ? <div className="record-check" data-tone="error">
          <Status tone="error">Blocked · Missing emission factor</Status>
          <p>{missingFactorExample.source} has no sample factor for {missingFactorExample.period}. The library was pinned
            to {missingFactorExample.library} on {missingFactorExample.pinned}. {missingFactorExample.reason}</p>
          <Button variant="secondary" disabled={factorRequested} onClick={requestFactor}>
            {factorRequested ? 'Sample factor requested' : 'Request a factor'}
          </Button>
          {factorRequested && <ActionLink href="#factors">View factor request</ActionLink>}
        </div> : <div className="record-check" data-tone={valid ? calorificChanged ? 'warning' : 'success' : 'error'}>
          <Status tone={valid ? calorificChanged ? 'warning' : 'success' : 'error'}>{valid ? calorificChanged ? 'Needs confirming' : 'Four sample checks passed' : 'Check your sample inputs'}</Status>
          <p>{valid ? 'The source, mass unit, quantity and calorific value passed the sample checks.' : 'Enter a positive quantity and calorific value, or leave calorific value blank for the sample default.'}</p>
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
            <Button type="submit" disabled={!valid || sourceRequired}>
              {calorificChanged ? 'Confirm and submit demo record' : 'Submit and add the next'}
            </Button>
            <Button variant="secondary" onClick={() => {
              const snapshot = { quantity, calorific, valueSource, example };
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
              setCalorific(draft.calorific);
              setValueSource(draft.valueSource);
              setExample(draft.example);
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
