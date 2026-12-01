import { useEffect, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import emissionsOverview from '../../assets/Tula Carbon Emissions Overview.png';
import versionTwo from '../../assets/Pasted 2026-12-01 at 5.19.57 PM.png';
import versionThree from '../../assets/Pasted 2026-12-01 at 5.17.58 PM.png';
import versionFour from '../../assets/Pasted 2026-12-01 at 5.17.54 PM.png';

const slides = [
  { image: emissionsOverview, label: 'Tula Carbon dashboard version 1' },
  { image: versionTwo, label: 'Tula Carbon dashboard version 2' },
  { image: versionThree, label: 'Tula Carbon dashboard version 3' },
  { image: versionFour, label: 'Tula Carbon dashboard version 4' },
] as const;

export function DashboardGallery() {
  const [expanded, setExpanded] = useState<number | null>(null);
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setExpanded(null);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return <section className="dashboard-gallery" aria-label="Tula Carbon dashboard gallery">
    <div className="dashboard-gallery-grid">
      {slides.map((slide, index) => <figure key={slide.label} className="dashboard-gallery-card">
        <button type="button" onClick={() => setExpanded(index)} aria-label={`Expand ${slide.label}`}>
          <img src={slide.image} alt={slide.label} />
          <span className="dashboard-gallery-expand" aria-hidden="true"><Maximize2 size={18} /></span>
        </button>
        <figcaption><strong>Version {index + 1}</strong></figcaption>
      </figure>)}
    </div>
    <nav className="dashboard-gallery-sticky-footer" aria-label="Dashboard versions">
      {slides.map((slide, index) => <button key={slide.label} type="button" onClick={() => setExpanded(index)}>Version {index + 1}</button>)}
    </nav>
    {expanded !== null && <div className="dashboard-image-lightbox" role="dialog" aria-modal="true" aria-label={slides[expanded].label} onMouseDown={() => setExpanded(null)}>
      <div className="dashboard-image-lightbox-content" onMouseDown={event => event.stopPropagation()}>
        <button type="button" className="dashboard-image-lightbox-close" onClick={() => setExpanded(null)} aria-label="Close expanded image"><X aria-hidden="true" /></button>
        <img src={slides[expanded].image} alt={slides[expanded].label} />
      </div>
      <nav className="dashboard-image-lightbox-footer" aria-label="Dashboard versions" onMouseDown={event => event.stopPropagation()}>
        {slides.map((slide, index) => <button key={slide.label} type="button" aria-current={index === expanded ? 'true' : undefined} onClick={() => setExpanded(index)}>Version {index + 1}</button>)}
      </nav>
    </div>}
  </section>;
}
