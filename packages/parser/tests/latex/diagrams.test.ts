import { describe, expect, it } from 'vitest';

import { diagramFile, drawDiagrams, findDiagrams } from '../../src/latex/diagrams.js';
import { inlineToHtml } from '../../src/latex/inline.js';

const PIC = '\\begin{tikzpicture}\\draw (0,0) -- (1,1);\\end{tikzpicture}';

describe('diagrams', () => {
  it('names a diagram by its source, stably', () => {
    expect(diagramFile(PIC)).toMatch(/^diagram-[0-9a-f]{14}\.svg$/);
    expect(diagramFile(PIC)).toBe(diagramFile(PIC));
    expect(diagramFile(PIC)).not.toBe(diagramFile(PIC.replace('(1,1)', '(-1,1)')));
  });

  it('finds the body diagrams once each, skipping macro templates', () => {
    const tex = `\\newcommand{\\chip}[1]{\\begin{tikzpicture}\\node{#1};\\end{tikzpicture}}
\\begin{document}${PIC} text ${PIC} \\begin{tikzpicture}\\node{#1};\\end{tikzpicture}\\end{document}`;
    expect(findDiagrams(tex)).toEqual([{ file: diagramFile(PIC), source: PIC }]);
  });

  it('draws a diagram with a file as an image, and leaves the rest as the error box', () => {
    const other = PIC.replace('(1,1)', '(2,2)');
    const url = 'https://files.test/q/diagram.svg?a=1&b=2';
    const html = inlineToHtml(drawDiagrams(`before ${PIC} middle ${other} after`, { [diagramFile(PIC)]: url }));
    expect(html).toBe(
      'before <img data-diagram src="https://files.test/q/diagram.svg?a=1&amp;b=2" alt="Diagram"> middle ' +
        '<span data-error="diagram">TikZ diagram: not drawn yet</span> after',
    );
  });

  it('changes nothing without diagram files', () => {
    expect(drawDiagrams(PIC, { 'fig.png': 'x' })).toBe(PIC);
  });
});
