import { BookOpen, Download, Workflow } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useMemo, useState } from 'react';
import readme from '../../../README.md?raw';
import imageCredits from '../../../docs/IMAGE_CREDITS.md?raw';
import postmanCollectionUrl from '../../../docs/RIL-Stock.postman_collection.json?url';
import { HOW_IT_WORKS_SECTIONS, HowItWorks } from '../components/HowItWorks';
import { renderMarkdown, type TocItem } from '../lib/markdown';

export type DocsView = 'overview' | 'how-it-works';

const README_LINKS: Record<string, string> = {
  'docs/RIL-Stock.postman_collection.json': postmanCollectionUrl,
  'docs/IMAGE_CREDITS.md': '#image-credits',
};

// The README is the overview; image credits are appended as its last section.
const overview = renderMarkdown(`${readme}\n\n${imageCredits.replace(/^# /m, '## ')}`, README_LINKS);

function useActiveSection(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(ids[0] ?? null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: '-90px 0px -65% 0px' },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, [ids]);

  return active;
}

export function DocsPage({ view, onViewChange }: { view: DocsView; onViewChange: (view: DocsView) => void }) {
  const toc: TocItem[] = view === 'overview' ? overview.toc : HOW_IT_WORKS_SECTIONS;
  const ids = useMemo(() => toc.map((item) => item.id), [toc]);
  const active = useActiveSection(ids);

  const jump = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.history.replaceState(null, '', `#${id}`);
  };

  // Honour a #section in the URL on first load.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (id) requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: 'start' }));
  }, [view]);

  return (
    <div className="docs">
      <aside className="docs-nav" aria-label="Documentation">
        <div className="segmented docs-switch" role="tablist">
          {(
            [
              ['overview', 'Overview', BookOpen],
              ['how-it-works', 'How it works', Workflow],
            ] as const
          ).map(([id, label, Icon]) => (
            <button key={id} role="tab" aria-selected={view === id} className={view === id ? 'active' : ''} onClick={() => onViewChange(id)}>
              {view === id && <motion.span layoutId="docs-pill" className="segment-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
              <span>
                <Icon size={15} /> {label}
              </span>
            </button>
          ))}
        </div>

        <nav className="toc">
          <span className="toc-title">On this page</span>
          {toc.map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              className={active === item.id ? 'active' : ''}
              onClick={(e) => {
                e.preventDefault();
                jump(item.id);
              }}
            >
              {active === item.id && <motion.span layoutId="toc-marker" className="toc-marker" />}
              {item.text}
            </a>
          ))}
        </nav>

        <a className="btn btn-ghost btn-sm docs-download" href={postmanCollectionUrl} download="RIL-Stock.postman_collection.json">
          <Download size={15} /> Postman collection
        </a>
      </aside>

      <AnimatePresence mode="wait">
        <motion.div key={view} className="docs-body" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {view === 'overview' ? (
            <article className="prose" dangerouslySetInnerHTML={{ __html: overview.html }} />
          ) : (
            <HowItWorks />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
