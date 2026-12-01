import { useRef, useState } from 'react';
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

export function AddRecord({ year, onSubmit }: { year: number; onSubmit: (tonnes: number) => boolean }) {
  const [quantity, setQuantity] = useState(sampleQuantity);
  const [calorific, setCalorific] = useState(sampleCalorificValue);
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState<{ quantity: string; calorific: string } | null>(null);
  const quantityInput = useRef<HTMLInputElement>(null);
  const quantityValid = Number.isFinite(Number(quantity)) && Number(quantity) > 0;
  const effectiveCalorific = calorific === '' ? sampleCalorificValue : calorific;
  const calorificValid = Number.isFinite(Number(effectiveCalorific)) && Number(effectiveCalorific) > 0;
  const scale = Number(quantity) / Number(sampleQuantity) * (Number(effectiveCalorific) / Number(sampleCalorificValue));
  const valid = quantityValid && calorificValid && Number.isFinite(scale);
  const total = sampleGas.reduce((sum, gas) => sum + gas.amount, 0) * scale;
  const calorificChanged = calorificValid && calorific !== '' && Number(calorific) !== Number(sampleCalorificValue);

  return <section className="workspace-section record-entry" aria-label="Activity record preview">
    <div className="record-intro">
      <p>Tuticorin Plant 1 · January {year}</p>
      <span className="metadata">Demo record preview. Changes update the result as you type.</span>
    </div>
    <div className="record-layout">
      <form className="record-form" onSubmit={event => {
        event.preventDefault();
        if (!valid) return;
        if (!onSubmit(total)) { setNotice('This quantity could not be added to the demo ledger.'); return; }
        setQuantity('');
        setCalorific('');
        setNotice('Demo record submitted for review.');
        quantityInput.current?.focus();
      }}>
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
              onChange={event => { setCalorific(event.target.value); setNotice(''); }} />
          </div>
        </fieldset>
        <div className="record-actions">
          <div className="record-action-buttons">
            <Button type="submit" disabled={!valid}>Submit and add the next</Button>
            <Button variant="secondary" onClick={() => {
              setDraft({ quantity, calorific });
              setNotice('Draft saved on this page.');
            }}>Save as draft</Button>
            {draft && <Button variant="tertiary" onClick={() => {
              setQuantity(draft.quantity);
              setCalorific(draft.calorific);
              setNotice('Draft restored.');
            }}>Restore draft</Button>}
          </div>
          <ActionLink href="#records">View activity records</ActionLink>
          <span className="metadata record-action-status" role="status">{notice}</span>
        </div>
      </form>

      <aside className="record-preview">
        <section className="result-panel" aria-labelledby="record-result-title">
          <h2 id="record-result-title">Sample record will produce</h2>
          <p className="record-result-value" aria-live="polite">{valid ? recordTonnes(total) : '—'}</p>
          <p className="metadata">tCO₂e · Scope 1</p>
          <dl className="record-gas-list">{sampleGas.map(gas => <div key={gas.key}>
            <dt><span className="record-gas-dot" data-gas={gas.key} aria-hidden="true" />{gas.label}</dt>
            <dd>{valid ? recordTonnes(gas.amount * scale) : '—'}</dd>
          </div>)}</dl>
          <p className="metadata">Illustrative scaling from the supplied example. A verified result requires the calculation service.</p>
          <details className="record-provenance">
            <summary>Calculation provenance</summary>
            <dl>{['Applied factor and version', 'Verified calorific value', 'Resolved carbon origin', 'GWP set'].map(label =>
              <div key={label}><dt>{label}</dt><dd>Unavailable</dd></div>
            )}</dl>
          </details>
        </section>
        <div className="record-check" data-tone={valid ? 'success' : 'error'}>
          <Status tone={valid ? 'success' : 'error'}>{valid ? 'Sample checks passed' : 'Check your sample inputs'}</Status>
          <p>{valid ? 'The source uses kilograms, and quantity and calorific value are positive.' : 'Enter a positive quantity and calorific value, or leave calorific value blank for the sample default.'}</p>
        </div>
        {calorificChanged && <div className="record-check" data-tone="warning">
          <Status tone="warning">Calorific value changed</Status>
          <p>Confirm its source before submitting a real activity record.</p>
        </div>}
      </aside>
    </div>
  </section>;
}
