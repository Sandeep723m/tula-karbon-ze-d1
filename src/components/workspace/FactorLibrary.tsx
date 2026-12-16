import { useMemo, useState, type FormEvent } from 'react';
import { ledgerSources } from '../../data/demoLedger';
import { Button, SelectField, Status } from './Controls';

type Props = {
  factorAvailable: boolean;
  factorRequested: boolean;
  restoreFactor: () => void;
  scenario: string;
  canPublish: boolean;
};

const categories = [
  ['All', 256], ['Electricity', 3], ['Stationary fuels', 157], ['Mobile fuels', 35],
  ['Refrigerants & gases', 28], ['Process', 28], ['GWP (CH₄, N₂O)', 5], ['Steam & captured CO₂', null],
] as const;
type Tab = 'factors' | 'fuel' | 'updates';

export function FactorLibrary({ factorAvailable, factorRequested, restoreFactor, scenario, canPublish }: Props) {
  const [tab, setTab] = useState<Tab>('factors');
  const [kind, setKind] = useState('All');
  const [search, setSearch] = useState('');
  const [library, setLibrary] = useState('Platform and organisation');
  const [status, setStatus] = useState('Any status');
  const [form, setForm] = useState<'lab' | 'unit' | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const visibleSources = useMemo(() => ledgerSources.filter(source => {
    const q = `${source.factor} ${source.name} ${source.origin}`.toLowerCase().includes(search.toLowerCase());
    const selectedKind = kind === 'All' || (kind === 'Electricity' && source.id === 'grid') ||
      (kind === 'Stationary fuels' && ['fuel', 'heat'].includes(source.id)) ||
      (kind === 'Mobile fuels' && source.id === 'fleet');
    const selectedLibrary = library !== 'Platform';
    const selectedStatus = status === 'Any status' || (status === (factorAvailable ? 'Approved' : 'Pending review'));
    return q && selectedKind && selectedLibrary && selectedStatus;
  }), [search, kind, library, status, factorAvailable]);

  const submitLocal = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = tab === 'fuel'
      ? `${String(data.get('fuel') ?? '')} · ${String(data.get('month') ?? '')} · ${String(data.get('value') ?? '')}`
      : `Unit request: ${String(data.get('value') ?? '')} · ${String(data.get('purpose') ?? '')}`;
    setSaved(previous => [...previous, value]);
    setForm(null);
    setSubmitted(true);
  };

  return <section className="reporting-card factor-library">
    <div className="factor-tabs" role="tablist" aria-label="Factors and fuel data">
      {([['factors', 'Emission factors'], ['fuel', 'Fuel lab values (monthly)'], ['updates', 'Library updates & unit requests']] as const).map(([id, label]) =>
        <button key={id} type="button" role="tab" aria-selected={tab === id} className="factor-tab" onClick={() => { setTab(id); setForm(null); setSubmitted(false); }}>{label}</button>)}
    </div>

    {tab === 'factors' && <>
      <div className="factor-note">Standard factors come from published sources and cannot be changed. Organisation factors are used after reviewer approval.</div>
      <div className="factor-toolbar">
        <label className="control factor-search"><span>Search factors</span><input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Name or factor code" /></label>
        <SelectField label="Library" value={library} onChange={event => setLibrary(event.target.value)}><option>Platform and organisation</option><option>Platform</option><option>Organisation</option></SelectField>
        <SelectField label="Status" value={status} onChange={event => setStatus(event.target.value)}><option>Any status</option><option>Approved</option><option>Pending review</option></SelectField>
      </div>
      <div className="factor-kinds" role="tablist" aria-label="Factor category">
        {categories.map(([name, count]) => <button type="button" key={name} className="factor-kind" aria-pressed={kind === name} onClick={() => setKind(name)}>{name}{count !== null && <span>{count}</span>}</button>)}
      </div>
      <div className="factor-summary"><strong>{search ? `${visibleSources.length} matching workspace references` : '256 factors in the source library'}</strong><span>Showing local demo references below ({visibleSources.length})</span></div>
      {!factorAvailable && <Status tone="warning">{scenario === 'day-one' ? 'Factor library not pinned' : 'Missing sample factor for Boiler 2'}</Status>}
      {factorRequested && !factorAvailable && <p><Button variant="secondary" disabled={!canPublish} onClick={restoreFactor}>Publish sample factor</Button></p>}
      {factorAvailable && <Status tone="success">Sample Boiler 2 factor available</Status>}
      {visibleSources.length ? <div className="table-scroll" role="region" aria-label="Local factor references" tabIndex={0}><table><thead><tr><th scope="col">Factor / activity</th><th scope="col">Library</th><th scope="col">Region</th><th scope="col">Value</th><th scope="col">Unit</th><th scope="col">Valid</th><th scope="col">Source</th><th scope="col">Status</th></tr></thead>
        <tbody>{visibleSources.map(source => <tr key={source.id}><th scope="row"><code>{source.factor}</code><br />{source.name}</th><td>Organisation</td><td>India</td><td>—</td><td>—</td><td>FY 2025–26</td><td>{source.origin}</td><td><Status tone={factorAvailable ? 'success' : 'warning'}>{factorAvailable ? 'Verified demo' : 'Pinned demo'}</Status></td></tr>)}</tbody></table></div> : <div className="table-empty-state"><strong>No workspace references match these filters</strong><p>Change the category, library, status, or search.</p><Button variant="secondary" onClick={() => { setSearch(''); setKind('All'); setLibrary('Platform and organisation'); setStatus('Any status'); }}>Clear filters</Button></div>}
      <p className="factor-footnote">The source catalog has 256 entries. This local workspace includes {ledgerSources.length} demo references; source values are not fabricated.</p>
    </>}

    {tab === 'fuel' && <>
      <div className="section-card-heading"><h2>Monthly fuel lab values</h2><Button onClick={() => { setForm(form === 'lab' ? null : 'lab'); setSubmitted(false); }}>Add monthly values</Button></div>
      <p>Approved monthly results replace the standard values for matching records. Record values take priority; records spanning multiple months use the standard default.</p>
      {form === 'lab' && <form className="factor-inline-form" onSubmit={submitLocal}><SelectField label="Fuel" name="fuel" required><option value="">Choose fuel</option>{ledgerSources.filter(source => source.scope === 'scope1').map(source => <option key={source.id}>{source.name}</option>)}</SelectField>
        <label className="control"><span>Month</span><input name="month" type="month" required /></label><label className="control"><span>Lab value</span><input name="value" type="number" step="any" min="0" required /></label>
        <div className="factor-form-actions"><Button type="submit">Save demo value</Button><Button variant="tertiary" onClick={() => setForm(null)}>Cancel</Button></div></form>}
      {submitted && <Status tone="success">Saved for this session</Status>}
      {saved.length ? <div className="table-scroll"><table><thead><tr><th>Value</th><th>Status</th></tr></thead><tbody>{saved.map((value, index) => <tr key={`${value}-${index}`}><td>{value}</td><td>Pending review</td></tr>)}</tbody></table></div> : <div className="table-empty-state"><strong>No laboratory values yet</strong><p>Until approved lab values are available, calculations use the standard defaults and request confirmation when needed.</p><Button variant="secondary" onClick={() => setForm('lab')}>Add monthly values</Button></div>}
    </>}

    {tab === 'updates' && <>
      <h2>Library updates & unit requests</h2>
      <p>New editions apply to future calculations. Existing results retain the factor version used when calculated.</p>
      <div className="factor-update-grid"><section><h3>Platform library updates</h3><p>No platform library changes yet.</p></section><section><div className="section-card-heading"><h3>Your unit requests</h3><Button variant="secondary" onClick={() => { setForm(form === 'unit' ? null : 'unit'); setSubmitted(false); }}>Request a unit</Button></div>
        {form === 'unit' && <form className="factor-inline-form" onSubmit={submitLocal}><label className="control"><span>Unit</span><input name="value" placeholder="e.g. kg / L" required /></label><label className="control"><span>Used for</span><input name="purpose" placeholder="Fuel or activity" required /></label><div className="factor-form-actions"><Button type="submit">Submit request</Button><Button variant="tertiary" onClick={() => setForm(null)}>Cancel</Button></div></form>}
        {submitted && <Status tone="success">Request saved for this session</Status>}{saved.length ? <p>{saved.length} request(s) saved in this session.</p> : <p>Can't find the unit you need? Request it here. No unit requests yet.</p>}</section></div>
    </>}
  </section>;
}
