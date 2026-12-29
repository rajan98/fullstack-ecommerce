import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Markdown } from './Markdown';

describe('Markdown', () => {
  it('formats text but never outputs scripts or script links', () => {
    const body = '## Care\n\n<script>alert(1)</script>\n\n[tap](javascript:alert(1))';
    const html = renderToStaticMarkup(<Markdown>{body}</Markdown>);
    expect(html).toContain('<h2>Care</h2>');
    expect(html).not.toMatch(/<script|javascript:/i);
  });
});
