import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Search } from 'lucide-react';
import { dashboardPages, sections, type Page } from './navigation';
import { Button } from './Controls';

export function CommandPalette({ open, onClose, onNavigate, pages }: {
  open: boolean; onClose: () => void; onNavigate: (page: Page) => void; pages: Set<Page>;
}) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLElement>(null);
  const entries = useMemo(() => {
    const all: Array<{ id: Page; label: string; group: string }> = [
      ...dashboardPages.map(([id, label]) => ({ id: id as Page, label, group: 'Home' })),
      ...sections.flatMap(section => section.pages.map(([id, label]) => ({ id: id as Page, label, group: section.label }))),
    ];
    return all.filter(item => pages.has(item.id));
  }, [pages]);
  const filtered = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return entries.filter(item => terms.every(term => `${item.label} ${item.group}`.toLowerCase().includes(term)));
  }, [entries, query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() => input.current?.focus());
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [open]);

  useEffect(() => setSelectedIndex(0), [query]);

  function navigateSelected(index = selectedIndex) {
    const item = filtered[index];
    if (!item) return;
    onNavigate(item.id);
    onClose();
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') { event.preventDefault(); onClose(); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!filtered.length) return;
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      setSelectedIndex(index => (index + direction + filtered.length) % filtered.length);
      return;
    }
    if (event.key === 'Enter' && (event.target === input.current || (event.target as HTMLElement).getAttribute('role') === 'option')) {
      event.preventDefault();
      navigateSelected();
      return;
    }
    if (event.key === 'Tab') {
      const focusable = dialog.current?.querySelectorAll<HTMLElement>('input:not(:disabled), button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])');
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  }

  if (!open) return null;
  return <div className="palette-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={dialog} className="command-palette" role="dialog" aria-modal="true" aria-label="Jump to a page" onKeyDown={handleKeyDown}>
      <label className="palette-search"><Search size={19} aria-hidden="true"/><span className="visually-hidden">Search pages</span>
        <input ref={input} role="combobox" aria-autocomplete="list" aria-expanded="true" aria-haspopup="listbox"
          value={query} onChange={event => setQuery(event.target.value)} placeholder="Search pages…"
          aria-controls="palette-results" aria-activedescendant={filtered.length ? `palette-result-${selectedIndex}` : undefined} /></label>
      <ul id="palette-results" role="listbox" aria-label="Pages">{filtered.map((item, index) => <li key={item.id}>
        <button id={`palette-result-${index}`} type="button" role="option" aria-selected={selectedIndex === index}
          onMouseEnter={() => setSelectedIndex(index)} onFocus={() => setSelectedIndex(index)} onClick={() => navigateSelected(index)}>
          <span className="palette-result-label">{item.label}</span><span className="palette-result-group">{item.group}</span><kbd>↵</kbd>
        </button></li>)}</ul>
      {!filtered.length && <p className="palette-empty">No matching pages. Try a different search.</p>}
      <footer><span>Navigate</span><Button variant="tertiary" onClick={onClose}>Esc · Close</Button></footer>
    </section>
  </div>;
}
