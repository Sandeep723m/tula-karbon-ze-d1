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

export function AddRecord({ year, factorAvailable, onSubmit, sourceEnabled = true, facilities = standardLedgerSites.map(site => site.id) }: {
  year: number; factorAvailable: boolean;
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

  const sourceRequired = calorificChanged && (!valueSource.trim() || !signed);

  return <section className="workspace-section record-entry" aria-label="Activity record entry">
      <form className="record-form record-layout" onSubmit={event => {
        event.preventDefault();
        if (!valid || sourceRequired || !evidenceName) return;
        const confirmation = calorificChanged ? { calorific: Number(effectiveCalorific), source: valueSource.trim(), confirmedBy: 'Record submitter', confirmedAt: new Date().toISOString() } : undefined;
        if (!onSubmit({ date, site: facility, tonnes: total, confirmation, evidence: true, evidenceName })) { setNotice('This quantity could not be added to the demo ledger.'); return; }
        setQuantity('');
        setCalorific('');
        setValueSource('');
        setEvidenceName('');
        if (evidenceInput.current) evidenceInput.current.value = '';
        setNotice('Demo record submitted for review.');
        quantityInput.current?.focus();
      }}>
        {blocked && <div className="record-factor-alert" role="status">
          <Status tone="error">{!sourceEnabled ? 'Activity source is not enabled' : 'Emission factor unavailable'}</Status>
          <p>{!sourceEnabled ? 'A Tenant Admin must enable stationary fuel in Organisation setup before this record can be submitted.' : `${missingFactorExample.source} has no sample factor for ${missingFactorExample.period}. ${missingFactorExample.reason}`}</p>
        </div>}
        <header className="record-form-heading"><div><h2>Activity details</h2></div><Status tone={blocked ? 'error' : valid && evidenceName && !sourceRequired ? 'success' : sourceRequired ? 'warning' : 'info'}>{blocked ? 'Submission blocked' : valid && evidenceName && !sourceRequired ? 'Ready to submit' : sourceRequired ? 'Confirm changed value' : 'In progress'}</Status></header>
        <div className="record-fields">
        <fieldset>
          <legend>Where and when</legend>
          <div className="record-field-grid record-location-fields">
            <SelectField label="Facility" value={facility} onChange={event => setFacility(event.target.value as DemoRecord['site'])}>
              {[...standardLedgerSites].filter(site => facilities.includes(site.id)).sort((a, b) => a.name.localeCompare(b.name)).map(site => <option key={site.id} value={site.id}>{site.name} · {site.code} · {site.location}</option>)}
            </SelectField>
            <InputField label="Activity date *" type="date" required min={`${year}-01-01`} max={`${year}-12-31`} value={date}
              state={!date || !date.startsWith(`${year}-`) ? 'invalid' : undefined}
              message={!date || !date.startsWith(`${year}-`) ? `Choose a date in FY ${year}.` : undefined}
              onChange={event => setDate(event.target.value)} />
            <p className="record-source-context"><strong>Emission source</strong><span>Stationary fuel · Boiler 2, coal fired</span></p>
          </div>
        </fieldset>
        <fieldset>
          <legend>How much</legend>
          <div className="record-field-grid record-quantity-fields">
            <InputField ref={quantityInput} label="Quantity *" type="number" inputMode="decimal" min="0.000001" required step="any" value={quantity}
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
          I confirm the entered value and its source.
        </label>}
        {calorificChanged && <p className="record-calorific-note">Changed value: provide its source and confirm before submitting.</p>}
        <label className="control">Supporting evidence * <input ref={evidenceInput} type="file" required accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx"
          onChange={event => { const file = event.currentTarget.files?.[0]; setEvidenceName(file?.name ?? ''); }} /></label>
        <p className="metadata">Demo only: filename and evidence status are saved; the file is not uploaded.</p>
        </div>
      {!blocked && <div className="record-estimate-inline" aria-live="polite"><div><span>Estimated emissions</span><strong>{valid ? recordTonnes(total) : '—'}</strong><small>tCO₂e · Scope 1</small></div>{valid && <p>Demo estimate · submitted records go to review.</p>}</div>}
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
