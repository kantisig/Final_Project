import { autocompletion, Completion, CompletionContext } from '@codemirror/autocomplete'
import type { EditorView } from '@codemirror/view'
import type { Extension } from '@codemirror/state'

const GREEK = [
  'alpha', 'beta', 'gamma', 'delta', 'epsilon', 'varepsilon', 'zeta', 'eta', 'theta',
  'vartheta', 'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi', 'pi', 'varpi', 'rho', 'varrho',
  'sigma', 'tau', 'upsilon', 'phi', 'varphi', 'chi', 'psi', 'omega',
  'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi', 'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega'
]

const ENVIRONMENTS = [
  'equation', 'equation*', 'align', 'align*', 'gather', 'gather*', 'multline', 'multline*',
  'matrix', 'pmatrix', 'bmatrix', 'Bmatrix', 'vmatrix', 'Vmatrix', 'cases',
  'itemize', 'enumerate', 'description', 'table', 'table*', 'tabular', 'figure', 'figure*',
  'center', 'flushleft', 'flushright', 'quote', 'quotation', 'verbatim', 'lstlisting',
  'minipage', 'theorem', 'lemma', 'proof', 'abstract'
]

interface CommandDef {
  label: string
  detail: string
  apply: string
}

function snippetApply(snippet: string): (view: EditorView, completion: Completion, from: number, to: number) => void {
  return (view, _completion, from, to) => {
    const braceIndex = snippet.indexOf('{}')
    view.dispatch({
      changes: { from, to, insert: snippet },
      selection: { anchor: from + (braceIndex >= 0 ? braceIndex + 1 : snippet.length) }
    })
  }
}

function makeCommand(label: string, apply: string, detail: string): Completion {
  if (apply.includes('{}')) {
    return { label, type: 'function', detail, apply: snippetApply(apply) }
  }
  return { label, type: 'function', detail, apply }
}

const STRUCTURE: CommandDef[] = [
  { label: 'section', apply: '\\section{}', detail: 'section' },
  { label: 'subsection', apply: '\\subsection{}', detail: 'subsection' },
  { label: 'subsubsection', apply: '\\subsubsection{}', detail: 'subsubsection' },
  { label: 'chapter', apply: '\\chapter{}', detail: 'chapter' },
  { label: 'paragraph', apply: '\\paragraph{}', detail: 'paragraph' },
  { label: 'begin', apply: '\\begin{}\n\t\n\\end{}', detail: 'begin environment' },
  { label: 'end', apply: '\\end{}', detail: 'end environment' },
  { label: 'documentclass', apply: '\\documentclass{}', detail: 'document class' },
  { label: 'usepackage', apply: '\\usepackage{}', detail: 'use package' },
  { label: 'newcommand', apply: '\\newcommand{}{}', detail: 'define command' },
  { label: 'item', apply: '\\item ', detail: 'list item' }
]

const MATH: CommandDef[] = [
  { label: 'frac', apply: '\\frac{}{}', detail: 'fraction' },
  { label: 'dfrac', apply: '\\dfrac{}{}', detail: 'display fraction' },
  { label: 'sqrt', apply: '\\sqrt{}', detail: 'square root' },
  { label: 'sum', apply: '\\sum_{}^{}', detail: 'sum' },
  { label: 'prod', apply: '\\prod_{}^{}', detail: 'product' },
  { label: 'int', apply: '\\int_{}^{}', detail: 'integral' },
  { label: 'lim', apply: '\\lim_{}', detail: 'limit' },
  { label: 'partial', apply: '\\partial', detail: 'partial derivative' },
  { label: 'nabla', apply: '\\nabla', detail: 'nabla' },
  { label: 'infty', apply: '\\infty', detail: 'infinity' },
  { label: 'cdot', apply: '\\cdot', detail: 'centered dot' },
  { label: 'times', apply: '\\times', detail: 'multiplication' },
  { label: 'leq', apply: '\\leq', detail: 'less or equal' },
  { label: 'geq', apply: '\\geq', detail: 'greater or equal' },
  { label: 'neq', apply: '\\neq', detail: 'not equal' },
  { label: 'approx', apply: '\\approx', detail: 'approximately' },
  { label: 'equiv', apply: '\\equiv', detail: 'equivalent' },
  { label: 'in', apply: '\\in', detail: 'element of' },
  { label: 'notin', apply: '\\notin', detail: 'not element of' },
  { label: 'subset', apply: '\\subset', detail: 'subset' },
  { label: 'supset', apply: '\\supset', detail: 'superset' },
  { label: 'cup', apply: '\\cup', detail: 'union' },
  { label: 'cap', apply: '\\cap', detail: 'intersection' },
  { label: 'forall', apply: '\\forall', detail: 'for all' },
  { label: 'exists', apply: '\\exists', detail: 'there exists' },
  { label: 'rightarrow', apply: '\\rightarrow', detail: 'right arrow' },
  { label: 'leftarrow', apply: '\\leftarrow', detail: 'left arrow' },
  { label: 'Rightarrow', apply: '\\Rightarrow', detail: 'double right arrow' },
  { label: 'leftrightarrow', apply: '\\leftrightarrow', detail: 'left right arrow' },
  { label: 'to', apply: '\\to', detail: 'maps to' },
  { label: 'left', apply: '\\left', detail: 'left delimiter' },
  { label: 'right', apply: '\\right', detail: 'right delimiter' },
  { label: 'text', apply: '\\text{}', detail: 'text in math' },
  { label: 'operatorname', apply: '\\operatorname{}', detail: 'operator name' }
]

const TEXT: CommandDef[] = [
  { label: 'textbf', apply: '\\textbf{}', detail: 'bold' },
  { label: 'textit', apply: '\\textit{}', detail: 'italic' },
  { label: 'texttt', apply: '\\texttt{}', detail: 'monospace' },
  { label: 'underline', apply: '\\underline{}', detail: 'underline' },
  { label: 'emph', apply: '\\emph{}', detail: 'emphasis' },
  { label: 'color', apply: '\\color{}', detail: 'text color' },
  { label: 'LaTeX', apply: '\\LaTeX{}', detail: 'LaTeX logo' },
  { label: 'TeX', apply: '\\TeX{}', detail: 'TeX logo' }
]

const REFS: CommandDef[] = [
  { label: 'label', apply: '\\label{}', detail: 'label' },
  { label: 'ref', apply: '\\ref{}', detail: 'reference' },
  { label: 'eqref', apply: '\\eqref{}', detail: 'equation reference' },
  { label: 'pageref', apply: '\\pageref{}', detail: 'page reference' },
  { label: 'cite', apply: '\\cite{}', detail: 'citation' },
  { label: 'footnote', apply: '\\footnote{}', detail: 'footnote' }
]

const FLOATS: CommandDef[] = [
  { label: 'includegraphics', apply: '\\includegraphics[width=0.8\\textwidth]{}', detail: 'include image' },
  { label: 'caption', apply: '\\caption{}', detail: 'caption' },
  { label: 'hline', apply: '\\hline', detail: 'horizontal line' },
  { label: 'multicolumn', apply: '\\multicolumn{}{}{}', detail: 'multi-column cell' },
  { label: 'centering', apply: '\\centering', detail: 'center content' }
]

function buildCommands(): Completion[] {
  const all: CommandDef[] = [...STRUCTURE, ...MATH, ...TEXT, ...REFS, ...FLOATS]
  const result: Completion[] = all.map((c) => makeCommand(c.label, c.apply, c.detail))
  for (const g of GREEK) {
    result.push({ label: `\\${g}`, type: 'constant', detail: 'greek letter', apply: `\\${g} ` })
  }
  return result
}

const ALL_COMMANDS = buildCommands()

export function latexCompletions(getAssets: () => string[]): Extension {
  return autocompletion({
    activateOnTyping: true,
    defaultKeymap: true,
    maxRenderedOptions: 60,
    override: [
      (context: CompletionContext) => {
        const before = context.state.sliceDoc(0, context.pos)

        // Inside \begin{...} — suggest environment names.
        const envMatch = /\\begin\{([^{}]*)$/.exec(before)
        if (envMatch) {
          const prefix = envMatch[1]
          const from = context.pos - prefix.length
          const options = ENVIRONMENTS.filter((e) => e.startsWith(prefix)).map((e) => ({
            label: e,
            type: 'keyword' as const,
            detail: 'environment',
            apply: e
          }))
          return { from, options, validFor: /^[a-zA-Z*]*$/ }
        }

        // Inside \includegraphics{...} — suggest project assets.
        const incMatch = /\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^{}]*)$/.exec(before)
        if (incMatch) {
          const prefix = incMatch[1]
          const from = context.pos - prefix.length
          const lower = prefix.toLowerCase()
          const options = getAssets()
            .filter((a) => a.toLowerCase().includes(lower))
            .map((a) => ({ label: a, type: 'text' as const, detail: 'asset', apply: a }))
          return { from, options, validFor: /^[\w./-]*$/ }
        }

        // After a backslash — suggest LaTeX commands.
        const cmdMatch = context.matchBefore(/\\[a-zA-Z@]*/)
        if (cmdMatch) {
          const prefix = cmdMatch.text.slice(1).toLowerCase()
          const options = ALL_COMMANDS.filter((c) => c.label.toLowerCase().startsWith(prefix))
          return { from: cmdMatch.from + 1, options, validFor: /^[a-zA-Z@]*$/ }
        }

        return null
      }
    ]
  })
}
