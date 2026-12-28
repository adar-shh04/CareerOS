import { explainLatexLog, prepareLatex } from './latex-source';

describe('prepareLatex', () => {
  it('swaps characters pdfLaTeX cannot print and keeps every line in place', () => {
    const source = 'Saved ₹2 lakh ✓\nGrew ≥ 40%\u200b\n';
    const ready = prepareLatex(source);
    expect(ready).toBe(
      'Saved Rs.\\,2 lakh \\ensuremath{\\surd}\nGrew \\ensuremath{\\geq} 40%\n',
    );
    expect(ready.split('\n')).toHaveLength(source.split('\n').length);
  });

  it('leaves accents, quotes and ordinary LaTeX alone', () => {
    const source =
      '\\textbf{Zoë Müller-O’Neill} — “on the ward” 50\\% \\& €300';
    expect(prepareLatex(source)).toBe(source);
  });

  it('joins letters typed as a base plus a separate accent', () => {
    expect(prepareLatex('Zoe\u0308')).toBe('Zoë');
  });
});

describe('explainLatexLog', () => {
  it('is quiet about a clean log and mere warnings', () => {
    expect(
      explainLatexLog(
        'LaTeX Warning: Label(s) may have changed.\nOverfull \\hbox (3pt too wide)\nOutput written on resume.pdf (1 page).',
      ),
    ).toBeNull();
  });

  it('names each character it could not print, once', () => {
    const log = [
      '! LaTeX Error: Unicode character न (U+0928)',
      '               not set up for use with LaTeX.',
      '! LaTeX Error: Unicode character म (U+092E)',
      '! LaTeX Error: Unicode character न (U+0928)',
    ].join('\n');
    expect(explainLatexLog(log)).toBe(
      "The PDF can't show these characters yet: न म. Replace them and try again.",
    );
  });

  it('names a missing package, and a missing picture', () => {
    expect(
      explainLatexLog("! LaTeX Error: File `moderncv.cls' not found."),
    ).toContain('package "moderncv"');
    expect(
      explainLatexLog("! LaTeX Error: File `photo.png' not found."),
    ).toContain('Pictures and extra files');
  });

  it('gives the line of any other mistake', () => {
    expect(
      explainLatexLog('! Undefined control sequence.\nl.42 \\oops\n'),
    ).toBe('The LaTeX has a mistake on line 42: Undefined control sequence.');
  });
});
