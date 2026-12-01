import { Marked } from 'marked';

export interface TocItem {
  id: string;
  text: string;
}

const plainText = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');

const slugify = (text: string) =>
  plainText(text)
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

/**
 * Renders trusted, repo-owned Markdown (the README) to HTML. Relative file links
 * are mapped through `links`; any that aren't available on the site become plain text.
 */
export function renderMarkdown(markdown: string, links: Record<string, string>): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  const usedIds = new Map<string, number>();
  const marked = new Marked({ gfm: true });

  marked.use({
    renderer: {
      heading({ tokens, depth }) {
        const text = this.parser.parseInline(tokens);
        const base = slugify(text) || 'section';
        const count = usedIds.get(base) ?? 0;
        usedIds.set(base, count + 1);
        const id = count ? `${base}-${count}` : base;
        if (depth === 2) toc.push({ id, text: plainText(text) });
        return `<h${depth} id="${id}">${text}</h${depth}>\n`;
      },
      link({ href, tokens }) {
        const text = this.parser.parseInline(tokens);
        if (/^(https?:|mailto:)/.test(href)) return `<a href="${href}" target="_blank" rel="noreferrer">${text}</a>`;
        if (href.startsWith('#') || href.startsWith('/')) return `<a href="${href}">${text}</a>`;
        const mapped = links[href];
        return mapped ? `<a href="${mapped}">${text}</a>` : `<span class="doc-ref">${text}</span>`;
      },
    },
  });

  return { html: marked.parse(markdown, { async: false }), toc };
}
