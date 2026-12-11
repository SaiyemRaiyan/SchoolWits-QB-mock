import { describe, expect, it } from 'vitest';

import { cleanHtml } from '../../src/edit/clean-html.js';
import { applyEdits } from '../../src/edit/leaves.js';

describe('cleanHtml', () => {
  it('keeps the inline tags the parser emits', () => {
    const html = 'Find <em>x</em> when <strong>y</strong>=x<sup>2</sup><br><span data-error="diagram">TikZ</span>';
    expect(cleanHtml(html)).toBe(html);
    expect(cleanHtml('<img data-diagram src="https://f.example/a.svg" alt="Diagram">')).toBe(
      '<img data-diagram src="https://f.example/a.svg" alt="Diagram">',
    );
  });

  it('turns any other tag into text', () => {
    expect(cleanHtml('<script>alert(1)</script>')).toBe('&lt;script>alert(1)&lt;/script>');
    expect(cleanHtml('<iframe src="https://x">')).toBe('&lt;iframe src="https://x">');
  });

  it('drops event handlers, styles and unsafe sources', () => {
    expect(cleanHtml('<img src=x onerror=alert(1)>')).toBe('<img>');
    expect(cleanHtml('<img src="javascript:alert(1)" alt="a">')).toBe('<img alt="a">');
    expect(cleanHtml('<span onclick="x()" style="color:red" class="k">a</span>')).toBe('<span class="k">a</span>');
  });

  it('cannot leave an open tag that swallows what follows', () => {
    expect(cleanHtml('<img src=x onerror=alert(1) ')).toBe('&lt;img src=x onerror=alert(1) ');
    expect(cleanHtml('2 < 3 and 4 > 1')).toBe('2 &lt; 3 and 4 > 1');
  });
});

describe('applyEdits', () => {
  it('cleans an edited text field', () => {
    const content = { kind: 'structured', stem: [{ type: 'text', html: 'Old' }], parts: [], options: null, answer: null };
    const { content: next } = applyEdits(content, [{ path: ['stem', 0, 'html'], value: 'New <img src=x onerror=alert(1)>' }]);
    expect((next as typeof content).stem[0]!.html).toBe('New <img>');
  });
});
