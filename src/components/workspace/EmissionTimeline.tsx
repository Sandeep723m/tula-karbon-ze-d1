import { useState } from 'react';
import type { YearEmissionsData } from '../../types';
import { SelectField } from './Controls';

const scopes = ['scope1', 'scope2', 'scope3'] as const;
const format = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format;
const label = (scope: typeof scopes[number]) => `Scope ${scope.slice(-1)}`;

export function EmissionTimeline({ data }: { data: YearEmissionsData }) {
  const [filter, setFilter] = useState<'all' | typeof scopes[number]>('all');
  const [pinned, setPinned] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const selected = filter === 'all' ? scopes : [filter];
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const monthTotal = (month: YearEmissionsData['monthly'][number]) => sum(selected.map(scope => month[scope]));
  const totals = selected.map(scope => ({ scope, amount: sum(data.monthly.map(month => month[scope])) }));
  const peak = Math.max(1, ...data.monthly.map(monthTotal));
  const magnitude = 10 ** Math.floor(Math.log10(peak / 5));
  const step = Math.ceil(peak / 5 / magnitude) * magnitude;
  const max = step * 5;
  const categories = [...data.topSources].filter(source => filter === 'all' || source.primaryScope === label(filter))
    .sort((a, b) => b.emissions - a.emissions).slice(0, 3);

  return <section className="workspace-section emission-timeline analytics-panel-shell" aria-labelledby="timeline-title">
    <div className="analytics-panel">
      <div className="timeline-heading">
        <h2 id="timeline-title">Emission Timeline</h2>
        <SelectField label="Timeline scope" value={filter} onChange={event => {
          setFilter(event.target.value as typeof filter);
          setPinned(null);
          setDismissed(null);
        }}>
          <option value="all">All scopes</option>
          {scopes.map(scope => <option key={scope} value={scope}>{label(scope)}</option>)}
        </SelectField>
      </div>
      <div className="timeline-layout">
        <div>
          <ul className="timeline-legend" aria-label="Chart legend">
            {selected.map(scope => <li key={scope}><span data-scope={scope} aria-hidden="true" />{label(scope)}</li>)}
          </ul>
          <div className="timeline-scroll" role="region" aria-label="Monthly emissions chart in tonnes CO₂ equivalent" tabIndex={0}>
            <div className="timeline-plot" key={`${data.year}-${filter}`}>
              <div className="timeline-axis" aria-hidden="true">{[5, 4, 3, 2, 1, 0].map(tick => <span key={tick}>{format(tick * step)}</span>)}</div>
              {data.monthly.map(month => <div className="timeline-month" key={month.month}>
                <button type="button" className="timeline-bar" aria-pressed={pinned === month.month}
                  aria-label={`${month.month} ${data.year}: ${format(monthTotal(month))} tCO₂e. ${selected.map(scope => `${label(scope)}: ${format(month[scope])}`).join(', ')}`}
                  data-dismissed={dismissed === month.month}
                  onPointerEnter={() => setDismissed(null)} onFocus={() => setDismissed(null)}
                  onClick={() => {
                    setDismissed(pinned === month.month ? month.month : null);
                    setPinned(pinned === month.month ? null : month.month);
                  }}
                  onKeyDown={event => {
                    if (event.key === 'Escape') { setPinned(null); setDismissed(month.month); }
                  }}>
                  <span className="timeline-stack" aria-hidden="true">
                    {selected.map(scope => <span key={scope} data-scope={scope} style={{ height: `${month[scope] / max * 100}%` }} />)}
                  </span>
                  <span className="timeline-tooltip" aria-hidden="true">
                    <strong>{month.month} {data.year} · {format(monthTotal(month))} tCO₂e</strong>
                    {selected.map(scope => <span key={scope}>{label(scope)} <b>{format(month[scope])}</b></span>)}
                  </span>
                </button>
                <span aria-hidden="true">{month.month} ’{String(data.year).slice(-2)}</span>
              </div>)}
            </div>
          </div>
          <p className="timeline-note">Monthly sample inventory · tCO₂e</p>
        </div>
        <aside className="timeline-insights" aria-labelledby="timeline-insights-title">
          <h3 id="timeline-insights-title">Emission Insights</h3>
          <div className="timeline-totals">
            <dl>{totals.map(({ scope, amount }) => <div key={scope}><dt>{label(scope)}</dt><dd>{format(amount)} tCO₂e</dd></div>)}</dl>
            <p className="timeline-total"><strong>{format(sum(totals.map(item => item.amount)))}</strong><span>tCO₂e</span></p>
          </div>
          <h3 className="timeline-category-title">Top Emission Categories</h3>
          {categories.length ? <table className="timeline-categories">
            <thead><tr><th scope="col">Category name</th><th scope="col" className="numeric">Inventory share</th></tr></thead>
            <tbody>{categories.map(source => <tr key={source.id}><th scope="row">{source.name}</th><td className="numeric">{format(source.percentage)}%</td></tr>)}</tbody>
          </table> : <p>No source categories in this sample.</p>}
        </aside>
      </div>
    </div>
  </section>;
}
