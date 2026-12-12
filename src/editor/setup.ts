import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } from '@codemirror/view'
import { EditorState, Extension } from '@codemirror/state'
import { bracketMatching, indentOnInput } from '@codemirror/language'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search'
import { latexLanguage } from './latexLanguage'
import { latexCompletions } from './latexCompletion'
import { useAppStore } from '../store/useAppStore'

/** Auto-close `\begin{env}` + Enter with a matching `\end{env}`. */
const autoCloseEnvKeymap = keymap.of([
  {
    key: 'Enter',
    run: (view) => {
      const { from } = view.state.selection.main
      const line = view.state.doc.lineAt(from)
      const textBefore = line.text.slice(0, from - line.from)
      const match = /\\begin\{([^{}]*)\}\s*$/.exec(textBefore)
      if (!match) return false
      const env = match[1]
      if (!env) return false
      const indent = (textBefore.match(/^\s*/)?.[0]) ?? ''
      const insert = `\n${indent}\n${indent}\\end{${env}}`
      view.dispatch({
        changes: { from, insert },
        selection: { anchor: from + 1 + indent.length },
        userEvent: 'input',
        scrollIntoView: true
      })
      return true
    }
  }
])

export interface BaseExtensionOptions {
  path: string
  onForwardSync: (line: number, column: number) => void
}

export function baseExtensions(opts: BaseExtensionOptions): Extension[] {
  return [
    history(),
    lineNumbers(),
    highlightActiveLine(),
    highlightActiveLineGutter(),
    bracketMatching(),
    closeBrackets(),
    drawSelection(),
    indentOnInput(),
    latexLanguage,
    keymap.of([...closeBracketsKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, indentWithTab]),
    autoCloseEnvKeymap,
    search({ top: true }),
    highlightSelectionMatches(),
    latexCompletions(() => useAppStore.getState().assets),
    EditorView.lineWrapping,
    EditorView.updateListener.of((update) => {
      if (update.docChanged) {
        useAppStore.getState().updateContent(opts.path, update.state.doc.toString())
      }
    }),
    EditorView.domEventHandlers({
      mousedown: (event, view) => {
        if (event.ctrlKey || event.metaKey) {
          const pos = view.posAtCoords({ x: event.clientX, y: event.clientY })
          if (pos != null) {
            const line = view.state.doc.lineAt(pos)
            opts.onForwardSync(line.number, pos - line.from + 1)
          }
        }
        return false
      }
    })
  ]
}

export { EditorState }
