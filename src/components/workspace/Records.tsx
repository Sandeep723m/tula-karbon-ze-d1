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

export function AddRecord() {
  return <>
    <section className="workspace-section">
      <h2>Calculation result unavailable</h2>
      <p id="record-service">Record entry requires a connection to the validated calculation and activity-record services.</p>
      <div className="record-layout">
        <fieldset disabled aria-describedby="record-service">
          <legend>Activity details</legend>
          <div className="record-field-group">
            <h3>What and where</h3>
            <SelectField label="Facility"><option>Facilities unavailable</option></SelectField>
            <SelectField label="Emission source"><option>Sources unavailable</option></SelectField>
            <InputField label="Activity date" type="date" />
          </div>
          <div className="record-field-group">
            <h3>How much</h3>
            <InputField label="Quantity" type="number" />
            <SelectField label="Unit"><option>Units unavailable</option></SelectField>
            <InputField label="Net calorific value" type="number" step="any" />
          </div>
          <InputField label="Supporting evidence" type="file" />
          <Button variant="secondary">Save draft</Button>
        </fieldset>
        <section className="result-panel" aria-labelledby="record-provenance">
          <h3 id="record-provenance">Result provenance</h3>
          <dl>{['Fossil CO₂', 'CH₄', 'N₂O', 'Biogenic CO₂ memo item', 'Applied factor and version', 'Library factor', 'Calorific value', 'Resolved carbon origin', 'GWP set'].map(label =>
            <div key={label}><dt>{label}</dt><dd>Unavailable</dd></div>
          )}</dl>
        </section>
      </div>
    </section>
    <ActionLink href="#records">View activity records</ActionLink>
  </>;
}
