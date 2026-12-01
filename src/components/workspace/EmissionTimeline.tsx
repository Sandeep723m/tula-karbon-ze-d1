import { useState } from 'react';
import type { YearEmissionsData } from '../../types';

const scopes = ['scope1', 'scope2', 'scope3'] as const;
const format = new Intl.NumberFormat('en', { maximumFractionDigits: 1 }).format;
const label = (scope: typeof scopes[number]) => `Scope ${scope.slice(-1)}`;

export function EmissionTimeline({ data }: { data: YearEmissionsData }) {
  const [pinned, setPinned] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const monthTotal = (month: YearEmissionsData['monthly'][number]) => sum(scopes.map(scope => month[scope]));
  const peak = Math.max(1, ...data.monthly.map(monthTotal));
  const magnitude = 10 ** Math.floor(Math.log10(peak / 5));
  const step = Math.ceil(peak / 5 / magnitude) * magnitude;
  const max = step * 5;
  return <section className="workspace-section emission-timeline analytics-panel-shell" aria-labelledby="timeline-title">
    <div className="analytics-panel">
      <div className="timeline-heading">
        <div><h2 id="timeline-title">Emission Timeline</h2><span className="metadata">{data.year} · tCO₂e</span></div>
        <ul className="timeline-legend" aria-label="Chart legend">
          {scopes.map(scope => <li key={scope}><span data-scope={scope} aria-hidden="true" />{label(scope)}</li>)}
        </ul>
      </div>
      <div className="timeline-scroll" role="region" aria-label="Monthly emissions chart in tonnes CO₂ equivalent" tabIndex={0}>
        <div className="timeline-plot" key={data.year}>
          <div className="timeline-axis" aria-hidden="true">{[5, 4, 3, 2, 1, 0].map(tick => <span key={tick}>{format(tick * step)}</span>)}</div>
          {data.monthly.map(month => <div className="timeline-month" key={month.month}>
            <button type="button" className="timeline-bar" aria-pressed={pinned === month.month}
              aria-label={`${month.month} ${data.year}: ${format(monthTotal(month))} tCO₂e. ${scopes.map(scope => `${label(scope)}: ${format(month[scope])}`).join(', ')}`}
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
                {scopes.map(scope => <span key={scope} data-scope={scope} style={{ height: `${month[scope] / max * 100}%` }} />)}
              </span>
              <span className="timeline-tooltip" aria-hidden="true">
                <strong>{month.month} {data.year} · {format(monthTotal(month))} tCO₂e</strong>
                {scopes.map(scope => <span key={scope}>{label(scope)} <b>{format(month[scope])}</b></span>)}
              </span>
            </button>
            <span aria-hidden="true">{month.month}</span>
          </div>)}
        </div>
      </div>
    </div>
  </section>;
}
