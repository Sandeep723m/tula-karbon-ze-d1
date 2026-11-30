import { useState, type CSSProperties } from 'react';
import { projectStatusData, type ProjectStatusId } from '../../data/reductionPortfolio';

const totalProjects = projectStatusData.reduce((sum, status) => sum + status.count, 0);
const format = new Intl.NumberFormat('en').format;

export function ReductionPortfolioCard() {
  const [selected, setSelected] = useState<ProjectStatusId | null>(null);
  const [preview, setPreview] = useState<ProjectStatusId | null>(null);
  const current = projectStatusData.find(status => status.id === (preview ?? selected));

  return <article className="bento-card bento-share reduction-portfolio">
    <h3>Reduction Portfolio</h3>
    <p className="reduction-headline"><strong>{format(current?.count ?? totalProjects)}</strong> {current ? current.name : 'projects'}</p>
    <div className="reduction-stack" aria-hidden="true">
      {projectStatusData.map(status => <span key={status.id} data-status={status.id}
        data-muted={Boolean(current && current.id !== status.id)}
        style={{ '--project-share': status.count } as CSSProperties} />)}
    </div>
    <div className="reduction-statuses">
      {projectStatusData.map(status => <button key={status.id} type="button" data-status={status.id}
        aria-pressed={selected === status.id}
        aria-label={`${status.name} ${status.count} projects, ${format(status.tonnage)} tonnes CO₂ equivalent`}
        onPointerEnter={() => setPreview(status.id)} onPointerLeave={() => setPreview(null)}
        onFocus={() => setPreview(status.id)} onBlur={() => setPreview(null)}
        onClick={() => setSelected(selected === status.id ? null : status.id)}
        onKeyDown={event => {
          if (event.key === 'Escape') { setSelected(null); setPreview(null); }
        }}>
        <span className="reduction-dot" aria-hidden="true" />{status.name}{' '}<strong>{status.count}</strong>
      </button>)}
    </div>
    <p className="bento-caption">{current ? `${format(current.tonnage)} tCO₂e · Sample portfolio` : 'Sample portfolio'}</p>
  </article>;
}
