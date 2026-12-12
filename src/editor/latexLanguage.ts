import { StreamLanguage, StreamParser, StringStream } from '@codemirror/language'
import { tags } from '@lezer/highlight'

// LaTeX "document structure" commands get a distinct color from general macros.
const KEYWORDS = new Set([
  'begin',
  'end',
  'documentclass',
  'usepackage',
  'newcommand',
  'renewcommand',
  'providecommand',
  'newenvironment',
  'renewenvironment',
  'newtheorem',
  'def',
  'let',
  'input',
  'include',
  'bibliography',
  'bibliographystyle',
  'document',
  'tableofcontents',
  'maketitle',
  'appendix'
])

const LABEL_COMMANDS = new Set(['label', 'ref', 'eqref', 'pageref', 'autoref', 'cite', 'cref', 'Cref'])

const tokenTable = {
  comment: tags.comment,
  keyword: tags.keyword,
  command: tags.macroName,
  math: tags.special(tags.punctuation),
  number: tags.number,
  bracket: tags.bracket,
  label: tags.labelName,
  meta: tags.escape
}

const parser: StreamParser<unknown> = {
  name: 'latex',
  token(stream: StringStream) {
    // Comments run to the end of the line.
    if (stream.peek() === '%') {
      stream.skipToEnd()
      return 'comment'
    }

    // Math mode delimiters.
    if (stream.match('$$')) return 'math'
    if (stream.match('\\[') || stream.match('\\(') || stream.match('\\)') || stream.match('\\]')) return 'math'
    if (stream.match('$')) return 'math'

    // Backslash commands.
    if (stream.peek() === '\\') {
      stream.next() // consume the backslash
      if (stream.match(/[a-zA-Z@]+/)) {
        const cmd = stream.current().slice(1)
        if (KEYWORDS.has(cmd)) return 'keyword'
        if (LABEL_COMMANDS.has(cmd)) return 'label'
        return 'command'
      }
      stream.next() // single-character command such as \% \_ \&
      return 'meta'
    }

    // Numbers.
    if (stream.match(/\d+(\.\d+)?/)) return 'number'

    // Grouping characters.
    if (stream.match(/[{}[\]]/)) return 'bracket'

    stream.next()
    return null
  },
  tokenTable
}

export const latexLanguage = StreamLanguage.define(parser)
