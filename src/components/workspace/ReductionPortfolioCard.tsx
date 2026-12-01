import { useState } from 'react';
import { demoPortfolioForYear, type ProjectStatusId } from '../../data/reductionPortfolio';

const format = new Intl.NumberFormat('en').format;
const percentage = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 0 }).format;

export function ReductionPortfolioCard({ year }: { year: number }) {
  const [selected, setSelected] = useState<ProjectStatusId | null>(null);
  const [preview, setPreview] = useState<ProjectStatusId | null>(null);
  const statuses = demoPortfolioForYear(year);
  const totalProjects = statuses.reduce((sum, status) => sum + status.count, 0);
  const completedShare = (statuses.find(status => status.id === 'completed')?.count ?? 0) / totalProjects;
  const current = statuses.find(status => status.id === (preview ?? selected));
  const tickCount = 26;
  const statusTicks = statuses.flatMap(status =>
    Array.from({ length: Math.max(1, Math.round(status.count / totalProjects * tickCount)) }, () => status.id),
  ).slice(0, tickCount);

  return <article className="bento-card bento-share reduction-portfolio" aria-labelledby="reduction-portfolio-title">
    <header className="reduction-header">
      <h3 id="reduction-portfolio-title">Reduction Portfolio</h3>
      <span className="metadata">FY {year} demo projects</span>
    </header>
    <div className="reduction-forecast">
      <div className="reduction-total"><strong>{format(totalProjects)}</strong><span>Projects</span></div>
      <span className="reduction-forecast-caption">
        <span aria-hidden="true">●</span>{current
          ? `${current.name} · ${format(current.tonnage)} tCO₂e`
          : `${percentage(completedShare)} completed in this portfolio`}
      </span>
    </div>
    <div className="reduction-band-labels" aria-hidden="true">
      {statuses.map(status => <span key={status.id} data-status={status.id}>{percentage(status.count / totalProjects)}</span>)}
    </div>
    <div className="reduction-tickband" aria-hidden="true">
      {statusTicks.map((status, index) => <span key={`${status}-${index}`} data-status={status}
        data-muted={Boolean(current && current.id !== status)} />)}
    </div>
    <div className="reduction-statuses" aria-label="Project status breakdown">
      {statuses.map(status => <button key={status.id} type="button" data-status={status.id}
        aria-pressed={selected === status.id}
        aria-label={`${status.name} ${status.count} ${percentage(status.count / totalProjects)}, ${format(status.tonnage)} tonnes CO₂ equivalent`}
        onPointerEnter={() => setPreview(status.id)} onPointerLeave={() => setPreview(null)}
        onFocus={() => setPreview(status.id)} onBlur={() => setPreview(null)}
        onClick={() => setSelected(selected === status.id ? null : status.id)}
        onKeyDown={event => {
          if (event.key === 'Escape') { setSelected(null); setPreview(null); }
        }}>
        <span className="reduction-status-name"><span className="reduction-dot" aria-hidden="true" />{status.name}</span>
        <span className="reduction-status-values"><strong>{status.count}</strong><span>{percentage(status.count / totalProjects)}</span></span>
      </button>)}
    </div>
    <div className="reduction-progress" aria-live="polite">
      <span><span className="reduction-progress-icon" aria-hidden="true">✓</span> Portfolio progress</span>
      <strong>{percentage(completedShare)} <small>completed</small></strong>
    </div>
  </article>;
}
