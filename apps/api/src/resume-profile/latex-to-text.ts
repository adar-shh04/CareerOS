/**
 * The words of a LaTeX resume, laid out the way a plain-text one would be, so
 * both kinds are read by the same rules.
 */
export function latexToText(latex: string): string {
  const begin = latex.indexOf('\\begin{document}');
  let text = (begin < 0 ? latex : latex.slice(begin + 16))
    .replace(/\\end\{document\}[\s\S]*$/, '')
    .replace(/(^|[^\\])%.*$/gm, '$1')
    // In LaTeX only an empty line ends a paragraph.
    .replace(/\r/g, '')
    .replace(/\n[ \t]*\n\s*/g, '\ue003')
    .replace(/\n/g, ' ')
    .replace(/\ue003/g, '\n\n');

  // One group of braces, itself holding at most two more levels.
  const group = '\\{((?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*)\\}';
  const replace = (pattern: string, by: string) => {
    text = text.replace(new RegExp(pattern, 'g'), by);
  };

  replace(
    `\\\\(?:section|header|resumesection|cvsection)\\*?\\s*${group}`,
    '\n\n$1\n',
  );
  replace(`\\\\resumeProjectHeading\\s*${group}\\s*${group}`, '\n\n$1 | $2\n');
  replace(
    `\\\\resumeSubheading\\s*${group}\\s*${group}\\s*${group}\\s*${group}`,
    '\n\n$1 | $2\n$3 | $4\n',
  );
  replace(`\\\\resume(?:Item|SubItem)\\s*${group}`, '\n• $1\n');
  replace('\\\\item\\b\\s*(?:\\[[^\\]]*\\])?', '\n• ');
  // A link shows its text; the address matters only for the contact line.
  replace(`\\\\href\\s*\\{mailto:([^{}]*)\\}\\s*${group}`, ' $1 ');
  replace(`\\\\href\\s*\\{(https?:[^{}]*)\\}\\s*${group}`, ' $1 ');
  replace(`\\\\href\\s*\\{[^{}]*\\}\\s*${group}`, ' $1 ');
  replace(
    '\\\\begin\\{(?:tabular\\*?|tabularx)\\}(?:\\{[^{}]*\\}|\\[[^\\]]*\\])*(?:\\{(?:[^{}]|\\{[^{}]*\\})*\\})?',
    '\n',
  );
  replace('\\\\(?:begin|end)\\{[^{}]*\\}(?:\\[[^\\]]*\\])?', '\n');
  replace(
    '\\\\(?:vspace|hspace|setlength|usefont|color|textcolor|fontsize|addtolength|definecolor)\\*?\\s*(?:\\{[^{}]*\\})+',
    ' ',
  );
  replace('\\\\(?:hfill|quad|qquad)\\b', ' | ');
  replace('(^|[^\\\\])&', '$1 | ');
  replace('\\\\\\\\(?:\\s*\\[[^\\]]*\\])?', '\n');
  replace('\\\\itemsep\\s*-?[\\d.]+\\s*(?:pt|em|mm)', ' ');

  text = text
    .replace(/\\textasciitilde(?:\{\})?/g, '~')
    .replace(/\\textbackslash(?:\{\})?/g, '\\')
    .replace(/\\([&%$#_{}])/g, (_all, mark: string) =>
      // Kept out of the way until the braces of commands are gone.
      mark === '{' ? '\ue001' : mark === '}' ? '\ue002' : mark,
    )
    .replace(/\\(?:[,;:]|(?=\s|$))/g, ' ')
    .replace(/\\fa[A-Z]\w*\*?/g, ' ')
    .replace(/\$\\?(?:\|)\$|\$\|\$/g, ' | ')
    .replace(/\$\\(?:bullet|cdot|diamond)\$/g, ' | ')
    .replace(/\\[a-zA-Z]+\*?(?:\[[^\]]*\])?/g, ' ')
    .replace(/[{}$]/g, '')
    .replace(/~/g, ' ')
    .replace(/---?/g, '–')
    .replace(/``|''/g, '"')
    .replace(/\ue001/g, '{')
    .replace(/\ue002/g, '}');

  return text
    .split('\n')
    .map((line) =>
      line.replace(/[^\S\n]+/g, ' ').replace(/^[\s|]+|[\s|]+$/g, ''),
    )
    .join('\n')
    .replace(/•\s*\n+/g, '• ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
