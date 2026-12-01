import { useState, type CSSProperties } from 'react';
import type { YearEmissionsData } from '../../types';

const scopes = ['scope1', 'scope2', 'scope3'] as const;
const format = new Intl.NumberFormat('en', { maximumFractionDigits: 3 }).format;
const label = (scope: typeof scopes[number]) => `Scope ${scope.slice(-1)}`;

export function EmissionTimeline({ data }: { data: YearEmissionsData }) {
  const [pinned, setPinned] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const active = data.monthly.find(month => month.month === (hovered ?? pinned));
  const monthTotal = (month: YearEmissionsData['monthly'][number]) => month.total;
  const peak = Math.max(1, ...data.monthly.map(monthTotal));
  const magnitude = 10 ** Math.floor(Math.log10(peak / 5));
  const step = Math.ceil(peak / 5 / magnitude) * magnitude;
  const max = step * 5;
  return <section className="workspace-section emission-timeline analytics-panel-shell" aria-labelledby="timeline-title">
    <div className="analytics-panel">
      <div className="timeline-heading">
        <div><h2 id="timeline-title">Emission Timeline</h2><span className="metadata">tCO₂e</span></div>
        <ul className="timeline-legend" aria-label="Chart legend">
          {scopes.map(scope => <li key={scope}><span data-scope={scope} aria-hidden="true" />{label(scope)}</li>)}
        </ul>
      </div>
      <div className="timeline-scroll" role="region" aria-label="Monthly emissions chart in tonnes CO₂ equivalent" tabIndex={0}>
        <div className="timeline-plot" key={data.year} style={{ '--period-count': Math.max(1, data.monthly.length), '--period-width': data.monthly.length > 12 ? '48px' : '29px' } as CSSProperties}>
          <div className="timeline-axis" aria-hidden="true">{[5, 4, 3, 2, 1, 0].map(tick => <span key={tick}>{format(tick * step)}</span>)}</div>
          {data.monthly.map(month => <div className="timeline-month" key={month.month}>
            <button type="button" className="timeline-bar" aria-pressed={pinned === month.month}
              aria-label={`${month.month}: ${format(monthTotal(month))} tCO₂e. ${scopes.map(scope => `${label(scope)}: ${format(month[scope])}`).join(', ')}`}
              onPointerEnter={() => setHovered(month.month)} onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(month.month)} onBlur={() => setHovered(null)}
              onClick={() => setPinned(pinned === month.month ? null : month.month)}
              onKeyDown={event => {
                if (event.key === 'Escape') { setPinned(null); setHovered(null); }
              }}>
              <span className="timeline-stack" aria-hidden="true">
                {scopes.map(scope => <span key={scope} data-scope={scope} style={{ height: `${month[scope] / max * 100}%` }} />)}
              </span>
            </button>
            <span aria-hidden="true">{month.month}</span>
          </div>)}
        </div>
      </div>
      <p className="chart-value-readout metadata">{active ? `${active.month} · ${format(monthTotal(active))} tCO₂e · ${scopes.map(scope => `${label(scope)} ${format(active[scope])}`).join(' · ')}` : ''}</p>
      <details><summary>Chart data</summary><div className="table-scroll" role="region" aria-label="Timeline chart data" tabIndex={0}>
        <table><caption className="visually-hidden">Monthly timeline in tCO₂e</caption>
          <thead><tr><th scope="col">Month</th>{scopes.map(scope => <th key={scope} scope="col" className="numeric">{label(scope)}</th>)}<th scope="col" className="numeric">Total</th></tr></thead>
          <tbody>{data.monthly.map(month => <tr key={month.month}><th scope="row">{month.month}</th>
            {scopes.map(scope => <td key={scope} className="numeric">{format(month[scope])}</td>)}
            <td className="numeric">{format(monthTotal(month))}</td></tr>)}</tbody>
        </table>
      </div></details>
    </div>
  </section>;
}
